import React, { useEffect, useMemo, useState } from 'react';
import NumberFlow, { NumberFlowGroup } from '@number-flow/react';
import { DEMO_STRATEGIES } from '../../data/demoWorkspace';
import {
  UNATTRIBUTED_RUN_LABEL,
  aggregateAgentTasksByRun,
  summarizeAgentTaskRuns,
  type AgentTaskRow,
  type AgentTaskRunSummary,
} from '../../utils/strategyClient';
import { X, AlertTriangle, Loader2, BarChart3 } from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { RegistrationCrosshair } from '../ui/registration-crosshair';
import { BarChart } from '../dither-kit/bar-chart';
import { Bar } from '../dither-kit/bar';
import { Grid } from '../dither-kit/grid';
import { XAxis } from '../dither-kit/x-axis';
import { YAxis } from '../dither-kit/y-axis';
import { Legend } from '../dither-kit/legend';
import { Sparkline } from '../dither-kit/sparkline';
import { Tooltip as ChartTooltip } from '../dither-kit/tooltip';
import { cn } from '../../lib/utils';

function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  return mounted;
}

function runDisplayName(run: Pick<AgentTaskRunSummary, 'runId' | 'label'>): string {
  return run.runId === null ? UNATTRIBUTED_RUN_LABEL : run.label;
}

function formatLatency(latencyMs: number | null): string {
  return latencyMs !== null ? `${(latencyMs / 1000).toFixed(2)}s` : '—';
}

function formatCost(costUsd: number | null): string {
  return costUsd !== null ? `$${costUsd.toFixed(4)}` : '—';
}

const STRATEGY_CHART_CONFIG = {
  successes: { label: 'Successes', color: 'green' as const },
  failures: { label: 'Failures', color: 'red' as const },
};

const RunKpiCell: React.FC<{ run: AgentTaskRunSummary }> = ({ run }) => {
  const attributed = run.runId !== null;
  return (
    <div className="p-4 space-y-3 bg-card">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-mono font-semibold text-foreground truncate">
            <span title={runDisplayName(run)}>{runDisplayName(run)}</span>
          </div>
          <div className="text-xs font-mono text-muted-foreground truncate">
            {attributed ? run.runId : 'Tasks without a recorded run'}
          </div>
        </div>
        <Badge variant={run.failures > 0 ? 'destructive' : 'outline'}>
          {run.failures} failed
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono text-xs border-t border-border pt-2.5">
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
    </div>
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
  const mounted = useMounted();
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
          <div className="w-full max-w-5xl rounded-specimen border border-border bg-card">
            {loadingContent}
          </div>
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

  const attemptSeries = rows.map((r) => r.attempts);
  const chartData = rows.map((r) => ({
    strategy: `${r.taskKind.replace('_', ' ')} · ${r.strategyId}`,
    successes: r.successes,
    failures: r.failures,
  }));

  const content = (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 p-6 text-foreground">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
              {isDatabaseMode ? 'Extraction Strategy Runs' : 'Extraction Strategy Preview'}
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

      {/* Architectural Hairline KPI & Chart Grid */}
      <div className="relative border border-border bg-card rounded-specimen">
        <RegistrationCrosshair className="absolute -top-1 -left-1 z-10" />
        <RegistrationCrosshair className="absolute -top-1 -right-1 z-10" />
        <RegistrationCrosshair className="absolute -bottom-1 -left-1 z-10" />
        <RegistrationCrosshair className="absolute -bottom-1 -right-1 z-10" />

        {/* KPI Strip */}
        <NumberFlowGroup>
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border border-b border-border">
            <div className="p-5 sm:p-6">
              <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                {isDatabaseMode ? 'Tasks Recorded' : 'Fixture Tasks'}
              </div>
              <div className="mt-2 font-mono text-3xl font-bold tabular-nums inline-flex items-baseline gap-2">
                <NumberFlow value={totalAttempts} respectMotionPreference willChange />
                {totalFailures > 0 && (
                  <span className="text-sm font-normal text-destructive">
                    ({totalFailures} failed)
                  </span>
                )}
              </div>
              {attemptSeries.length >= 2 ? (
                <div className="mt-3 space-y-1">
                  <div className="h-8 w-full border-b border-border/70">
                    {mounted && (
                      <Sparkline data={attemptSeries} color="orange" variant="gradient" className="h-8 w-full" />
                    )}
                  </div>
                  <div className="font-mono text-xs text-muted-foreground">
                    {isDatabaseMode
                      ? `${attributedRuns.length} attributed run${attributedRuns.length === 1 ? '' : 's'}`
                      : 'Fixture counts · attempts per strategy'}
                  </div>
                </div>
              ) : (
                <div className="mt-3 pt-2 border-t border-border/70 font-mono text-xs text-muted-foreground">
                  {source === 'error'
                    ? 'Database query failed'
                    : isDatabaseMode
                      ? `Grouped from agent_tasks · ${attributedRuns.length} attributed run${attributedRuns.length === 1 ? '' : 's'}`
                      : 'Demo fixture preview (fixtures/workspace.json)'}
                </div>
              )}
            </div>

            <div className="p-5 sm:p-6">
              <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                {isDatabaseMode ? 'Recorded Cost' : 'Total Cost'}
              </div>
              <div className="mt-2 font-mono text-3xl font-bold text-brand tabular-nums">
                {totalCost !== null ? `$${totalCost.toFixed(3)}` : '—'}
              </div>
              {costValues.length >= 2 ? (
                <div className="mt-3 space-y-1">
                  <div className="h-8 w-full border-b border-border/70">
                    {mounted && (
                      <Sparkline data={costValues} color="green" variant="gradient" className="h-8 w-full" />
                    )}
                  </div>
                  <div className="font-mono text-xs text-muted-foreground">
                    {isDatabaseMode
                      ? `Cost for ${costValues.length} of ${totalAttempts} tasks`
                      : 'Fixture counts · cost per strategy'}
                  </div>
                </div>
              ) : (
                <div className="mt-3 pt-2 border-t border-border/70 font-mono text-xs text-muted-foreground">
                  {source === 'error'
                    ? 'Cost data unavailable'
                    : isDatabaseMode
                      ? `Cost for ${costValues.length} of ${totalAttempts} tasks`
                      : 'Model + Embeddings · seeded recording'}
                </div>
              )}
            </div>

            <div className="p-5 sm:p-6">
              <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                Average Latency
              </div>
              <div className="mt-2 font-mono text-3xl font-bold tabular-nums">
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
              </div>
              {latencyValues.length >= 2 ? (
                <div className="mt-3 space-y-1">
                  <div className="h-8 w-full border-b border-border/70">
                    {mounted && (
                      <Sparkline data={latencyValues} color="blue" variant="gradient" className="h-8 w-full" />
                    )}
                  </div>
                  <div className="font-mono text-xs text-muted-foreground">
                    {isDatabaseMode ? 'Mean task duration' : 'Fixture counts · latency ms'}
                  </div>
                </div>
              ) : (
                <div className="mt-3 pt-2 border-t border-border/70 font-mono text-xs text-muted-foreground">
                  {isDatabaseMode ? 'Mean task duration' : 'Demo fixture baseline'}
                </div>
              )}
            </div>
          </div>
        </NumberFlowGroup>

        {/* Flush DitherKit BarChart when rows exist, or honest empty state */}
        <div className="p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-base font-semibold text-foreground">
              <BarChart3 className="size-4 text-brand" />
              <span>Outcome Distribution by Strategy</span>
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              {rows.length} group{rows.length === 1 ? '' : 's'}
            </span>
          </div>

          {rows.length === 0 ? (
            <div className="flex h-44 flex-col items-center justify-center rounded-specimen border border-dashed border-border bg-secondary/25 p-6 text-center space-y-1">
              <div className="text-sm font-semibold text-foreground">
                {source === 'error' ? 'agent_tasks unavailable' : 'No tasks recorded yet'}
              </div>
              <p className="text-xs text-muted-foreground">
                {source === 'error'
                  ? 'Failed to load agent_tasks from database.'
                  : 'Run an ingestion or experiment pipeline to record task outcomes.'}
              </p>
            </div>
          ) : (
            <div className="relative h-52 w-full">
              {mounted && (
                <BarChart
                  data={chartData}
                  config={STRATEGY_CHART_CONFIG}
                  stackType="stacked"
                  margins={{ top: 24, right: 12, bottom: 26, left: 32 }}
                  className="h-52 w-full"
                >
                  <Grid horizontal />
                  <XAxis dataKey="strategy" maxTicks={5} />
                  <YAxis tickCount={4} />
                  <Bar dataKey="successes" variant="gradient" isClickable />
                  <Bar dataKey="failures" variant="hatched" isClickable />
                  <Legend isClickable />
                  <ChartTooltip labelKey="strategy" />
                </BarChart>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Per-run KPI comparison */}
      {isDatabaseMode && runSummaries.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Extraction Batches &amp; Experiment Runs
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 border border-border bg-card rounded-specimen divide-y sm:divide-y-0 sm:divide-x divide-border overflow-hidden">
            {attributedRuns.map((run) => (
              <RunKpiCell key={run.runId} run={run} />
            ))}
            {unattributedRun && <RunKpiCell run={unattributedRun} />}
          </div>
        </div>
      )}

      {/* Leaderboard Table */}
      <div className="border border-border bg-card rounded-specimen overflow-x-auto">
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
                          <div className="truncate font-mono text-xs text-dim" title={strat.runId}>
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
                          className="h-2 flex-1 bg-border overflow-hidden"
                          viewBox="0 0 100 8"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                        >
                          <rect
                            x="0"
                            y="0"
                            width={percent}
                            height="8"
                            rx="0"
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
      </div>

      {/* Explicit Failed Task Rows */}
      {isDatabaseMode && failedTasks.length > 0 && (
        <div className="border border-border bg-card rounded-specimen overflow-hidden">
          <div className="border-b border-border bg-secondary/30 px-4 py-3 flex items-center gap-2 text-sm font-semibold text-destructive">
            <AlertTriangle className="size-4" />
            <span>Recorded Task Failures ({failedTasks.length})</span>
          </div>
          <div className="divide-y divide-border font-mono text-xs">
            {failedTasks.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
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
        </div>
      )}

      {/* Footer Note */}
      <div className="text-xs font-mono text-muted-foreground">
        {isDatabaseMode
          ? 'Grouped by (run, task_kind, strategy_id) from agent_tasks; score = (successes + 1) / (attempts + 2).'
          : 'Demo fixture values from fixtures/workspace.json until a database workspace is active.'}
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-md animate-fade-in overflow-y-auto">
        <div className="max-h-screen w-full max-w-5xl overflow-y-auto rounded-specimen border border-border bg-background shadow-2xl">
          {content}
        </div>
      </div>
    );
  }

  return <div className="h-full w-full overflow-y-auto bg-background">{content}</div>;
};
