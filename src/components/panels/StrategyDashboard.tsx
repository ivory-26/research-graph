import React, { useMemo } from 'react';
import NumberFlow, { NumberFlowGroup } from '@number-flow/react';
import { DEMO_STRATEGIES } from '../../data/demoWorkspace';
import {
  UNATTRIBUTED_RUN_LABEL,
  aggregateAgentTasksByRun,
  summarizeAgentTaskRuns,
  type AgentTaskRow,
  type AgentTaskRunSummary,
} from '../../utils/strategyClient';
import { X, AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { cn } from '../../lib/utils';

function runDisplayName(run: Pick<AgentTaskRunSummary, 'runId' | 'label'>): string {
  return run.runId === null ? UNATTRIBUTED_RUN_LABEL : run.label;
}

function formatLatency(latencyMs: number | null): string {
  return latencyMs !== null ? `${(latencyMs / 1000).toFixed(2)}s` : '—';
}

function formatCost(costUsd: number | null): string {
  return costUsd !== null ? `$${costUsd.toFixed(4)}` : '—';
}

const RunKpiCard: React.FC<{ run: AgentTaskRunSummary }> = ({ run }) => {
  const attributed = run.runId !== null;
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="text-sm font-mono truncate">
              <span title={runDisplayName(run)}>{runDisplayName(run)}</span>
            </CardTitle>
            <CardDescription className="text-xs font-mono truncate">
              {attributed ? run.runId : 'Tasks without a recorded run'}
            </CardDescription>
          </div>
          <Badge variant={run.failures > 0 ? 'destructive' : 'outline'}>
            {run.failures} failed
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="pt-2">
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono text-xs">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-muted-foreground">Tasks</span>
            <span className="text-foreground tabular-nums">{run.attempts}</span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-muted-foreground">Success</span>
            <span className="text-foreground tabular-nums">{run.successRate.toFixed(0)}%</span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-muted-foreground">Successes</span>
            <span className="text-foreground tabular-nums">{run.successes}</span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-muted-foreground">Avg latency</span>
            <span className="text-muted-foreground tabular-nums">
              {formatLatency(run.avgLatencyMs)}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-muted-foreground">Avg cost</span>
            <span className="text-muted-foreground tabular-nums">
              {formatCost(run.avgCostUsd)}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-muted-foreground">Total cost</span>
            <span className="text-brand font-semibold tabular-nums">
              {run.avgCostUsd !== null ? `$${run.totalCostUsd.toFixed(4)}` : '—'}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

interface StrategyDashboardProps {
  isModal?: boolean;
  isOpen?: boolean;
  onClose?: () => void;
  tasks?: AgentTaskRow[];
  source?: 'api' | 'fixture' | 'error' | 'loading';
}

export const StrategyDashboard: React.FC<StrategyDashboardProps> = ({
  isModal = false,
  isOpen = true,
  onClose,
  tasks,
  source = 'fixture',
}) => {
  const isDatabaseMode = source === 'api' || source === 'error';
  const liveTasks = useMemo(() => tasks ?? [], [tasks]);

  const liveRows = useMemo(
    () => (isDatabaseMode ? aggregateAgentTasksByRun(liveTasks) : []),
    [isDatabaseMode, liveTasks],
  );

  const runSummaries = useMemo(
    () => (isDatabaseMode ? summarizeAgentTaskRuns(liveTasks) : []),
    [isDatabaseMode, liveTasks],
  );
  const attributedRuns = runSummaries.filter((run) => run.runId !== null);
  const unattributedRun = runSummaries.find((run) => run.runId === null) ?? null;

  const failedTasks = useMemo(
    () => liveTasks.filter((t) => t.status === 'failed' || t.status === 'rejected'),
    [liveTasks],
  );

  if (!isOpen) return null;

  if (source === 'loading') {
    const loadingContent = (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-60 w-full items-center justify-center gap-2 p-6 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin text-brand" />
        <span>Loading agent_tasks for this workspace…</span>
      </div>
    );

    if (isModal) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-md animate-fade-in">
          <Card className="w-full max-w-5xl">{loadingContent}</Card>
        </div>
      );
    }

    return <div className="h-full w-full bg-background">{loadingContent}</div>;
  }

  const rows = isDatabaseMode
    ? liveRows.map((s) => ({
        key: s.key,
        runId: s.runId,
        runLabel: s.runLabel,
        taskKind: s.taskKind,
        strategyId: s.strategyId,
        preferred: s.preferred,
        attempts: s.attempts,
        successes: s.successes,
        failures: s.failures,
        successRate: s.successRate,
        avgLatencyMs: s.avgLatencyMs,
        avgCostUsd: s.avgCostUsd,
        score: s.score,
      }))
    : DEMO_STRATEGIES.map((s) => {
        const failures = Math.max(0, s.attempts - s.successes);
        const successRate = s.attempts > 0 ? (s.successes / s.attempts) * 100 : 0;
        const avgCostUsd = s.attempts > 0 ? s.totalCostUsd / s.attempts : null;
        return {
          key: s.id,
          runId: null as string | null,
          runLabel: null as string | null,
          taskKind: s.taskKind,
          strategyId: s.name,
          preferred: Boolean(s.preferred),
          attempts: s.attempts,
          successes: s.successes,
          failures,
          successRate,
          avgLatencyMs: s.avgLatencyMs,
          avgCostUsd,
          score: s.score,
        };
      });

  const totalAttempts = isDatabaseMode
    ? liveTasks.length
    : DEMO_STRATEGIES.reduce((sum, s) => sum + s.attempts, 0);
  const totalFailures = isDatabaseMode
    ? failedTasks.length
    : DEMO_STRATEGIES.reduce((sum, s) => sum + Math.max(0, s.attempts - s.successes), 0);

  const costValues = isDatabaseMode
    ? liveTasks.map((t) => t.costUsd).filter((c): c is number => c !== null && Number.isFinite(c))
    : DEMO_STRATEGIES.map((s) => s.totalCostUsd);
  const totalCost = costValues.length > 0 ? costValues.reduce((sum, c) => sum + c, 0) : null;

  const latencyValues = isDatabaseMode
    ? liveTasks.map((t) => t.latencyMs).filter((l): l is number => l !== null && Number.isFinite(l))
    : DEMO_STRATEGIES.map((s) => s.avgLatencyMs);
  const avgLatencySec =
    latencyValues.length > 0
      ? Number((latencyValues.reduce((sum, l) => sum + l, 0) / latencyValues.length / 1000).toFixed(2))
      : null;

  const content = (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 p-6 text-foreground">
      {/* Title Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">
              {isDatabaseMode
                ? 'Extraction Strategy Runs'
                : 'Extraction Strategy Preview'}
            </h1>
            <Badge variant={source === 'error' ? 'destructive' : isDatabaseMode ? 'success' : 'brand'}>
              {source === 'error' ? 'Unavailable' : isDatabaseMode ? 'Live agent_tasks' : 'Demo Fixture'}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {isDatabaseMode
              ? 'Task aggregation across extraction batches and experiment runs.'
              : 'Illustrative strategy breakdown from seeded fixture data.'}
          </p>
        </div>

        {isModal && onClose && (
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close modal">
            <X className="size-4" />
          </Button>
        )}
      </div>

      {/* KPI Cards */}
      <NumberFlowGroup>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-mono uppercase tracking-wider">
                {isDatabaseMode ? 'Tasks Recorded' : 'Fixture Tasks'}
              </CardDescription>
              <CardTitle className="text-3xl font-bold font-mono tabular-nums">
                <span className="inline-flex items-baseline gap-2">
                  <NumberFlow value={totalAttempts} respectMotionPreference willChange />
                  {totalFailures > 0 && (
                    <span className="text-sm font-normal text-destructive">
                      ({totalFailures} failed)
                    </span>
                  )}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs font-mono text-muted-foreground">
                {source === 'error'
                  ? 'Database query failed'
                  : isDatabaseMode
                    ? `Grouped from agent_tasks · ${attributedRuns.length} attributed run${attributedRuns.length === 1 ? '' : 's'}`
                    : 'Demo fixture preview (fixtures/workspace.json)'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-mono uppercase tracking-wider">
                {isDatabaseMode ? 'Recorded Cost' : 'Total Cost'}
              </CardDescription>
              <CardTitle className="text-3xl font-bold font-mono tabular-nums">
                <span className="text-brand">
                  {totalCost !== null ? `$${totalCost.toFixed(3)}` : '—'}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs font-mono text-muted-foreground">
                {source === 'error' && 'Cost data unavailable'}
                {source === 'api' &&
                  `Estimated cost for ${costValues.length} of ${totalAttempts} tasks`}
                {source === 'fixture' && 'Model + Embeddings · seeded recording'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-mono uppercase tracking-wider">
                Average Latency
              </CardDescription>
              <CardTitle className="text-3xl font-bold font-mono tabular-nums">
                {avgLatencySec !== null ? (
                  <NumberFlow
                    value={avgLatencySec}
                    suffix=" s"
                    format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                    respectMotionPreference
                    willChange
                  />
                ) : (
                  '—'
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs font-mono text-muted-foreground">
                {isDatabaseMode ? 'Mean task duration' : 'Demo fixture baseline'}
              </p>
            </CardContent>
          </Card>
        </div>
      </NumberFlowGroup>

      {/* Per-run KPI comparison */}
      {isDatabaseMode && runSummaries.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Extraction Batches & Experiment Runs
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {attributedRuns.map((run) => (
              <RunKpiCard key={run.runId} run={run} />
            ))}
            {unattributedRun && <RunKpiCard run={unattributedRun} />}
          </div>
        </div>
      )}

      {/* Leaderboard Table */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border bg-secondary/40 text-xs font-mono uppercase tracking-wider text-muted-foreground">
                {isDatabaseMode && <th className="text-left p-3.5 font-medium">Batch or Run</th>}
                <th className="text-left p-3.5 font-medium">Task Kind</th>
                <th className="text-left p-3.5 font-medium">Strategy</th>
                <th className="text-right p-3.5 font-medium">Tries</th>
                <th className="text-right p-3.5 font-medium">Successes</th>
                <th className="text-right p-3.5 font-medium">Failures</th>
                <th className="text-right p-3.5 font-medium">Success Rate</th>
                <th className="text-right p-3.5 font-medium">Avg Latency</th>
                <th className="text-right p-3.5 font-medium">Avg Cost</th>
                <th className="text-left p-3.5 font-medium">Smoothed Score</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={isDatabaseMode ? 10 : 9}
                    className="p-8 text-center text-sm text-muted-foreground"
                  >
                    {source === 'error'
                      ? 'Failed to load agent_tasks from database.'
                      : 'No agent_tasks recorded for this workspace yet.'}
                  </td>
                </tr>
              ) : (
                rows.map((strat) => {
                  const percent = Math.round(strat.score * 100);
                  const runName = strat.runLabel ?? strat.runId ?? UNATTRIBUTED_RUN_LABEL;

                  return (
                    <tr
                      key={strat.key}
                      className="border-t border-border hover:bg-surface-hover transition-colors"
                    >
                      {isDatabaseMode && (
                        <td className="p-3.5 max-w-56">
                          <div
                            className={cn(
                              'truncate font-mono text-xs',
                              strat.runId === null ? 'text-muted-foreground' : 'text-foreground',
                            )}
                            title={runName}
                          >
                            {runName}
                          </div>
                          {strat.runId !== null && strat.runLabel && (
                            <div
                              className="truncate font-mono text-xs text-dim"
                              title={strat.runId}
                            >
                              {strat.runId}
                            </div>
                          )}
                        </td>
                      )}
                      <td className="p-3.5 font-medium text-foreground">{strat.taskKind}</td>
                      <td className="p-3.5 text-foreground">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs">{strat.strategyId}</span>
                          {strat.preferred && <Badge variant="brand">Preferred</Badge>}
                        </div>
                      </td>
                      <td className="p-3.5 text-right font-mono text-muted-foreground tabular-nums">
                        {strat.attempts}
                      </td>
                      <td className="p-3.5 text-right font-mono font-semibold text-foreground tabular-nums">
                        {strat.successes}
                      </td>
                      <td
                        className={cn(
                          'p-3.5 text-right font-mono tabular-nums',
                          strat.failures > 0
                            ? 'text-destructive font-semibold'
                            : 'text-muted-foreground',
                        )}
                      >
                        {strat.failures}
                      </td>
                      <td className="p-3.5 text-right font-mono text-foreground tabular-nums">
                        {strat.successRate.toFixed(0)}%
                      </td>
                      <td className="p-3.5 text-right font-mono text-muted-foreground tabular-nums">
                        {formatLatency(strat.avgLatencyMs)}
                      </td>
                      <td className="p-3.5 text-right font-mono text-muted-foreground tabular-nums">
                        {formatCost(strat.avgCostUsd)}
                      </td>
                      <td className="p-3.5 min-w-40">
                        <div className="flex items-center gap-2.5">
                          <svg
                            className="h-2 flex-1 rounded-full bg-border overflow-hidden"
                            viewBox="0 0 100 8"
                            preserveAspectRatio="none"
                            aria-hidden="true"
                          >
                            <rect
                              x="0"
                              y="0"
                              width={percent}
                              height="8"
                              rx="4"
                              fill={strat.preferred ? 'var(--brand)' : 'var(--border-secondary)'}
                            />
                          </svg>
                          <span className="w-10 text-right font-mono text-xs text-foreground tabular-nums">
                            {strat.score.toFixed(2)}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Explicit Failed Task Rows */}
      {isDatabaseMode && failedTasks.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">
              <span className="inline-flex items-center gap-2 text-destructive">
                <AlertTriangle className="size-4" />
                <span>Recorded Task Failures ({failedTasks.length})</span>
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 font-mono text-xs">
              {failedTasks.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-secondary/40 px-3 py-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="destructive">{t.status.toUpperCase()}</Badge>
                  <span className="font-semibold text-foreground">{t.taskKind}</span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-brand">{t.strategyId}</span>
                  <span className="text-muted-foreground">
                    ({t.runLabel ?? t.runId ?? UNATTRIBUTED_RUN_LABEL})
                  </span>
                </div>
                <div className="text-muted-foreground truncate max-w-lg">
                  {t.error || 'Execution error'}
                </div>
              </div>
            ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Footer Note */}
      <div className="text-xs font-mono text-muted-foreground">
        {isDatabaseMode
          ? 'Strategy Evaluation: Rows are grouped by (run, task_kind, strategy_id) from persisted agent_tasks; the score is Laplace-smoothed (successes + 1) / (attempts + 2). Rows without a run id are legacy, unattributed tasks.'
          : 'Strategy Evaluation (Demo Fixture): Displays illustrative fixture values from fixtures/workspace.json until a database workspace is active.'}
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-md animate-fade-in overflow-y-auto">
        <div className="max-h-screen w-full max-w-5xl overflow-y-auto rounded-xl border border-border bg-background shadow-2xl">
          {content}
        </div>
      </div>
    );
  }

  return <div className="h-full w-full overflow-y-auto bg-background">{content}</div>;
};
