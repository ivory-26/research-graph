import React, { useCallback, useEffect, useMemo, useState } from 'react';
import NumberFlow, { NumberFlowGroup } from '@number-flow/react';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { DEMO_STRATEGIES } from '../../data/demoWorkspace';
import {
  UNATTRIBUTED_RUN_LABEL,
  latestAgentTask,
  summarizeAgentTasks,
  summarizeAgentTasksByKind,
  type AgentTaskKindSummary,
  type AgentTaskOverview,
} from '../../utils/strategyClient';
import type { AgentTaskRow } from '../../shared/strategies';
import type { AgentTaskStatus, TaskKind } from '../../shared/types';
import { LivePipelineTimeline } from './LivePipelineTimeline';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Separator } from '../ui/separator';
import { cn } from '../../lib/utils';

interface AgentMonitorPageProps {
  /** Active workspace id: a database UUID, or the fixture id when `isLive` is false. */
  workspaceId: string;
  /** True only when an authenticated database workspace is active. */
  isLive: boolean;
  /** Optional controlled experiment id (e.g. synced from URL search param for reload replay). */
  selectedExperimentId?: string | null;
  /** Optional callback invoked when the user picks or clears an experiment. */
  onSelectExperimentId?: (experimentId: string | null) => void;
  /** Optional hook to open the shared ExportModal for a finished run. */
  onOpenRunExport?: (run: { runId: string; label: string }) => void;
  /** Optional navigation shortcut to the Experiments tab. */
  onOpenExperiments?: () => void;
  /** Optional workspace toast notifier. */
  onShowToast?: (message: string) => void;
}

function formatLatency(latencyMs: number | null): string {
  return latencyMs !== null ? `${(latencyMs / 1000).toFixed(2)}s` : '—';
}

function formatCost(costUsd: number, samples: number): string {
  return samples > 0 ? `$${costUsd.toFixed(4)}` : '—';
}

function statusBadgeVariant(
  status: AgentTaskStatus,
): 'success' | 'destructive' | 'warning' | 'secondary' {
  if (status === 'succeeded') return 'success';
  if (status === 'failed' || status === 'rejected') return 'destructive';
  if (status === 'retried') return 'warning';
  return 'secondary';
}

const TASK_KINDS: ReadonlySet<TaskKind> = new Set([
  'ingest',
  'extract_claims',
  'propose_edges',
  'plan_experiment',
  'repair_script',
  'explain_gap',
  'ask_across_sources',
]);

const TASK_STATUSES: ReadonlySet<AgentTaskStatus> = new Set([
  'succeeded',
  'failed',
  'rejected',
  'retried',
]);

export const AgentMonitorPage: React.FC<AgentMonitorPageProps> = ({
  workspaceId,
  isLive,
  selectedExperimentId,
  onSelectExperimentId,
  onOpenRunExport,
  onOpenExperiments,
  onShowToast,
}) => {
  if (!isLive) {
    return (
      <div className="space-y-0">
        <div className="max-w-7xl mx-auto px-6 pt-6">
          <div className="rounded-xl border border-dashed border-border bg-card px-4 py-3 text-xs text-muted-foreground">
            <span className="font-mono uppercase text-xs font-bold tracking-wider text-foreground mr-2">
              Fixture workspace · offline demo
            </span>
            The live per-experiment pipeline timeline requires a signed-in database workspace with a
            real experiment UUID. No stage timings, costs, or approvals are fabricated in demo mode.
          </div>
        </div>
        <DemoAgentMonitorPage />
      </div>
    );
  }
  return (
    <LiveAgentMonitorPage
      workspaceId={workspaceId}
      selectedExperimentId={selectedExperimentId}
      onSelectExperimentId={onSelectExperimentId}
      onOpenRunExport={onOpenRunExport}
      onOpenExperiments={onOpenExperiments}
      onShowToast={onShowToast}
    />
  );
};

/** The intentional offline demo. Never presented as measured run output. */
const DemoAgentMonitorPage: React.FC = () => {
  const totalTasks = DEMO_STRATEGIES.reduce((sum, s) => sum + s.attempts, 0);
  const avgLatency =
    DEMO_STRATEGIES.length > 0
      ? Number(
          (
            DEMO_STRATEGIES.reduce((sum, s) => sum + s.avgLatencyMs, 0) /
            DEMO_STRATEGIES.length /
            1000
          ).toFixed(1),
        )
      : 0.0;

  return (
    <div className="mx-auto max-w-7xl p-6 space-y-6 animate-fade-in">
      <div className="rounded-xl border border-status-warn/40 bg-status-warn/10 px-4 py-2.5 text-xs text-foreground">
        <strong className="font-bold">Demo fixture · not measured.</strong> The tasks, latencies and
        costs below are a recorded fixture, not rows from a database workspace.
      </div>

      {/* 3 KPI Cards */}
      <NumberFlowGroup>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-mono uppercase tracking-wider">
                Pipeline Status
              </CardDescription>
              <CardTitle className="text-2xl font-extrabold font-mono">
                <span className="text-status-ok">IDLE</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">No active execution</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-mono uppercase tracking-wider">
                Agent Tasks
              </CardDescription>
              <CardTitle className="text-2xl font-extrabold font-mono tabular-nums">
                <NumberFlow value={totalTasks} respectMotionPreference willChange />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">Recorded attempts in demo fixture</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardDescription className="text-xs font-mono uppercase tracking-wider">
                  Avg Latency
                </CardDescription>
                <Badge variant="brand">PREVIEW</Badge>
              </div>
              <CardTitle className="text-2xl font-extrabold font-mono tabular-nums">
                <span className="text-brand">
                  <NumberFlow
                    value={avgLatency}
                    suffix="s"
                    format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                    respectMotionPreference
                    willChange
                  />
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">Mean task duration in demo fixture</p>
            </CardContent>
          </Card>
        </div>
      </NumberFlowGroup>

      {/* Pipeline & Seeded Spec */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Research Pipeline</CardTitle>
            <CardDescription className="text-xs">
              Configured agent execution stages
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {[
              {
                name: 'Source ingestion agent',
                desc: 'Extract and normalize PDF content with unpdf',
                status: 'STANDBY' as const,
                tone: 'bg-status-ok',
              },
              {
                name: 'Claim extraction agent',
                desc: 'Identify testable empirical research claims',
                status: 'STANDBY' as const,
                tone: 'bg-status-ok',
              },
              {
                name: 'Evidence validation agent',
                desc: 'Verify verbatim quotes and chunk anchors',
                status: 'STANDBY' as const,
                tone: 'bg-status-ok',
              },
              {
                name: 'Experiment planner',
                desc: 'Generate an experiment specification',
                status: 'WAITING' as const,
                tone: 'bg-brand',
              },
              {
                name: 'Sandbox runner',
                desc: 'Execute approved Python script in E2B',
                status: 'WAITING' as const,
                tone: 'bg-muted-foreground',
              },
            ].map((stage, idx, arr) => (
              <div key={stage.name}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={cn('size-2.5 rounded-full shrink-0', stage.tone)} />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground">{stage.name}</div>
                      <div className="text-xs text-muted-foreground">{stage.desc}</div>
                    </div>
                  </div>
                  <Badge variant={stage.status === 'STANDBY' ? 'secondary' : 'outline'}>
                    {stage.status}
                  </Badge>
                </div>
                {idx < arr.length - 1 && <Separator className="mt-3.5" />}
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recorded Seed Task · extract_claims</CardTitle>
            <CardDescription className="text-xs">
              The seeded workspace records Meta&apos;s Contributor model; application runtime stays on
              gemini-3.8-flash.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Task Input Spec
              </div>
              <pre className="rounded-lg border border-border bg-secondary/40 p-3 text-xs font-mono text-foreground overflow-x-auto leading-relaxed">
                {`source_ids: ["src-1"]
strategy: "sectioned"
model: "muse-spark-1.3-contributor"
max_attempts: 2`}
              </pre>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Task Output Spec
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Candidate claim extraction and evidence passage linking. Verbatim quote validation
                requires 100% exact substring match against chunk anchors (e.g. chunk-1).
              </p>
            </div>

            <Separator />

            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status:</span>
                <Badge variant="secondary">STANDBY</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Reproduction Mode:</span>
                <strong className="text-foreground font-mono">adapted</strong>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

interface LiveTasksState {
  workspaceId: string;
  status: 'loading' | 'ready' | 'error';
  tasks: AgentTaskRow[];
  error: string | null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function normalizeTasks(data: unknown): AgentTaskRow[] {
  const rows = asRecord(data)?.tasks;
  if (!Array.isArray(rows)) return [];
  const tasks: AgentTaskRow[] = [];
  for (const value of rows) {
    const row = asRecord(value) ?? {};
    if (!TASK_KINDS.has(row.taskKind as TaskKind)) continue;
    if (!TASK_STATUSES.has(row.status as AgentTaskStatus)) continue;
    tasks.push({
      id: String(row.id ?? ''),
      taskKind: row.taskKind as TaskKind,
      strategyId: String(row.strategyId ?? 'unassigned'),
      runId: typeof row.runId === 'string' ? row.runId : null,
      runLabel: typeof row.runLabel === 'string' ? row.runLabel : null,
      model: typeof row.model === 'string' ? row.model : null,
      status: row.status as AgentTaskStatus,
      latencyMs:
        typeof row.latencyMs === 'number' && Number.isFinite(row.latencyMs) ? row.latencyMs : null,
      costUsd:
        typeof row.costUsd === 'number' && Number.isFinite(row.costUsd) ? row.costUsd : null,
      error: typeof row.error === 'string' ? row.error : null,
      createdAt: typeof row.createdAt === 'string' ? row.createdAt : null,
    });
  }
  return tasks;
}

async function fetchAgentTasks(workspaceId: string, signal: AbortSignal): Promise<AgentTaskRow[]> {
  const res = await fetch(`/api/strategies?workspaceId=${encodeURIComponent(workspaceId)}`, {
    signal,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      data && typeof (data as { error?: unknown }).error === 'string'
        ? String((data as { error: string }).error)
        : `HTTP ${res.status}`,
    );
  }
  return normalizeTasks(data);
}

function formatRecordedAt(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function KpiCards({ summary }: { summary: AgentTaskOverview }) {
  const breakdown = [
    `${summary.succeeded} succeeded`,
    `${summary.failed} failed`,
    `${summary.retried} retried`,
    ...(summary.rejected > 0 ? [`${summary.rejected} rejected`] : []),
  ].join(' · ');

  return (
    <NumberFlowGroup>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-mono uppercase tracking-wider">
              AGENT TASKS
            </CardDescription>
            <CardTitle className="text-2xl font-extrabold font-mono tabular-nums">
              <NumberFlow value={summary.totalTasks} respectMotionPreference willChange />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">{breakdown}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-mono uppercase tracking-wider">
              AVG LATENCY
            </CardDescription>
            <CardTitle className="text-2xl font-extrabold font-mono tabular-nums">
              <span className="text-brand">{formatLatency(summary.avgLatencyMs)}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {summary.latencySamples > 0
                ? `Mean over ${summary.latencySamples} timed task${summary.latencySamples === 1 ? '' : 's'}`
                : 'No latency recorded'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-mono uppercase tracking-wider">
              ESTIMATED COST
            </CardDescription>
            <CardTitle className="text-2xl font-extrabold font-mono tabular-nums">
              {formatCost(summary.totalCostUsd, summary.costSamples)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Sum of recorded cost_usd · estimate, not billing
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-mono uppercase tracking-wider">
              MODELS OBSERVED
            </CardDescription>
            <CardTitle className="text-2xl font-extrabold font-mono tabular-nums">
              <NumberFlow value={summary.models.length} respectMotionPreference willChange />
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground break-words">
              {summary.models.length > 0 ? summary.models.join(' · ') : 'No model recorded'}
            </p>
          </CardContent>
        </Card>
      </div>
    </NumberFlowGroup>
  );
}

function KindTable({
  summaries,
  onSelectTask,
}: {
  summaries: AgentTaskKindSummary[];
  onSelectTask: (taskId: string) => void;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Agent Tasks by Kind</CardTitle>
          <span className="text-xs font-mono text-muted-foreground">
            {summaries.length} kind{summaries.length === 1 ? '' : 's'} · click a row for latest task
          </span>
        </div>
      </CardHeader>

      <CardContent>
        {summaries.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-secondary/30 p-6 text-center space-y-1">
            <div className="text-sm font-semibold text-foreground">No agent tasks yet</div>
            <p className="text-xs text-muted-foreground">
              Every model call writes exactly one agent_tasks row, including failures. Rows appear
              here after the first ingestion or pipeline run.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground uppercase tracking-wider">
                  <th className="pb-2 font-medium">TASK KIND</th>
                  <th className="pb-2 text-right font-medium">COUNT</th>
                  <th className="pb-2 font-medium">LATEST STATUS</th>
                  <th className="pb-2 font-medium">MODELS</th>
                  <th className="pb-2 text-right font-medium">AVG LATENCY</th>
                  <th className="pb-2 text-right font-medium">COST</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {summaries.map((summary) => (
                  <tr
                    key={summary.taskKind}
                    onClick={() => {
                      if (summary.latestTaskId) onSelectTask(summary.latestTaskId);
                    }}
                    className="cursor-pointer hover:bg-surface-hover transition-colors"
                    title={`Show the latest ${summary.taskKind} task`}
                  >
                    <td className="py-3 font-semibold text-foreground">{summary.taskKind}</td>
                    <td className="py-3 text-right text-foreground tabular-nums">
                      {summary.count}
                    </td>
                    <td className="py-3">
                      <Badge variant={statusBadgeVariant(summary.latestStatus)}>
                        {summary.latestStatus.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-3 text-muted-foreground">
                      {summary.models.length > 0 ? summary.models.join(' · ') : '—'}
                    </td>
                    <td className="py-3 text-right text-muted-foreground tabular-nums">
                      {formatLatency(summary.avgLatencyMs)}
                    </td>
                    <td className="py-3 text-right text-muted-foreground tabular-nums">
                      {formatCost(summary.totalCostUsd, summary.costSamples)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="pt-3 text-xs text-muted-foreground">
              Latest status is read from each kind&apos;s most recent agent_tasks row.
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function TaskDetail({ task }: { task: AgentTaskRow | null }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">
          {task ? `Task detail · ${task.taskKind}` : 'Task detail'}
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {task === null ? (
          <div className="rounded-lg border border-dashed border-border bg-secondary/30 p-6 text-center space-y-1">
            <div className="text-sm font-semibold text-foreground">No task selected</div>
            <p className="text-xs text-muted-foreground">
              Once agent_tasks rows exist, the latest attempt is shown here with its model, latency,
              cost and run attribution.
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-foreground">{task.taskKind}</span>
              <Badge variant={statusBadgeVariant(task.status)}>{task.status.toUpperCase()}</Badge>
              <Badge variant="secondary">{task.strategyId}</Badge>
            </div>

            <Separator />

            <div className="space-y-2 text-xs">
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Model:</span>
                <strong className="text-foreground font-mono text-right break-all">
                  {task.model ?? '—'}
                </strong>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Latency:</span>
                <strong className="text-foreground font-mono">
                  {formatLatency(task.latencyMs)}
                </strong>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Cost:</span>
                <strong className="text-foreground font-mono">
                  {task.costUsd !== null ? `$${task.costUsd.toFixed(6)}` : '—'}
                </strong>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Run:</span>
                <strong
                  className="text-foreground font-mono text-right break-all"
                  title={task.runId ?? undefined}
                >
                  {task.runLabel ?? task.runId ?? UNATTRIBUTED_RUN_LABEL}
                </strong>
              </div>
              {task.runLabel && task.runId && (
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Run ID:</span>
                  <span className="text-muted-foreground font-mono text-right break-all">
                    {task.runId}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">Recorded:</span>
                <span className="text-muted-foreground font-mono text-right">
                  {formatRecordedAt(task.createdAt)}
                </span>
              </div>
            </div>

            {task.error && (
              <div className="space-y-1.5 pt-2 border-t border-border">
                <div className="text-xs font-mono uppercase text-muted-foreground">Error</div>
                <pre className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive font-mono overflow-x-auto whitespace-pre-wrap leading-relaxed">
                  {task.error}
                </pre>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Live mode: pairs the per-experiment SSE timeline (stages, inline approval,
 * live run output, verdict) with the workspace's persisted `agent_tasks`
 * summary. Never substitutes fixture data for a live workspace.
 */
const LiveAgentMonitorPage: React.FC<Omit<AgentMonitorPageProps, 'isLive'>> = ({
  workspaceId,
  selectedExperimentId,
  onSelectExperimentId,
  onOpenRunExport,
  onOpenExperiments,
  onShowToast,
}) => {
  const [state, setState] = useState<LiveTasksState>(() => ({
    workspaceId,
    status: 'loading',
    tasks: [],
    error: null,
  }));
  const [revision, setRevision] = useState(0);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const handlePipelineTerminal = useCallback(() => {
    setRevision((value) => value + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setState((prev) => ({
      workspaceId,
      status: prev.workspaceId === workspaceId && prev.status === 'ready' ? 'ready' : 'loading',
      tasks: prev.workspaceId === workspaceId ? prev.tasks : [],
      error: null,
    }));
    setSelectedTaskId(null);

    fetchAgentTasks(workspaceId, controller.signal)
      .then((tasks) => {
        if (!active) return;
        setState({ workspaceId, status: 'ready', tasks, error: null });
      })
      .catch((err: unknown) => {
        if (!active || controller.signal.aborted) return;
        setState({
          workspaceId,
          status: 'error',
          tasks: [],
          error: err instanceof Error ? err.message : 'Failed to load agent tasks',
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [workspaceId, revision]);

  const live = state.workspaceId === workspaceId ? state : null;
  const status = live?.status ?? 'loading';
  const tasks = useMemo(() => live?.tasks ?? [], [live]);

  const summary = useMemo(() => summarizeAgentTasks(tasks), [tasks]);
  const kindSummaries = useMemo(() => summarizeAgentTasksByKind(tasks), [tasks]);
  const selectedTask = useMemo(() => {
    if (selectedTaskId) {
      const found = tasks.find((task) => task.id === selectedTaskId);
      if (found) return found;
    }
    return latestAgentTask(tasks);
  }, [tasks, selectedTaskId]);

  return (
    <div className="mx-auto max-w-7xl p-6 space-y-6 animate-fade-in">
      <LivePipelineTimeline
        workspaceId={workspaceId}
        selectedExperimentId={selectedExperimentId}
        onSelectExperimentId={onSelectExperimentId}
        onOpenRunExport={onOpenRunExport}
        onOpenExperiments={onOpenExperiments}
        onShowToast={onShowToast}
        onPipelineTerminal={handlePipelineTerminal}
      />

      <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
        <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
          LIVE AGENT_TASKS · DATABASE
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setRevision((value) => value + 1)}
        >
          <RefreshCw className="size-3.5" />
          <span>Refresh tasks</span>
        </Button>
      </div>

      {status === 'loading' ? (
        <Card>
          <CardContent className="p-10">
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-brand" />
              <span>Loading agent_tasks rows from the database…</span>
            </div>
          </CardContent>
        </Card>
      ) : status === 'error' ? (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-xs">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="size-4 mt-0.5 text-destructive shrink-0" />
              <div>
                <div className="font-bold text-foreground">Agent tasks unavailable</div>
                <div className="text-muted-foreground">
                  {live?.error ?? 'Failed to load agent tasks'}
                </div>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRevision((value) => value + 1)}
            >
              <RefreshCw className="size-3" />
              <span>Retry</span>
            </Button>
          </div>
          <Card>
            <CardContent className="p-8">
              <p className="text-center text-xs text-muted-foreground">
                No values are shown because this page never substitutes fixture data for a live
                workspace.
              </p>
            </CardContent>
          </Card>
        </div>
      ) : (
        <>
          <KpiCards summary={summary} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <KindTable summaries={kindSummaries} onSelectTask={setSelectedTaskId} />
            <TaskDetail task={selectedTask} />
          </div>
        </>
      )}
    </div>
  );
};
