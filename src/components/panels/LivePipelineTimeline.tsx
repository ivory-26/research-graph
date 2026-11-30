import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Loader2,
  Play,
  RefreshCw,
  ShieldAlert,
  Terminal,
  Unplug,
  XCircle,
} from 'lucide-react';
import type { PipelineEvent } from '../../shared/events';
import type { RunArtifactManifest } from '../../shared/run-artifacts';
import type { CriteriaOp, ExperimentSpec, Mode, Verdict } from '../../shared/types';
import { artifactDownloadUrl, fetchRunArtifactManifest } from '../../utils/artifactClient';
import { sendPipelineApproval, subscribeToPipelineStream } from '../../utils/pipelineClient';
import {
  MAX_STDOUT_LINES,
  STAGE_LABELS,
  createInitialTimelineState,
  formatDurationMs,
  formatTaskCostUsd,
  formatTaskTokens,
  reduceTimeline,
  selectActiveRun,
  type TimelineApprovalGate,
  type TimelinePipelineStatus,
  type TimelineStageRow,
  type TimelineStageStatus,
  type TimelineState,
} from './pipeline-timeline';

export const EXPERIMENT_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidExperimentUuid(
  value: string | null | undefined,
): value is string {
  return typeof value === 'string' && EXPERIMENT_UUID_RE.test(value);
}

export interface MonitorExperimentRunSummary {
  id: string;
  attempt: number;
  status: string;
  runner: string;
  verdict: string | null;
  createdAt: string;
  artifacts: Array<{
    id: string;
    kind: string;
    path: string;
    sha256: string;
    bytes: number;
  }>;
}

export interface MonitorExperimentOption {
  id: string;
  claimNodeId: string;
  claimTitle: string;
  mode: Mode;
  approvalState: string;
  createdAt: string;
  runs: MonitorExperimentRunSummary[];
}

export type StreamConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'live'
  | 'detached'
  | 'closed'
  | 'error';

export interface LivePipelineTimelineProps {
  workspaceId: string;
  selectedExperimentId?: string | null;
  onSelectExperimentId?: (experimentId: string | null) => void;
  onOpenRunExport?: (run: { runId: string; label: string }) => void;
  onOpenExperiments?: () => void;
  onShowToast?: (message: string) => void;
  onPipelineTerminal?: () => void;
}

function formatBytes(bytes: number | null | undefined): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso;
  return new Date(parsed).toLocaleTimeString();
}

function stagePipClass(status: TimelineStageStatus): string {
  switch (status) {
    case 'running':
      return 'bg-[#f97316] shadow-[0_0_8px_#f97316] animate-pulse';
    case 'succeeded':
      return 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]';
    case 'failed':
      return 'bg-red-400 shadow-[0_0_6px_rgba(248,113,113,0.6)]';
    case 'cancelled':
      return 'bg-amber-400';
    case 'idle':
      return 'bg-[var(--border-secondary)]';
  }
}

function stageStatusTone(status: TimelineStageStatus): string {
  switch (status) {
    case 'running':
      return 'text-[#f97316] border-[#f97316]/50 bg-[#f97316]/10';
    case 'succeeded':
      return 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10';
    case 'failed':
      return 'text-red-300 border-red-500/40 bg-red-500/10';
    case 'cancelled':
      return 'text-amber-300 border-amber-500/40 bg-amber-500/10';
    case 'idle':
      return 'text-[var(--text-dim)] border-[var(--border-primary)] bg-transparent';
  }
}

function pipelineStatusTone(status: TimelinePipelineStatus): string {
  switch (status) {
    case 'running':
      return 'text-[#f97316] border-[#f97316]/50 bg-[#f97316]/10';
    case 'completed':
      return 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10';
    case 'failed':
      return 'text-red-300 border-red-500/40 bg-red-500/10';
    case 'cancelled':
      return 'text-amber-300 border-amber-500/40 bg-amber-500/10';
    case 'idle':
      return 'text-[var(--text-dim)] border-[var(--border-primary)] bg-transparent';
  }
}

function verdictTone(verdict: Verdict): string {
  if (verdict === 'match') return 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10';
  if (verdict === 'mismatch' || verdict === 'failed') {
    return 'text-red-300 border-red-500/40 bg-red-500/10';
  }
  return 'text-amber-200 border-amber-500/40 bg-amber-500/10';
}

function formatOp(op: CriteriaOp): string {
  switch (op) {
    case 'lt':
      return '<';
    case 'lte':
      return '<=';
    case 'gt':
      return '>';
    case 'gte':
      return '>=';
    case 'eq':
      return '=';
    case 'neq':
      return '!=';
    case 'within':
      return 'within';
  }
}

function pickPrimaryScript(spec: ExperimentSpec): { path: string; code: string } | null {
  const entries = Object.entries(spec.files);
  if (entries.length === 0) return null;
  if (spec.files['main.py'] !== undefined) {
    return { path: 'main.py', code: spec.files['main.py'] };
  }
  const [path, code] = entries[0]!;
  return { path, code };
}

function normalizeExperiments(raw: unknown): MonitorExperimentOption[] {
  if (!Array.isArray(raw)) return [];
  const rows: MonitorExperimentOption[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    if (typeof record.id !== 'string') continue;
    const rawRuns = Array.isArray(record.runs) ? record.runs : [];
    const runs: MonitorExperimentRunSummary[] = [];
    for (const r of rawRuns) {
      if (!r || typeof r !== 'object') continue;
      const runRecord = r as Record<string, unknown>;
      if (typeof runRecord.id !== 'string') continue;
      const rawArtifacts = Array.isArray(runRecord.artifacts) ? runRecord.artifacts : [];
      const artifacts = rawArtifacts
        .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
        .filter(
          (a) =>
            typeof a.id === 'string' &&
            typeof a.kind === 'string' &&
            typeof a.path === 'string' &&
            typeof a.sha256 === 'string' &&
            typeof a.bytes === 'number',
        )
        .map((a) => ({
          id: a.id as string,
          kind: a.kind as string,
          path: a.path as string,
          sha256: a.sha256 as string,
          bytes: a.bytes as number,
        }));
      runs.push({
        id: runRecord.id,
        attempt: typeof runRecord.attempt === 'number' ? runRecord.attempt : 1,
        status: typeof runRecord.status === 'string' ? runRecord.status : 'unknown',
        runner: typeof runRecord.runner === 'string' ? runRecord.runner : 'unknown',
        verdict: typeof runRecord.verdict === 'string' ? runRecord.verdict : null,
        createdAt: typeof runRecord.createdAt === 'string' ? runRecord.createdAt : '',
        artifacts,
      });
    }
    const modeValue =
      record.mode === 'exact' || record.mode === 'adapted' || record.mode === 'conceptual'
        ? record.mode
        : 'adapted';
    rows.push({
      id: record.id,
      claimNodeId: typeof record.claimNodeId === 'string' ? record.claimNodeId : '',
      claimTitle:
        typeof record.claimTitle === 'string' && record.claimTitle.trim().length > 0
          ? record.claimTitle
          : record.id,
      mode: modeValue,
      approvalState:
        typeof record.approvalState === 'string' ? record.approvalState : 'pending',
      createdAt: typeof record.createdAt === 'string' ? record.createdAt : '',
      runs,
    });
  }
  return rows;
}

export interface InlineApprovalCardProps {
  experimentId: string;
  gate: TimelineApprovalGate;
  isSubmitting: boolean;
  errorMessage: string | null;
  alreadyDecided: boolean;
  onApprove: () => void;
  onReject: () => void;
}

export const InlineApprovalCard: React.FC<InlineApprovalCardProps> = ({
  experimentId,
  gate,
  isSubmitting,
  errorMessage,
  alreadyDecided,
  onApprove,
  onReject,
}) => {
  const { spec, repair } = gate;
  const primaryScript = pickPrimaryScript(spec);
  const actionsDisabled = isSubmitting || alreadyDecided;

  return (
    <div
      data-testid="inline-approval-card"
      className="border border-[#f97316]/60 bg-[#1a120b] p-5 space-y-4 shadow-[0_0_20px_rgba(249,115,22,0.12)]"
    >
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            {repair ? (
              <span className="inline-flex items-center gap-1.5 border border-amber-400/70 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                <ShieldAlert className="h-3 w-3" />
                REPAIR APPROVAL
              </span>
            ) : (
              <span className="badge-orange-outline !text-[10px] rounded-[6px] uppercase">
                AWAIT_APPROVAL
              </span>
            )}
            <span className="text-[10px] text-[var(--text-dim)] uppercase">
              Gate #{gate.seq} · {formatTimestamp(gate.requestedAt)}
            </span>
          </div>
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            {repair
              ? `Repair candidate for failed run ${repair.parentRunId}`
              : 'Human approval required before sandbox execution'}
          </h3>
          {repair && (
            <p className="text-[11px] text-amber-200 font-sans">
              Parent run: <code className="font-mono">{repair.parentRunId}</code>
              {repair.attempt != null ? ` · proposed next attempt ${repair.attempt}` : ''}
            </p>
          )}
        </div>
        <div className="text-[10px] text-[var(--text-dim)] font-mono">
          Experiment {experimentId.slice(0, 8)}…
        </div>
      </div>

      {errorMessage && (
        <div className="flex items-start gap-2 border border-red-500/40 bg-red-500/10 px-3 py-2 text-[11px] text-red-200 font-sans">
          <AlertTriangle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Offered Spec Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 border-t border-b border-[var(--border-primary)] py-3 text-[11px]">
        <div>
          <div className="text-[9px] uppercase text-[var(--text-dim)]">Mode & Runner</div>
          <div className="text-[var(--text-primary)] font-semibold uppercase">
            {spec.mode} · {spec.language}
          </div>
          <div className="text-[10px] text-[var(--text-dim)] truncate" title={spec.image}>
            Image {spec.image}
          </div>
        </div>
        <div>
          <div className="text-[9px] uppercase text-[var(--text-dim)]">Isolation & Compute</div>
          <div className="text-emerald-300 font-semibold uppercase">
            Network: {spec.network === 'none' ? 'DISABLED (none)' : spec.network}
          </div>
          <div className="text-[10px] text-[var(--text-dim)]">
            {spec.cpuCount} vCPU · {spec.memoryMb} MB · {spec.timeoutSeconds}s TTL
          </div>
        </div>
        <div>
          <div className="text-[9px] uppercase text-[var(--text-dim)]">Datasets</div>
          {spec.datasets.length === 0 ? (
            <div className="text-[var(--text-dim)]">None declared</div>
          ) : (
            <div className="space-y-0.5">
              {spec.datasets.map((dataset) => (
                <div key={dataset.path} className="text-[var(--text-primary)] truncate">
                  {dataset.name} ({formatBytes(dataset.bytes)})
                </div>
              ))}
            </div>
          )}
        </div>
        <div>
          <div className="text-[9px] uppercase text-[var(--text-dim)]">
            Criteria ({spec.criteria.mode})
          </div>
          <div className="space-y-0.5">
            {spec.criteria.checks.map((check) => (
              <div key={`${check.metric}-${check.op}`} className="text-[var(--text-primary)]">
                {check.metric} {formatOp(check.op)} {check.value}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap text-[11px]">
        <div className="text-[var(--text-dim)]">
          Entrypoint: <code className="text-[var(--text-primary)]">{spec.entrypoint}</code>
        </div>
        {Object.keys(spec.parameters).length > 0 && (
          <div className="text-[10px] text-[var(--text-dim)]">
            Params:{' '}
            <span className="text-[var(--text-muted)]">
              {Object.entries(spec.parameters)
                .map(([key, value]) => `${key}=${String(value)}`)
                .join(' · ')}
            </span>
          </div>
        )}
      </div>

      {primaryScript && (
        <details className="text-[10px]">
          <summary className="cursor-pointer text-[var(--text-dim)] hover:text-[var(--text-primary)]">
            Inspect offered script ({primaryScript.path} · {Object.keys(spec.files).length} file
            {Object.keys(spec.files).length === 1 ? '' : 's'})
          </summary>
          <pre className="mt-2 max-h-48 overflow-auto border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3 text-[11px] text-[var(--text-muted)] whitespace-pre-wrap">
            {primaryScript.code}
          </pre>
        </details>
      )}

      <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
        <p className="text-[10px] text-[var(--text-dim)] font-sans">
          Approving runs the frozen spec in an isolated sandbox. Rejecting cancels the pipeline at
          the gate without executing code.
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={actionsDisabled}
            onClick={onReject}
            className="h-8 px-3 border border-red-500/40 bg-red-500/10 text-red-200 hover:bg-red-500/20 text-xs font-bold uppercase transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Sending...' : 'Reject & Cancel Pipeline'}
          </button>
          <button
            type="button"
            disabled={actionsDisabled}
            onClick={onApprove}
            className="h-8 px-4 bg-[#f97316] text-black hover:bg-[#ea580c] text-xs font-bold uppercase transition disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
          >
            {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {isSubmitting
              ? 'Submitting...'
              : repair
                ? 'Approve Repair & Execute'
                : 'Approve & Execute'}
          </button>
        </div>
      </div>
    </div>
  );
};

export interface TimelineStageListProps {
  stages: TimelineStageRow[];
}

export const TimelineStageList: React.FC<TimelineStageListProps> = ({ stages }) => {
  return (
    <div className="border border-[var(--border-primary)] bg-[var(--card-bg)] divide-y divide-[var(--border-primary)]">
      <div className="px-4 py-3 flex items-center justify-between gap-2 bg-[var(--bg-surface)]">
        <span className="text-xs font-bold uppercase tracking-wide text-[var(--text-primary)]">
          Pipeline stages (fixed order)
        </span>
        <span className="text-[10px] text-[var(--text-dim)]">
          Numbers shown are measured from stream events and agent_tasks rows only
        </span>
      </div>

      {stages.map((row, index) => (
        <div key={row.stage} className="p-4 space-y-2">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <span
                aria-hidden="true"
                className={`inline-block h-2.5 w-2.5 rounded-full flex-shrink-0 ${stagePipClass(row.status)}`}
              />
              <span className="text-[10px] text-[var(--text-dim)] w-5">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    {STAGE_LABELS[row.stage]}
                  </span>
                  <code className="text-[10px] text-[var(--text-dim)]">{row.stage}</code>
                  {row.starts > 1 && (
                    <span className="text-[9px] border border-[var(--border-primary)] px-1 py-0.5 text-[var(--text-dim)]">
                      attempt {row.starts}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                <Clock className="h-3 w-3 text-[var(--text-dim)]" />
                {row.status === 'running'
                  ? 'running…'
                  : formatDurationMs(row.durationMs)}
              </span>
              <span
                className={`border px-1.5 py-0.5 text-[9px] uppercase ${stageStatusTone(row.status)}`}
              >
                {row.status}
              </span>
            </div>
          </div>

          {row.task ? (
            <div className="ml-8 grid grid-cols-2 sm:grid-cols-5 gap-2 border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 py-2 text-[10px]">
              <div>
                <div className="text-[var(--text-dim)] uppercase">Model</div>
                <div className="text-[var(--text-primary)] font-semibold break-all">
                  {row.task.model}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-dim)] uppercase">Strategy</div>
                <div className="text-[var(--text-primary)]">
                  {row.task.strategyId ?? '—'}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-dim)] uppercase">Tokens</div>
                <div className="text-[var(--text-primary)]">
                  {formatTaskTokens(row.task.promptTokens, row.task.completionTokens)}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-dim)] uppercase">Cost</div>
                <div className="text-[var(--text-primary)]">
                  {formatTaskCostUsd(row.task.costUsd)}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-dim)] uppercase">Latency</div>
                <div className="text-[var(--text-primary)]">
                  {formatDurationMs(row.task.latencyMs)}
                </div>
              </div>
            </div>
          ) : row.taskId ? (
            <div className="ml-8 text-[10px] text-[var(--text-dim)]">
              Linked task <code className="text-[var(--text-muted)]">{row.taskId}</code> (awaiting
              agent_task.recorded telemetry)
            </div>
          ) : null}

          {row.error && (
            <details className="ml-8 text-[11px]">
              <summary className="cursor-pointer text-red-300 hover:text-red-200">
                Stage error details
              </summary>
              <pre className="mt-1.5 border border-red-500/30 bg-red-500/5 p-2.5 text-[11px] text-red-200 whitespace-pre-wrap">
                {row.error}
              </pre>
            </details>
          )}
        </div>
      ))}
    </div>
  );
};

export interface PipelineTimelineBodyProps {
  experimentId: string;
  timeline: TimelineState;
  streamStatus: StreamConnectionStatus;
  streamError: string | null;
  experimentMeta?: MonitorExperimentOption | null;
  artifactManifest?: RunArtifactManifest | null;
  isSubmittingApproval?: boolean;
  approvalError?: string | null;
  approvalConflict?: boolean;
  onApprove?: () => void;
  onReject?: () => void;
  onDetach?: () => void;
  onReconnect?: () => void;
  onOpenRunExport?: (run: { runId: string; label: string }) => void;
}

export const PipelineTimelineBody: React.FC<PipelineTimelineBodyProps> = ({
  experimentId,
  timeline,
  streamStatus,
  streamError,
  experimentMeta,
  artifactManifest,
  isSubmittingApproval = false,
  approvalError = null,
  approvalConflict = false,
  onApprove,
  onReject,
  onDetach,
  onReconnect,
  onOpenRunExport,
}) => {
  const activeRun = selectActiveRun(timeline);
  const matchingStoredRun = useMemo(() => {
    if (!activeRun || !experimentMeta) return null;
    return experimentMeta.runs.find((run) => run.id === activeRun.runId) ?? null;
  }, [activeRun, experimentMeta]);

  const unlinkedTasks = useMemo(() => {
    const linkedIds = new Set(
      timeline.stages
        .map((stage) => stage.taskId)
        .filter((id): id is string => typeof id === 'string' && id.length > 0),
    );
    return timeline.recordedTasks.filter((task) => !linkedIds.has(task.id));
  }, [timeline.recordedTasks, timeline.stages]);

  const canDetach = streamStatus === 'connecting' || streamStatus === 'live';

  return (
    <div className="space-y-4">
      {/* Timeline Header Bar */}
      <div className="border border-[var(--border-primary)] bg-[var(--card-bg)] p-4 flex items-center justify-between gap-3 flex-wrap">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`border px-1.5 py-0.5 text-[10px] uppercase font-bold ${pipelineStatusTone(timeline.status)}`}
            >
              {timeline.status}
            </span>
            {timeline.mode && (
              <span className="badge-orange-outline !text-[9px] rounded-[6px] uppercase">
                {timeline.mode}
              </span>
            )}
            <span className="text-[10px] text-[var(--text-dim)]">
              Stream: <strong className="text-[var(--text-primary)] uppercase">{streamStatus}</strong>
              {timeline.lastSeq > 0 ? ` · seq #${timeline.lastSeq}` : ''}
            </span>
          </div>
          <div className="text-xs font-bold text-[var(--text-primary)] truncate">
            {experimentMeta?.claimTitle ?? `Experiment ${experimentId}`}
          </div>
          {timeline.failureError && (
            <div className="text-[11px] text-red-300 font-sans">
              Failure: {timeline.failureError}
            </div>
          )}
          {timeline.cancellationReason && (
            <div className="text-[11px] text-amber-300 font-sans">
              Pipeline cancelled ({timeline.cancellationReason}) at gate — execution skipped.
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {canDetach && onDetach && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onDetach}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-[var(--border-primary)] text-xs text-[var(--text-dim)] hover:text-[#f97316] hover:border-[#f97316] transition"
                title="Disconnects this EventSource. Under ADR 0003, if this connection claimed execution start (owner), closing it aborts the server run; if following another owner tab, the owner keeps running."
              >
                <Unplug className="h-3.5 w-3.5" />
                Detach
              </button>
              <span className="text-[10px] text-[var(--text-dim)] font-sans">
                Closes client stream (aborts run if this tab owns it)
              </span>
            </div>
          )}
          {(streamStatus === 'detached' || streamStatus === 'error') && onReconnect && (
            <button
              type="button"
              onClick={onReconnect}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-[#f97316]/60 text-xs text-[#f97316] hover:bg-[#f97316]/10 transition"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reconnect
            </button>
          )}
        </div>
      </div>

      {streamError && (
        <div className="flex items-start gap-2 border border-red-500/40 bg-red-500/10 px-3 py-2 text-[11px] text-red-200 font-sans">
          <AlertTriangle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
          <span>{streamError}</span>
        </div>
      )}

      {/* Inline Approval Gate */}
      {timeline.pendingApproval && (
        <InlineApprovalCard
          experimentId={experimentId}
          gate={timeline.pendingApproval}
          isSubmitting={isSubmittingApproval}
          errorMessage={approvalError}
          alreadyDecided={approvalConflict}
          onApprove={() => onApprove?.()}
          onReject={() => onReject?.()}
        />
      )}

      {/* Eight Fixed Pipeline Stages */}
      <TimelineStageList stages={timeline.stages} />

      {/* Additional recorded tasks (e.g. repair_script candidates) */}
      {unlinkedTasks.length > 0 && (
        <div className="border border-[var(--border-primary)] bg-[var(--card-bg)] p-4 space-y-2">
          <div className="text-[10px] uppercase tracking-wider text-[var(--text-dim)]">
            Additional recorded tasks ({unlinkedTasks.length})
          </div>
          <div className="space-y-2">
            {unlinkedTasks.map((task) => (
              <div
                key={task.id}
                className="flex items-center justify-between gap-3 flex-wrap border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 py-2 text-[10px]"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-[var(--text-primary)]">{task.taskKind}</span>
                  <span className="text-[var(--text-muted)]">{task.model}</span>
                  <span className="text-[var(--text-dim)]">strategy {task.strategyId ?? '—'}</span>
                </div>
                <div className="flex items-center gap-3 text-[var(--text-muted)]">
                  <span>{formatTaskTokens(task.promptTokens, task.completionTokens)}</span>
                  <span>{formatTaskCostUsd(task.costUsd)}</span>
                  <span>{formatDurationMs(task.latencyMs)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Verdict & Run Output */}
      {(activeRun || timeline.verdict) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Active / Latest Run */}
          <div className="border border-[var(--border-primary)] bg-[var(--card-bg)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-primary)] flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5 text-[#f97316]" />
                {activeRun
                  ? `Run · Attempt ${activeRun.attempt !== null ? activeRun.attempt : '—'}`
                  : 'Run output'}
              </div>
              {activeRun && (
                <span
                  className={`border px-1.5 py-0.5 text-[9px] uppercase ${
                    activeRun.status === 'succeeded'
                      ? 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10'
                      : activeRun.status === 'running'
                        ? 'text-[#f97316] border-[#f97316]/50 bg-[#f97316]/10'
                        : 'text-red-300 border-red-500/40 bg-red-500/10'
                  }`}
                >
                  {activeRun.status}
                </span>
              )}
            </div>

            {activeRun ? (
              <>
                <div className="grid grid-cols-2 gap-2 text-[10px] border-t border-[var(--border-primary)] pt-2">
                  <div>
                    <span className="text-[var(--text-dim)]">Sandbox: </span>
                    <code className="text-[var(--text-primary)]">
                      {activeRun.sandboxId ?? 'pending'}
                    </code>
                  </div>
                  <div className="text-right">
                    <span className="text-[var(--text-dim)]">Duration: </span>
                    <strong className="text-[var(--text-primary)]">
                      {formatDurationMs(activeRun.durationMs)}
                    </strong>
                  </div>
                </div>

                {activeRun.error && (
                  <pre className="border border-red-500/30 bg-red-500/5 p-2.5 text-[11px] text-red-200 whitespace-pre-wrap">
                    {activeRun.error}
                  </pre>
                )}

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-[var(--text-dim)]">
                    <span>
                      Stdout tail (last {activeRun.stdoutTail.length} / {MAX_STDOUT_LINES} lines)
                    </span>
                    {activeRun.truncatedStdoutLines > 0 && (
                      <span>{activeRun.truncatedStdoutLines} earlier lines trimmed</span>
                    )}
                  </div>
                  <pre className="max-h-56 overflow-auto border border-[var(--border-primary)] bg-[var(--bg-primary)] p-2.5 text-[11px] text-[var(--text-muted)] whitespace-pre-wrap">
                    {activeRun.stdoutTail.length > 0
                      ? activeRun.stdoutTail.join('\n')
                      : 'No stdout captured yet.'}
                  </pre>
                </div>
              </>
            ) : (
              <div className="text-xs text-[var(--text-dim)] font-sans">
                No sandbox run started yet.
              </div>
            )}
          </div>

          {/* Verdict, Measured Metrics & Run Artifacts */}
          <div className="border border-[var(--border-primary)] bg-[var(--card-bg)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-bold uppercase tracking-wide text-[var(--text-primary)]">
                Verdict & Measured Metrics
              </div>
              {timeline.verdict && (
                <span
                  className={`border px-2 py-0.5 text-[10px] uppercase font-bold ${verdictTone(timeline.verdict.verdict)}`}
                >
                  {timeline.verdict.verdict}
                </span>
              )}
            </div>

            {timeline.verdict ? (
              <div className="space-y-3 border-t border-[var(--border-primary)] pt-2">
                {timeline.verdict.detail.explanation && (
                  <p className="text-xs text-[var(--text-muted)] font-sans leading-relaxed">
                    {timeline.verdict.detail.explanation}
                  </p>
                )}

                {timeline.verdict.detail.checks.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[10px] uppercase text-[var(--text-dim)]">
                      Criteria checks
                    </div>
                    <table className="w-full text-[10px]">
                      <tbody>
                        {timeline.verdict.detail.checks.map((check) => (
                          <tr
                            key={`${check.metric}-${check.op}`}
                            className="border-b border-[var(--border-primary)]/50"
                          >
                            <td className="py-1 pr-2 text-[var(--text-dim)]">
                              {check.metric} {formatOp(check.op)} {check.threshold}
                            </td>
                            <td className="py-1 text-right text-[var(--text-primary)]">
                              {check.measured === null ? 'missing' : check.measured}
                            </td>
                            <td className="py-1 pl-2 text-right">
                              {check.passed ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 inline" />
                              ) : (
                                <XCircle className="h-3.5 w-3.5 text-red-400 inline" />
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs text-[var(--text-dim)] font-sans border-t border-[var(--border-primary)] pt-2">
                Verdict will appear once EVALUATE completes.
              </div>
            )}

            {activeRun?.metrics && Object.keys(activeRun.metrics).length > 0 && (
              <div className="space-y-1 pt-2 border-t border-[var(--border-primary)]">
                <div className="text-[10px] uppercase text-[var(--text-dim)]">
                  Measured run metrics
                </div>
                <table className="w-full text-[10px]">
                  <tbody>
                    {Object.entries(activeRun.metrics).map(([key, value]) => (
                      <tr key={key} className="border-b border-[var(--border-primary)]/50">
                        <td className="py-1 pr-2 text-[var(--text-dim)]">{key}</td>
                        <td className="py-1 text-right text-[var(--text-primary)]">
                          {Number.isFinite(value) ? value : String(value)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeRun && (
              <div className="space-y-2 pt-2 border-t border-[var(--border-primary)]">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-[10px] uppercase text-[var(--text-dim)]">
                    Run artifacts
                  </div>
                  {onOpenRunExport && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenRunExport({
                          runId: activeRun.runId,
                          label:
                            activeRun.attempt !== null
                              ? `Attempt ${activeRun.attempt}`
                              : `Run ${activeRun.runId.slice(0, 8)}`,
                        })
                      }
                      className="flex items-center gap-1 text-[10px] text-[#f97316] hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Export artifacts
                    </button>
                  )}
                </div>

                {artifactManifest && artifactManifest.artifacts.length > 0 ? (
                  <div className="space-y-1">
                    {artifactManifest.artifacts.map((artifact) => (
                      <div
                        key={artifact.id}
                        className="flex items-center justify-between gap-2 text-[10px]"
                      >
                        <span className="text-[var(--text-muted)] truncate">
                          {artifact.path} ({formatBytes(artifact.bytes)})
                        </span>
                        {artifact.hasContent && (
                          <a
                            href={artifactDownloadUrl(activeRun.runId, artifact.id)}
                            download
                            className="inline-flex items-center gap-1 text-[var(--text-primary)] hover:text-[#f97316]"
                          >
                            <Download className="h-3 w-3" />
                            Download
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                ) : matchingStoredRun && matchingStoredRun.artifacts.length > 0 ? (
                  <div className="space-y-1">
                    {matchingStoredRun.artifacts.map((artifact) => (
                      <div
                        key={artifact.id}
                        className="flex items-center justify-between gap-2 text-[10px]"
                      >
                        <span className="text-[var(--text-muted)] truncate">
                          {artifact.path} ({formatBytes(artifact.bytes)})
                        </span>
                        <a
                          href={artifactDownloadUrl(activeRun.runId, artifact.id)}
                          download
                          className="inline-flex items-center gap-1 text-[var(--text-primary)] hover:text-[#f97316]"
                        >
                          <Download className="h-3 w-3" />
                          Download
                        </a>
                      </div>
                    ))}
                  </div>
                ) : activeRun.artifacts.length > 0 ? (
                  <div className="text-[10px] text-[var(--text-dim)]">
                    {activeRun.artifacts
                      .map((artifact) => `${artifact.path} (${formatBytes(artifact.bytes)})`)
                      .join(' · ')}
                  </div>
                ) : (
                  <div className="text-[10px] text-[var(--text-dim)]">
                    No persisted artifacts reported yet.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Compact Event Log */}
      <details className="border border-[var(--border-primary)] bg-[var(--card-bg)] p-4 text-[11px]">
        <summary className="cursor-pointer font-bold uppercase text-xs text-[var(--text-primary)]">
          Event log ({timeline.events.length} event{timeline.events.length === 1 ? '' : 's'})
          {timeline.droppedEventLogCount > 0
            ? ` · ${timeline.droppedEventLogCount} older trimmed`
            : ''}
        </summary>
        {timeline.events.length === 0 ? (
          <div className="pt-2 text-[10px] text-[var(--text-dim)]">
            Waiting for pipeline events…
          </div>
        ) : (
          <div className="mt-3 max-h-56 overflow-auto divide-y divide-[var(--border-primary)]/50 border border-[var(--border-primary)] bg-[var(--bg-primary)]">
            {timeline.events.map((entry) => (
              <div
                key={`${entry.seq}-${entry.type}`}
                className="px-3 py-1.5 flex items-center justify-between gap-3 text-[10px]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[#f97316] font-bold">#{entry.seq}</span>
                  <span className="text-[var(--text-primary)]">{entry.type}</span>
                  <span className="text-[var(--text-muted)] truncate">{entry.summary}</span>
                </div>
                <span className="text-[var(--text-dim)] flex-shrink-0">
                  {formatTimestamp(entry.at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </details>
    </div>
  );
};

export const LivePipelineTimeline: React.FC<LivePipelineTimelineProps> = ({
  workspaceId,
  selectedExperimentId: controlledExperimentId,
  onSelectExperimentId,
  onOpenRunExport,
  onOpenExperiments,
  onShowToast,
  onPipelineTerminal,
}) => {
  const [experiments, setExperiments] = useState<MonitorExperimentOption[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [internalExperimentId, setInternalExperimentId] = useState<string | null>(null);

  const selectedExperimentId =
    controlledExperimentId !== undefined ? controlledExperimentId : internalExperimentId;

  const setSelectedExperimentId = useCallback(
    (nextId: string | null) => {
      if (controlledExperimentId === undefined) {
        setInternalExperimentId(nextId);
      }
      onSelectExperimentId?.(nextId);
    },
    [controlledExperimentId, onSelectExperimentId],
  );

  const [timeline, setTimeline] = useState<TimelineState>(() =>
    createInitialTimelineState(null),
  );
  const [streamStatus, setStreamStatus] = useState<StreamConnectionStatus>('idle');
  const [streamError, setStreamError] = useState<string | null>(null);
  const [streamNonce, setStreamNonce] = useState(0);
  const [artifactManifest, setArtifactManifest] = useState<RunArtifactManifest | null>(null);

  const [isSubmittingApproval, setIsSubmittingApproval] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const [approvalConflict, setApprovalConflict] = useState(false);

  const streamCleanupRef = useRef<(() => void) | null>(null);
  const activeExperimentRef = useRef<string | null>(null);
  const resumeSeqRef = useRef<Record<string, number>>({});
  const shouldResumeRef = useRef(false);
  const pendingDecisionRef = useRef(false);
  const decisionTokenRef = useRef(0);
  const timelineRef = useRef<TimelineState>(timeline);
  timelineRef.current = timeline;
  const onPipelineTerminalRef = useRef(onPipelineTerminal);
  onPipelineTerminalRef.current = onPipelineTerminal;
  const onShowToastRef = useRef(onShowToast);
  onShowToastRef.current = onShowToast;

  const loadExperiments = useCallback(
    async (options: { silent?: boolean } = {}) => {
      if (!options.silent) setIsLoadingList(true);
      setListError(null);
      try {
        const res = await fetch(
          `/api/experiments?workspaceId=${encodeURIComponent(workspaceId)}`,
          { headers: { Accept: 'application/json' } },
        );
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(
            (data && typeof data.error === 'string' && data.error) || `HTTP ${res.status}`,
          );
        }
        setExperiments(normalizeExperiments(data?.experiments));
      } catch (err) {
        setListError(
          err instanceof Error ? err.message : 'Failed to load workspace experiments',
        );
      } finally {
        if (!options.silent) setIsLoadingList(false);
      }
    },
    [workspaceId],
  );

  useEffect(() => {
    void loadExperiments();
  }, [loadExperiments]);

  // Clear local selection when workspace changes in uncontrolled mode
  const prevWorkspaceRef = useRef(workspaceId);
  useEffect(() => {
    if (prevWorkspaceRef.current !== workspaceId) {
      prevWorkspaceRef.current = workspaceId;
      resumeSeqRef.current = {};
      shouldResumeRef.current = false;
      setInternalExperimentId(null);
      setTimeline(createInitialTimelineState(null));
      setStreamStatus('idle');
      setStreamError(null);
      setArtifactManifest(null);
    }
  }, [workspaceId]);

  const activeExperimentId = isValidExperimentUuid(selectedExperimentId)
    ? selectedExperimentId
    : null;

  useEffect(() => {
    // Always close any prior monitor connection before opening another.
    if (streamCleanupRef.current) {
      streamCleanupRef.current();
      streamCleanupRef.current = null;
    }

    if (!activeExperimentId) {
      activeExperimentRef.current = null;
      setTimeline(createInitialTimelineState(null));
      setStreamStatus('idle');
      setStreamError(null);
      setApprovalError(null);
      setApprovalConflict(false);
      setArtifactManifest(null);
      return;
    }

    const isSameExperimentReconnect =
      shouldResumeRef.current && activeExperimentRef.current === activeExperimentId;
    shouldResumeRef.current = false;
    activeExperimentRef.current = activeExperimentId;

    const initialLastSeq = isSameExperimentReconnect
      ? (resumeSeqRef.current[activeExperimentId] ?? 0)
      : 0;

    if (!isSameExperimentReconnect) {
      delete resumeSeqRef.current[activeExperimentId];
      setTimeline(createInitialTimelineState(activeExperimentId));
      setArtifactManifest(null);
    }

    setStreamStatus('connecting');
    setStreamError(null);
    setApprovalError(null);
    setApprovalConflict(false);

    let active = true;
    const cleanup = subscribeToPipelineStream(
      activeExperimentId,
      {
        onEvent: (event: PipelineEvent) => {
          if (!active) return;
          setStreamStatus('live');
          if (typeof event.seq === 'number') {
            resumeSeqRef.current[activeExperimentId] = Math.max(
              resumeSeqRef.current[activeExperimentId] ?? 0,
              event.seq,
            );
          }
          if (event.type === 'approval.requested') {
            setApprovalError(null);
            setApprovalConflict(false);
          }
          if (event.type === 'approval.resolved') {
            setApprovalError(null);
            setApprovalConflict(false);
          }
          setTimeline((prev) => reduceTimeline(prev, event));
        },
        onError: (err) => {
          if (!active) return;
          const es = (err as { target?: { readyState?: number } })?.target;
          if (
            es &&
            typeof EventSource !== 'undefined' &&
            es.readyState === EventSource.CONNECTING
          ) {
            return;
          }
          const detail = err instanceof Error && err.message ? err.message : 'Stream disconnected';
          setStreamError(detail);
          setStreamStatus('error');
          if (streamCleanupRef.current) {
            streamCleanupRef.current();
            streamCleanupRef.current = null;
          }
        },
        onComplete: () => {
          if (!active) return;
          streamCleanupRef.current = null;
          setStreamStatus('closed');
          void loadExperiments({ silent: true });
          onPipelineTerminalRef.current?.();
        },
      },
      { initialLastSeq },
    );

    streamCleanupRef.current = cleanup;

    return () => {
      active = false;
      if (streamCleanupRef.current) {
        streamCleanupRef.current();
        streamCleanupRef.current = null;
      }
    };
  }, [activeExperimentId, streamNonce, loadExperiments]);

  // Fetch the authorized run artifact manifest when a run succeeds/completes.
  const activeRun = selectActiveRun(timeline);
  const completedRunIdForManifest =
    activeRun && activeRun.status === 'succeeded' ? activeRun.runId : null;

  useEffect(() => {
    if (!completedRunIdForManifest) {
      setArtifactManifest(null);
      return;
    }
    let active = true;
    fetchRunArtifactManifest(completedRunIdForManifest).then((result) => {
      if (!active) return;
      if (result.ok) setArtifactManifest(result.manifest);
    });
    return () => {
      active = false;
    };
  }, [completedRunIdForManifest]);

  const handleDetach = () => {
    if (streamCleanupRef.current) {
      streamCleanupRef.current();
      streamCleanupRef.current = null;
    }
    setStreamStatus('detached');
    onShowToastRef.current?.(
      'Detached monitor stream (if this connection owned the run, server execution aborted; followers leave the owner running).',
    );
  };

  const handleReconnect = () => {
    if (!activeExperimentId) return;
    shouldResumeRef.current = true;
    setStreamNonce((n) => n + 1);
  };

  const handleGateDecision = async (decision: 'approved' | 'rejected') => {
    const gate = timelineRef.current.pendingApproval;
    if (!activeExperimentId || !gate || pendingDecisionRef.current) return;

    pendingDecisionRef.current = true;
    const token = ++decisionTokenRef.current;
    setIsSubmittingApproval(true);
    setApprovalError(null);

    try {
      const result = await sendPipelineApproval({
        experimentId: activeExperimentId,
        gateSeq: gate.seq,
        decision,
      });

      const currentGate = timelineRef.current.pendingApproval;
      const stillSameGate =
        activeExperimentRef.current === activeExperimentId &&
        currentGate?.seq === gate.seq;

      if (!result.ok) {
        if (!stillSameGate) return;
        const errMsg =
          result.error || `Approval decision refused (HTTP ${result.status})`;
        setApprovalError(errMsg);
        if (result.status === 409) {
          setApprovalConflict(true);
        }
        onShowToastRef.current?.(errMsg);
        return;
      }

      if (!stillSameGate) return;
      onShowToastRef.current?.(
        decision === 'approved'
          ? `Approved gate #${gate.seq}; awaiting execution events.`
          : `Rejected gate #${gate.seq}; cancelling pipeline.`,
      );
    } finally {
      if (decisionTokenRef.current === token) {
        pendingDecisionRef.current = false;
        setIsSubmittingApproval(false);
      }
    }
  };

  const selectedMeta =
    experiments.find((exp) => exp.id === activeExperimentId) ?? null;

  return (
    <div className="space-y-4">
      {/* Experiment Picker Card */}
      <div className="border border-[var(--border-primary)] bg-[var(--card-bg)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <div className="text-xs uppercase font-bold text-[var(--text-primary)] tracking-wide">
              Live per-experiment pipeline timeline
            </div>
            <p className="text-[11px] text-[var(--text-dim)] font-sans mt-0.5">
              Select a workspace experiment to follow its 8 pipeline stages live, approve or reject
              gates inline, or replay a completed run from durable events.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadExperiments()}
              disabled={isLoadingList}
              className="flex items-center gap-1.5 px-2.5 py-1.5 border border-[var(--border-primary)] text-[10px] text-[var(--text-dim)] hover:text-[#f97316] disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${isLoadingList ? 'animate-spin' : ''}`} />
              Refresh list
            </button>
            {onOpenExperiments && (
              <button
                type="button"
                onClick={onOpenExperiments}
                className="flex items-center gap-1.5 px-2.5 py-1.5 border border-[var(--border-primary)] text-[10px] text-[var(--text-dim)] hover:text-[#f97316]"
              >
                <ExternalLink className="h-3 w-3" />
                Experiments
              </button>
            )}
          </div>
        </div>

        {listError && (
          <div className="flex items-start gap-2 border border-red-500/40 bg-red-500/10 px-3 py-2 text-[11px] text-red-200 font-sans">
            <AlertTriangle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
            <span>{listError}</span>
          </div>
        )}

        {isLoadingList && experiments.length === 0 ? (
          <div className="border border-[var(--border-primary)] bg-[var(--bg-surface)] p-5 flex items-center justify-center gap-2 text-xs text-[var(--text-dim)]">
            <Loader2 className="h-4 w-4 animate-spin text-[#f97316]" />
            Loading experiments from database…
          </div>
        ) : experiments.length === 0 ? (
          <div className="border border-dashed border-[var(--border-primary)] bg-[var(--bg-surface)] p-5 text-center space-y-2">
            <div className="text-xs font-bold text-[var(--text-primary)]">
              No experiments in this workspace yet
            </div>
            <p className="text-[11px] text-[var(--text-dim)] font-sans">
              Create an experiment in the Experiments tab first, then select it here to inspect its
              live timeline and approve inline.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-3 flex-wrap">
              <label
                htmlFor="agent-monitor-experiment-picker"
                className="text-[10px] uppercase tracking-wider text-[var(--text-dim)]"
              >
                Experiment
              </label>
              <select
                id="agent-monitor-experiment-picker"
                value={activeExperimentId ?? ''}
                onChange={(event) => {
                  const value = event.target.value;
                  shouldResumeRef.current = false;
                  setSelectedExperimentId(value ? value : null);
                }}
                className="flex-1 min-w-[240px] border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none"
              >
                <option value="">Select an experiment to stream or replay…</option>
                {experiments.map((exp) => {
                  const latestRun = exp.runs.at(-1);
                  const runSummary = latestRun
                    ? `${latestRun.status}${latestRun.verdict ? ` · ${latestRun.verdict}` : ''}`
                    : 'no run yet';
                  return (
                    <option key={exp.id} value={exp.id}>
                      {exp.claimTitle} [{exp.approvalState} · {runSummary}] ({exp.id.slice(0, 8)})
                    </option>
                  );
                })}
              </select>
              {activeExperimentId && (
                <button
                  type="button"
                  onClick={() => {
                    shouldResumeRef.current = false;
                    setStreamNonce((n) => n + 1);
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 border border-[var(--border-primary)] text-xs text-[var(--text-dim)] hover:text-[#f97316] hover:border-[#f97316]"
                  title="Reopen stream from event #1 (replays persisted events)"
                >
                  <Play className="h-3 w-3" />
                  Replay
                </button>
              )}
            </div>

            {selectedExperimentId && !isValidExperimentUuid(selectedExperimentId) && (
              <div className="border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200 font-sans">
                Live timeline requires a valid experiment UUID.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Selected Experiment Timeline */}
      {activeExperimentId && (
        <PipelineTimelineBody
          experimentId={activeExperimentId}
          timeline={timeline}
          streamStatus={streamStatus}
          streamError={streamError}
          experimentMeta={selectedMeta}
          artifactManifest={artifactManifest}
          isSubmittingApproval={isSubmittingApproval}
          approvalError={approvalError}
          approvalConflict={approvalConflict}
          onApprove={() => void handleGateDecision('approved')}
          onReject={() => void handleGateDecision('rejected')}
          onDetach={handleDetach}
          onReconnect={handleReconnect}
          onOpenRunExport={onOpenRunExport}
        />
      )}
    </div>
  );
};
