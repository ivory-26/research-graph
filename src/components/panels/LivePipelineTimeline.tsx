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
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import HoldButton from '../react-bits/HoldButton';
import { cn } from '../../lib/utils';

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
      return 'bg-brand animate-pulse';
    case 'succeeded':
      return 'bg-status-ok';
    case 'failed':
      return 'bg-destructive';
    case 'cancelled':
      return 'bg-status-warn';
    case 'idle':
      return 'bg-border-strong';
  }
}

function stageBadgeVariant(
  status: TimelineStageStatus,
): 'brand' | 'success' | 'destructive' | 'warning' | 'outline' {
  switch (status) {
    case 'running':
      return 'brand';
    case 'succeeded':
      return 'success';
    case 'failed':
      return 'destructive';
    case 'cancelled':
      return 'warning';
    case 'idle':
      return 'outline';
  }
}

function pipelineBadgeVariant(
  status: TimelinePipelineStatus,
): 'brand' | 'success' | 'destructive' | 'warning' | 'outline' {
  switch (status) {
    case 'running':
      return 'brand';
    case 'completed':
      return 'success';
    case 'failed':
      return 'destructive';
    case 'cancelled':
      return 'warning';
    case 'idle':
      return 'outline';
  }
}

function verdictBadgeVariant(verdict: Verdict): 'success' | 'destructive' | 'warning' {
  if (verdict === 'match') return 'success';
  if (verdict === 'mismatch' || verdict === 'failed') return 'destructive';
  return 'warning';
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
  const [tapHint, setTapHint] = useState<string | null>(null);
  const { spec, repair } = gate;
  const primaryScript = pickPrimaryScript(spec);
  const actionsDisabled = isSubmitting || alreadyDecided;

  return (
    <div
      data-testid="inline-approval-card"
      className="rounded-specimen border border-brand/50 border-l-4 border-l-brand bg-brand-muted p-5 space-y-4"
    >
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            {repair ? (
              <Badge variant="warning">
                <ShieldAlert className="size-3" />
                <span>REPAIR APPROVAL</span>
              </Badge>
            ) : (
              <Badge variant="brand">AWAIT_APPROVAL</Badge>
            )}
            <span className="text-xs font-mono text-muted-foreground uppercase tabular-nums">
              Gate #{gate.seq} · {formatTimestamp(gate.requestedAt)}
            </span>
          </div>
          <h3 className="font-serif text-base font-semibold text-foreground">
            {repair
              ? `Repair candidate for failed run ${repair.parentRunId}`
              : 'Human approval required before sandbox execution'}
          </h3>
          {repair && (
            <p className="text-xs text-status-warn">
              Parent run: <code className="font-mono">{repair.parentRunId}</code>
              {repair.attempt != null ? ` · proposed next attempt ${repair.attempt}` : ''}
            </p>
          )}
        </div>
        <div className="text-xs text-muted-foreground font-mono">
          Experiment {experimentId.slice(0, 8)}…
        </div>
      </div>

      {errorMessage && (
        <div className="flex items-start gap-2 rounded-specimen border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <AlertTriangle className="size-4 mt-0.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Offered Spec Hairline Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-y border-border divide-y sm:divide-y-0 sm:divide-x divide-border text-xs">
        <div className="py-3 sm:pr-3">
          <div className="text-xs font-mono uppercase text-muted-foreground">Mode &amp; Runner</div>
          <div className="text-foreground font-semibold uppercase mt-0.5">
            {spec.mode} · {spec.language}
          </div>
          <div className="text-xs text-dim truncate font-mono" title={spec.image}>
            Image {spec.image}
          </div>
        </div>
        <div className="py-3 sm:px-3">
          <div className="text-xs font-mono uppercase text-muted-foreground">
            Isolation &amp; Compute
          </div>
          <div className="text-status-ok font-semibold uppercase mt-0.5">
            Network: {spec.network === 'none' ? 'DISABLED (none)' : spec.network}
          </div>
          <div className="text-xs text-muted-foreground font-mono tabular-nums">
            {spec.cpuCount} vCPU · {spec.memoryMb} MB · {spec.timeoutSeconds}s TTL
          </div>
        </div>
        <div className="py-3 sm:px-3">
          <div className="text-xs font-mono uppercase text-muted-foreground">Datasets</div>
          {spec.datasets.length === 0 ? (
            <div className="text-muted-foreground mt-0.5">None declared</div>
          ) : (
            <div className="space-y-0.5 mt-0.5">
              {spec.datasets.map((dataset) => (
                <div key={dataset.path} className="text-foreground font-mono truncate tabular-nums">
                  {dataset.name} ({formatBytes(dataset.bytes)})
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="py-3 sm:pl-3">
          <div className="text-xs font-mono uppercase text-muted-foreground">
            Criteria ({spec.criteria.mode})
          </div>
          <div className="space-y-0.5 font-mono mt-0.5">
            {spec.criteria.checks.map((check) => (
              <div key={`${check.metric}-${check.op}`} className="text-foreground">
                {check.metric} {formatOp(check.op)} {check.value}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap text-xs">
        <div className="text-muted-foreground font-mono">
          Entrypoint: <code className="text-foreground">{spec.entrypoint}</code>
        </div>
        {Object.keys(spec.parameters).length > 0 && (
          <div className="text-xs font-mono text-muted-foreground">
            Params:{' '}
            <span className="text-foreground">
              {Object.entries(spec.parameters)
                .map(([key, value]) => `${key}=${String(value)}`)
                .join(' · ')}
            </span>
          </div>
        )}
      </div>

      {primaryScript && (
        <details className="text-xs">
          <summary className="cursor-pointer font-mono text-muted-foreground hover:text-foreground">
            Inspect script ({primaryScript.path} · {Object.keys(spec.files).length} file
            {Object.keys(spec.files).length === 1 ? '' : 's'})
          </summary>
          <pre className="mt-2 max-h-48 overflow-auto rounded-specimen border border-border bg-card p-3 font-mono text-xs text-muted-foreground whitespace-pre-wrap">
            {primaryScript.code}
          </pre>
        </details>
      )}

      <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
        <p className="text-xs text-muted-foreground font-mono">
          {tapHint ? (
            <span className="text-brand">{tapHint}</span>
          ) : (
            'Hold 0.8s to authorize offline sandbox execution. Reject cancels at gate.'
          )}
        </p>
        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={actionsDisabled}
            onClick={onReject}
          >
            {isSubmitting ? 'Sending...' : 'Reject & Cancel Pipeline'}
          </Button>
          <HoldButton
            size="sm"
            holdTime={850}
            releaseTime={200}
            radius={3}
            backgroundColor="var(--secondary)"
            fillColor="var(--primary)"
            textColor="var(--foreground)"
            fillTextColor="var(--primary-foreground)"
            disabled={actionsDisabled}
            doneLabel="Authorized"
            onHold={() => {
              setTapHint(null);
              onApprove();
            }}
            onTap={() =>
              setTapHint('Press & hold 0.8s to authorize offline sandbox execution')
            }
          >
            {isSubmitting
              ? 'Submitting...'
              : repair
                ? 'Approve Repair & Execute'
                : 'Approve & Execute'}
          </HoldButton>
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
    <div className="rounded-specimen border border-border bg-card divide-y divide-border overflow-hidden">
      <div className="px-4 py-3 flex items-center justify-between gap-2 bg-secondary/40 flex-wrap">
        <span className="text-xs font-mono font-bold uppercase tracking-wider text-foreground">
          Pipeline stages (fixed order)
        </span>
        <span className="text-xs font-mono text-muted-foreground">
          Measured from stream events and agent_tasks rows
        </span>
      </div>

      {stages.map((row, index) => (
        <div key={row.stage} className="p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <span
                aria-hidden="true"
                className={cn(
                  'inline-block size-2.5 rounded-specimen shrink-0',
                  stagePipClass(row.status),
                )}
              />
              <span className="text-xs font-mono text-muted-foreground w-5 tabular-nums">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-foreground">
                    {STAGE_LABELS[row.stage]}
                  </span>
                  <code className="text-xs font-mono text-muted-foreground">{row.stage}</code>
                  {row.starts > 1 && <Badge variant="outline">attempt {row.starts}</Badge>}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1 text-xs font-mono text-muted-foreground tabular-nums">
                <Clock className="size-3" />
                {row.status === 'running' ? 'running…' : formatDurationMs(row.durationMs)}
              </span>
              <Badge variant={stageBadgeVariant(row.status)}>{row.status.toUpperCase()}</Badge>
            </div>
          </div>

          {row.task ? (
            <div className="ml-8 grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-specimen border border-border bg-secondary/30 text-xs font-mono">
              <div className="px-3 py-2">
                <div className="text-muted-foreground uppercase">Model</div>
                <div className="text-foreground font-semibold break-all">{row.task.model}</div>
              </div>
              <div className="px-3 py-2">
                <div className="text-muted-foreground uppercase">Strategy</div>
                <div className="text-foreground">{row.task.strategyId ?? '—'}</div>
              </div>
              <div className="px-3 py-2">
                <div className="text-muted-foreground uppercase">Tokens</div>
                <div className="text-foreground tabular-nums">
                  {formatTaskTokens(row.task.promptTokens, row.task.completionTokens)}
                </div>
              </div>
              <div className="px-3 py-2">
                <div className="text-muted-foreground uppercase">Cost</div>
                <div className="text-foreground tabular-nums">
                  {formatTaskCostUsd(row.task.costUsd)}
                </div>
              </div>
              <div className="px-3 py-2">
                <div className="text-muted-foreground uppercase">Latency</div>
                <div className="text-foreground tabular-nums">
                  {formatDurationMs(row.task.latencyMs)}
                </div>
              </div>
            </div>
          ) : row.taskId ? (
            <div className="ml-8 text-xs font-mono text-muted-foreground">
              Linked task <code className="text-foreground">{row.taskId}</code> (awaiting
              agent_task.recorded telemetry)
            </div>
          ) : null}

          {row.error && (
            <details className="ml-8 text-xs">
              <summary className="cursor-pointer text-destructive hover:opacity-80 font-medium">
                Stage error details
              </summary>
              <pre className="mt-1.5 rounded-specimen border border-destructive/30 bg-destructive/10 p-2.5 font-mono text-xs text-destructive whitespace-pre-wrap">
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
      <div className="rounded-specimen border border-border bg-card p-4 flex items-center justify-between gap-3 flex-wrap">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={pipelineBadgeVariant(timeline.status)}>{timeline.status}</Badge>
            {timeline.mode && <Badge variant="brand">{timeline.mode.toUpperCase()}</Badge>}
            <span className="text-xs font-mono text-muted-foreground tabular-nums">
              Stream: <strong className="text-foreground uppercase">{streamStatus}</strong>
              {timeline.lastSeq > 0 ? ` · seq #${timeline.lastSeq}` : ''}
            </span>
          </div>
          <div className="text-sm font-semibold text-foreground truncate">
            {experimentMeta?.claimTitle ?? `Experiment ${experimentId}`}
          </div>
          {timeline.failureError && (
            <div className="text-xs text-destructive">Failure: {timeline.failureError}</div>
          )}
          {timeline.cancellationReason && (
            <div className="text-xs text-status-warn">
              Pipeline cancelled ({timeline.cancellationReason}) at gate — execution skipped.
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {canDetach && onDetach && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onDetach}
                title="Disconnects this EventSource. If this connection owns execution start, closing it aborts the server run."
              >
                <Unplug className="size-3.5" />
                <span>Detach</span>
              </Button>
              <span className="text-xs text-muted-foreground">
                Closes client stream (aborts run if this tab owns it)
              </span>
            </div>
          )}
          {(streamStatus === 'detached' || streamStatus === 'error') && onReconnect && (
            <Button type="button" variant="outline" size="sm" onClick={onReconnect}>
              <RefreshCw className="size-3.5" />
              <span>Reconnect</span>
            </Button>
          )}
        </div>
      </div>

      {streamError && (
        <div className="flex items-start gap-2 rounded-specimen border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <AlertTriangle className="size-4 mt-0.5 shrink-0" />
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

      {/* Additional recorded tasks */}
      {unlinkedTasks.length > 0 && (
        <div className="rounded-specimen border border-border bg-card overflow-hidden">
          <div className="border-b border-border bg-secondary/30 px-4 py-2.5 text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Additional recorded tasks ({unlinkedTasks.length})
          </div>
          <div className="divide-y divide-border">
            {unlinkedTasks.map((task) => (
              <div
                key={task.id}
                className="flex items-center justify-between gap-3 flex-wrap px-4 py-2.5 text-xs font-mono"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-foreground">{task.taskKind}</span>
                  <span className="text-muted-foreground">{task.model}</span>
                  <span className="text-dim">strategy {task.strategyId ?? '—'}</span>
                </div>
                <div className="flex items-center gap-3 text-muted-foreground tabular-nums">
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
        <div className="grid grid-cols-1 lg:grid-cols-2 border border-border bg-card rounded-specimen divide-y lg:divide-y-0 lg:divide-x divide-border overflow-hidden">
          {/* Active / Latest Run */}
          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                <Terminal className="size-4 text-brand" />
                <span>
                  {activeRun
                    ? `Run · Attempt ${activeRun.attempt !== null ? activeRun.attempt : '—'}`
                    : 'Run output'}
                </span>
              </div>
              {activeRun && (
                <Badge
                  variant={
                    activeRun.status === 'succeeded'
                      ? 'success'
                      : activeRun.status === 'running'
                        ? 'brand'
                        : 'destructive'
                  }
                >
                  {activeRun.status.toUpperCase()}
                </Badge>
              )}
            </div>

            {activeRun ? (
              <>
                <div className="grid grid-cols-2 gap-2 text-xs font-mono border-t border-border pt-2.5 tabular-nums">
                  <div>
                    <span className="text-muted-foreground">Sandbox: </span>
                    <code className="text-foreground">{activeRun.sandboxId ?? 'pending'}</code>
                  </div>
                  <div className="text-right">
                    <span className="text-muted-foreground">Duration: </span>
                    <strong className="text-foreground">
                      {formatDurationMs(activeRun.durationMs)}
                    </strong>
                  </div>
                </div>

                {activeRun.error && (
                  <pre className="rounded-specimen border border-destructive/30 bg-destructive/10 p-2.5 text-xs font-mono text-destructive whitespace-pre-wrap">
                    {activeRun.error}
                  </pre>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono text-muted-foreground tabular-nums">
                    <span>
                      Stdout tail ({activeRun.stdoutTail.length} / {MAX_STDOUT_LINES} lines)
                    </span>
                    {activeRun.truncatedStdoutLines > 0 && (
                      <span>{activeRun.truncatedStdoutLines} earlier trimmed</span>
                    )}
                  </div>
                  <pre className="max-h-56 overflow-auto rounded-specimen border border-border bg-background p-3 font-mono text-xs text-muted-foreground whitespace-pre-wrap">
                    {activeRun.stdoutTail.length > 0
                      ? activeRun.stdoutTail.join('\n')
                      : 'No stdout captured yet.'}
                  </pre>
                </div>
              </>
            ) : (
              <div className="text-xs text-muted-foreground">No sandbox run started yet.</div>
            )}
          </div>

          {/* Verdict, Measured Metrics & Run Artifacts */}
          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-foreground">
                Verdict &amp; Measured Metrics
              </div>
              {timeline.verdict && (
                <Badge variant={verdictBadgeVariant(timeline.verdict.verdict)}>
                  {timeline.verdict.verdict}
                </Badge>
              )}
            </div>

            {timeline.verdict ? (
              <div className="space-y-3 border-t border-border pt-2.5">
                {timeline.verdict.detail.explanation && (
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {timeline.verdict.detail.explanation}
                  </p>
                )}

                {timeline.verdict.detail.checks.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-mono uppercase text-muted-foreground">
                      Criteria checks
                    </div>
                    <table className="w-full text-xs font-mono tabular-nums">
                      <tbody>
                        {timeline.verdict.detail.checks.map((check) => (
                          <tr
                            key={`${check.metric}-${check.op}`}
                            className="border-b border-border/60"
                          >
                            <td className="py-1.5 pr-2 text-muted-foreground">
                              {check.metric} {formatOp(check.op)} {check.threshold}
                            </td>
                            <td className="py-1.5 text-right text-foreground">
                              {check.measured === null ? 'missing' : check.measured}
                            </td>
                            <td className="py-1.5 pl-2 text-right">
                              {check.passed ? (
                                <CheckCircle2 className="size-3.5 text-status-ok inline" />
                              ) : (
                                <XCircle className="size-3.5 text-destructive inline" />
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
              <div className="text-xs text-muted-foreground border-t border-border pt-2.5">
                Verdict appears once EVALUATE completes.
              </div>
            )}

            {activeRun?.metrics && Object.keys(activeRun.metrics).length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-border">
                <div className="text-xs font-mono uppercase text-muted-foreground">
                  Measured run metrics
                </div>
                <table className="w-full text-xs font-mono tabular-nums">
                  <tbody>
                    {Object.entries(activeRun.metrics).map(([key, value]) => (
                      <tr key={key} className="border-b border-border/60">
                        <td className="py-1.5 pr-2 text-muted-foreground">{key}</td>
                        <td className="py-1.5 text-right text-foreground">
                          {Number.isFinite(value) ? value : String(value)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeRun && (
              <div className="space-y-2 pt-2 border-t border-border">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs font-mono uppercase text-muted-foreground">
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
                      className="flex items-center gap-1 text-xs font-mono text-brand hover:underline cursor-pointer"
                    >
                      <ExternalLink className="size-3" />
                      Export artifacts
                    </button>
                  )}
                </div>

                {artifactManifest && artifactManifest.artifacts.length > 0 ? (
                  <div className="space-y-1.5">
                    {artifactManifest.artifacts.map((artifact) => (
                      <div
                        key={artifact.id}
                        className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums"
                      >
                        <span className="text-muted-foreground truncate">
                          {artifact.path} ({formatBytes(artifact.bytes)})
                        </span>
                        {artifact.hasContent && (
                          <a
                            href={artifactDownloadUrl(activeRun.runId, artifact.id)}
                            download
                            className="inline-flex items-center gap-1 text-foreground hover:text-brand"
                          >
                            <Download className="size-3" />
                            Download
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                ) : matchingStoredRun && matchingStoredRun.artifacts.length > 0 ? (
                  <div className="space-y-1.5">
                    {matchingStoredRun.artifacts.map((artifact) => (
                      <div
                        key={artifact.id}
                        className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums"
                      >
                        <span className="text-muted-foreground truncate">
                          {artifact.path} ({formatBytes(artifact.bytes)})
                        </span>
                        <a
                          href={artifactDownloadUrl(activeRun.runId, artifact.id)}
                          download
                          className="inline-flex items-center gap-1 text-foreground hover:text-brand"
                        >
                          <Download className="size-3" />
                          Download
                        </a>
                      </div>
                    ))}
                  </div>
                ) : activeRun.artifacts.length > 0 ? (
                  <div className="text-xs font-mono text-muted-foreground tabular-nums">
                    {activeRun.artifacts
                      .map((artifact) => `${artifact.path} (${formatBytes(artifact.bytes)})`)
                      .join(' · ')}
                  </div>
                ) : (
                  <div className="text-xs text-muted-foreground">
                    No persisted artifacts reported yet.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Compact Event Log */}
      <details className="rounded-specimen border border-border bg-card p-4 text-xs">
        <summary className="cursor-pointer font-mono font-bold uppercase text-xs text-foreground">
          Event log ({timeline.events.length} event{timeline.events.length === 1 ? '' : 's'})
          {timeline.droppedEventLogCount > 0
            ? ` · ${timeline.droppedEventLogCount} older trimmed`
            : ''}
        </summary>
        {timeline.events.length === 0 ? (
          <div className="pt-2 text-xs text-muted-foreground">Waiting for pipeline events…</div>
        ) : (
          <div className="mt-3 max-h-56 overflow-auto divide-y divide-border/60 rounded-specimen border border-border bg-background font-mono">
            {timeline.events.map((entry) => (
              <div
                key={`${entry.seq}-${entry.type}`}
                className="px-3 py-1.5 flex items-center justify-between gap-3 text-xs tabular-nums"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-brand font-bold">#{entry.seq}</span>
                  <span className="text-foreground">{entry.type}</span>
                  <span className="text-muted-foreground truncate">{entry.summary}</span>
                </div>
                <span className="text-dim shrink-0">{formatTimestamp(entry.at)}</span>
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
      {/* Experiment Picker Plate */}
      <div className="rounded-specimen border border-border bg-card p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="space-y-1">
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
              Live per-experiment pipeline timeline
            </h1>
            <p className="text-sm text-muted-foreground">
              Follow the 8 pipeline stages live, authorize execution gates, or replay durable runs.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadExperiments()}
              disabled={isLoadingList}
            >
              <RefreshCw className={cn('size-3.5', isLoadingList && 'animate-spin')} />
              <span>Refresh list</span>
            </Button>
            {onOpenExperiments && (
              <Button type="button" variant="outline" size="sm" onClick={onOpenExperiments}>
                <ExternalLink className="size-3.5" />
                <span>Experiments</span>
              </Button>
            )}
          </div>
        </div>

        {listError && (
          <div className="flex items-start gap-2 rounded-specimen border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            <AlertTriangle className="size-4 mt-0.5 shrink-0" />
            <span>{listError}</span>
          </div>
        )}

        {isLoadingList && experiments.length === 0 ? (
          <div className="rounded-specimen border border-border bg-secondary/40 p-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-brand" />
            <span>Loading experiments from database…</span>
          </div>
        ) : experiments.length === 0 ? (
          <div className="rounded-specimen border border-dashed border-border bg-secondary/25 p-5 text-center space-y-1.5">
            <div className="text-sm font-semibold text-foreground">
              No experiments in this workspace yet
            </div>
            <p className="text-xs text-muted-foreground">
              Create an experiment in Experiments first, then select it here to monitor and approve.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-3 flex-wrap">
              <label
                htmlFor="agent-monitor-experiment-picker"
                className="text-xs font-mono uppercase tracking-wider text-muted-foreground"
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
                className="flex-1 min-w-60 rounded-machined border border-input bg-background px-3 py-2 text-xs text-foreground outline-none focus:border-ring"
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
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    shouldResumeRef.current = false;
                    setStreamNonce((n) => n + 1);
                  }}
                  title="Reopen stream from event #1"
                >
                  <Play className="size-3.5" />
                  <span>Replay</span>
                </Button>
              )}
            </div>

            {selectedExperimentId && !isValidExperimentUuid(selectedExperimentId) && (
              <div className="rounded-specimen border border-status-warn/40 bg-status-warn/10 px-3 py-2 text-xs text-status-warn">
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
