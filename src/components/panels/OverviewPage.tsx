import React, { useEffect, useMemo, useState } from 'react';
import NumberFlow, { NumberFlowGroup } from '@number-flow/react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FileText,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  DEMO_EDGES,
  DEMO_NODES,
  DEMO_SOURCES,
  DEMO_STRATEGIES,
} from '../../data/demoWorkspace';
import {
  buildWorkspaceActivity,
  flattenRunArtifacts,
  resolveResearchQuestion,
  summarizeOverviewCounts,
  type OverviewClaimRow,
  type OverviewExperimentRow,
  type OverviewSourceRow,
} from '../../utils/overviewClient';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { RegistrationCrosshair } from '../ui/registration-crosshair';
import { BarChart } from '../dither-kit/bar-chart';
import { Bar } from '../dither-kit/bar';
import { Grid } from '../dither-kit/grid';
import { XAxis } from '../dither-kit/x-axis';
import { YAxis } from '../dither-kit/y-axis';
import { Legend } from '../dither-kit/legend';
import { BlockLegend } from '../dither-kit/block-legend';
import { Sparkline } from '../dither-kit/sparkline';
import { Tooltip as ChartTooltip } from '../dither-kit/tooltip';
import { cn } from '../../lib/utils';

interface OverviewPageProps {
  onOpenGraph: () => void;
  /** Active workspace id: a database UUID, or the fixture id when `isLive` is false. */
  workspaceId: string;
  /** True only when an authenticated database workspace is active. */
  isLive: boolean;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  return mounted;
}

const ACTIVITY_DOT: Record<'emerald' | 'orange', string> = {
  emerald: 'bg-status-ok',
  orange: 'bg-brand',
};

const FIXTURE_CHART_CONFIG = {
  count: { label: 'Fixture Counts', color: 'orange' as const },
};

const LIVE_VERDICT_CONFIG = {
  matched: { label: 'Matched', color: 'green' as const },
  mismatched: { label: 'Mismatch / Fail', color: 'red' as const },
  pending: { label: 'Pending', color: 'orange' as const },
};

const KpiSparkSlot: React.FC<{
  mounted: boolean;
  data: number[];
  color: 'orange' | 'green' | 'blue';
  caption: string;
  emptyLabel: string;
}> = ({ mounted, data, color, caption, emptyLabel }) => {
  if (data.length < 2) {
    return (
      <div className="mt-3 pt-2 border-t border-border/70 flex items-center justify-between font-mono text-xs text-dim">
        <span>{emptyLabel}</span>
        <span>—</span>
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-1.5">
      <div className="h-9 w-full border-b border-border/70">
        {mounted && <Sparkline data={data} color={color} variant="gradient" className="h-9 w-full" />}
      </div>
      <div className="font-mono text-xs text-muted-foreground">{caption}</div>
    </div>
  );
};

export const OverviewPage: React.FC<OverviewPageProps> = ({
  onOpenGraph,
  workspaceId,
  isLive,
}) => {
  if (!isLive) return <DemoOverviewPage onOpenGraph={onOpenGraph} />;
  return <LiveOverviewPage workspaceId={workspaceId} onOpenGraph={onOpenGraph} />;
};

/** The intentional offline demo. Never presented as measured run output. */
const DemoOverviewPage: React.FC<{ onOpenGraph: () => void }> = ({ onOpenGraph }) => {
  const mounted = useMounted();
  const sourceCount = DEMO_SOURCES.length;
  const claimCount = DEMO_NODES.filter((n) => n.type === 'claim').length;
  const runCount = DEMO_NODES.filter((n) => n.type === 'run').length;
  const resultCount = DEMO_NODES.filter((n) => n.type === 'result').length;

  const sourcePageSeries = useMemo(
    () => DEMO_SOURCES.map((source) => source.pages ?? 1),
    [],
  );
  const claimConfSeries = useMemo(
    () =>
      DEMO_EDGES.filter((edge) => typeof edge.confidence === 'number').map((edge) =>
        Math.round((edge.confidence ?? 0) * 100),
      ),
    [],
  );
  const strategyAttemptSeries = useMemo(
    () => DEMO_STRATEGIES.map((strategy) => strategy.attempts),
    [],
  );

  const fixtureChartData = useMemo(
    () => [
      { stage: 'Sources', count: sourceCount },
      { stage: 'Claims', count: claimCount },
      { stage: 'Runs', count: runCount },
      { stage: 'Results', count: resultCount },
    ],
    [sourceCount, claimCount, runCount, resultCount],
  );

  const totalFixtureNodes = sourceCount + claimCount + runCount + resultCount;

  return (
    <div className="mx-auto max-w-7xl p-6 space-y-6 animate-fade-in">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
              Workspace Overview
            </h1>
            <Badge variant="warning">Demo Fixture · Not Measured</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Seeded graph counts and claim lineage from{' '}
            <code className="font-mono text-xs text-foreground">fixtures/workspace.json</code>.
          </p>
        </div>

        <Button size="sm" onClick={onOpenGraph}>
          <span>Open Research Graph</span>
          <ArrowRight className="size-4" />
        </Button>
      </div>

      {/* Primary Architectural Instrument Grid */}
      <div className="relative border border-border bg-card rounded-specimen">
        <RegistrationCrosshair className="absolute -top-1 -left-1 z-10" />
        <RegistrationCrosshair className="absolute -top-1 -right-1 z-10" />
        <RegistrationCrosshair className="absolute -bottom-1 -left-1 z-10" />
        <RegistrationCrosshair className="absolute -bottom-1 -right-1 z-10" />

        {/* Row 1: KPI Strip */}
        <NumberFlowGroup>
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border border-b border-border">
            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  Research Sources
                </span>
                <span className="font-mono text-xs text-dim">Fixture counts</span>
              </div>
              <div className="mt-2 font-mono text-3xl font-bold tracking-tight text-foreground tabular-nums">
                <NumberFlow
                  value={sourceCount}
                  format={{ minimumIntegerDigits: 2 }}
                  respectMotionPreference
                  willChange
                />
              </div>
              <KpiSparkSlot
                mounted={mounted}
                data={sourcePageSeries}
                color="blue"
                caption="Fixture counts · pages per paper"
                emptyLabel="Fixture counts"
              />
            </div>

            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  Evidence-Backed Claims
                </span>
                <span className="font-mono text-xs text-dim">Fixture counts</span>
              </div>
              <div className="mt-2 font-mono text-3xl font-bold tracking-tight text-brand tabular-nums">
                <NumberFlow
                  value={claimCount}
                  format={{ minimumIntegerDigits: 2 }}
                  respectMotionPreference
                  willChange
                />
              </div>
              <KpiSparkSlot
                mounted={mounted}
                data={claimConfSeries}
                color="orange"
                caption="Fixture counts · edge confidence %"
                emptyLabel="Fixture counts"
              />
            </div>

            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  Experiment Runs
                </span>
                <span className="font-mono text-xs text-dim">Fixture counts</span>
              </div>
              <div className="mt-2 font-mono text-3xl font-bold tracking-tight text-foreground tabular-nums">
                <NumberFlow
                  value={runCount}
                  format={{ minimumIntegerDigits: 2 }}
                  respectMotionPreference
                  willChange
                />
              </div>
              <KpiSparkSlot
                mounted={mounted}
                data={strategyAttemptSeries}
                color="green"
                caption="Fixture counts · recorded attempts"
                emptyLabel="Fixture counts"
              />
            </div>
          </div>
        </NumberFlowGroup>

        {/* Row 2: Flush DitherKit Composition Chart + Primary Research Question */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border">
          <div className="lg:col-span-7 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-sans text-base font-semibold text-foreground">
                  <BarChart3 className="size-4 text-brand" />
                  <span>Fixture Composition</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Entity breakdown from Strobl et al. (2007) offline fixture.
                </p>
              </div>
              <Badge variant="outline">Seeded Counts</Badge>
            </div>

            <div className="relative h-56 w-full pt-1">
              {mounted && (
                <BarChart
                  data={fixtureChartData}
                  config={FIXTURE_CHART_CONFIG}
                  margins={{ top: 24, right: 12, bottom: 26, left: 32 }}
                  className="h-56 w-full"
                >
                  <Grid horizontal />
                  <XAxis dataKey="stage" />
                  <YAxis tickCount={4} />
                  <Bar dataKey="count" variant="gradient" isClickable />
                  <Legend isClickable />
                  <ChartTooltip labelKey="stage" />
                </BarChart>
              )}
            </div>

            <div className="border-t border-border pt-3">
              <BlockLegend
                config={FIXTURE_CHART_CONFIG}
                values={{ count: totalFixtureNodes }}
                valueFormatter={(v) => `${v} nodes`}
              />
            </div>
          </div>

          <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                Primary Research Question
              </div>
              <h2 className="font-serif text-xl font-semibold leading-snug text-foreground">
                Does impurity-based feature importance overvalue high-cardinality noise features?
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Compares Gini impurity against permutation importance on an augmented benchmark from
                Strobl et al. (2007).
              </p>

              <div className="border-t border-border divide-y divide-border text-sm">
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Evidence edge linked</span>
                  <Badge variant="secondary">Seeded</Badge>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Experiment specification</span>
                  <Badge variant="outline">Spec</Badge>
                </div>
              </div>
            </div>

            <Button className="w-full" onClick={onOpenGraph}>
              <span>Inspect Evidence Graph</span>
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Seeded Artifacts Ledger */}
      <div className="border border-border bg-card rounded-specimen overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/30 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-foreground">Seeded Workspace Artifacts</h2>
            <p className="text-sm text-muted-foreground">
              Illustrative entries from the offline preview fixture.
            </p>
          </div>
          <Badge variant="outline">3 entries</Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border font-mono text-xs text-muted-foreground uppercase tracking-wider bg-secondary/20">
                <th className="px-6 py-3 font-medium">Artifact</th>
                <th className="px-6 py-3 font-medium">Type</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium text-right">Origin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              <tr className="hover:bg-surface-hover transition-colors">
                <td className="px-6 py-3.5 font-medium text-foreground">
                  <div className="flex items-center gap-2.5">
                    <FileText className="size-4 text-muted-foreground shrink-0" />
                    <span>Strobl et al. 2007</span>
                  </div>
                </td>
                <td className="px-6 py-3.5 text-muted-foreground">Source Paper</td>
                <td className="px-6 py-3.5">
                  <Badge variant="secondary">Seeded</Badge>
                </td>
                <td className="px-6 py-3.5 text-right font-mono text-xs text-muted-foreground">
                  Fixture
                </td>
              </tr>
              <tr className="hover:bg-surface-hover transition-colors">
                <td className="px-6 py-3.5 font-medium text-foreground">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="size-4 text-brand shrink-0" />
                    <span>Gini importance bias</span>
                  </div>
                </td>
                <td className="px-6 py-3.5 text-muted-foreground">Claim</td>
                <td className="px-6 py-3.5">
                  <Badge variant="secondary">Seeded</Badge>
                </td>
                <td className="px-6 py-3.5 text-right font-mono text-xs text-muted-foreground">
                  Fixture
                </td>
              </tr>
              <tr className="hover:bg-surface-hover transition-colors">
                <td className="px-6 py-3.5 font-medium text-foreground">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="size-4 text-status-ok shrink-0" />
                    <span>Run B — permutation</span>
                  </div>
                </td>
                <td className="px-6 py-3.5 text-muted-foreground">Experiment Run</td>
                <td className="px-6 py-3.5">
                  <Badge variant="outline">Spec</Badge>
                </td>
                <td className="px-6 py-3.5 text-right font-mono text-xs text-muted-foreground">
                  Template
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

interface LiveOverviewState {
  workspaceId: string;
  status: 'loading' | 'ready' | 'error';
  sources: OverviewSourceRow[];
  experiments: OverviewExperimentRow[];
  claims: OverviewClaimRow[];
  error: string | null;
}

async function fetchJson(url: string, signal: AbortSignal): Promise<unknown> {
  const res = await fetch(url, {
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
  return data;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function normalizeSources(data: unknown): OverviewSourceRow[] {
  const rows = asRecord(data)?.sources;
  if (!Array.isArray(rows)) return [];
  return rows.map((value) => {
    const row = asRecord(value) ?? {};
    return {
      id: String(row.id ?? ''),
      title: String(row.title ?? 'Untitled source'),
      kind: String(row.kind ?? 'source'),
      createdAt: typeof row.createdAt === 'string' ? row.createdAt : '',
    };
  });
}

function normalizeClaims(data: unknown): OverviewClaimRow[] {
  const rows = asRecord(data)?.claims;
  if (!Array.isArray(rows)) return [];
  return rows.map((value) => {
    const row = asRecord(value) ?? {};
    return {
      id: String(row.id ?? ''),
      title: String(row.title ?? 'Untitled claim'),
      text: typeof row.text === 'string' ? row.text : null,
    };
  });
}

function normalizeExperiments(data: unknown): OverviewExperimentRow[] {
  const rows = asRecord(data)?.experiments;
  if (!Array.isArray(rows)) return [];
  return rows.map((value) => {
    const row = asRecord(value) ?? {};
    const runs = Array.isArray(row.runs) ? row.runs : [];
    return {
      id: String(row.id ?? ''),
      claimTitle: String(row.claimTitle ?? 'Unknown claim'),
      claimText: typeof row.claimText === 'string' ? row.claimText : null,
      approvalState: String(row.approvalState ?? 'pending'),
      createdAt: typeof row.createdAt === 'string' ? row.createdAt : '',
      approvedAt: typeof row.approvedAt === 'string' ? row.approvedAt : null,
      runs: runs.map((runValue) => {
        const run = asRecord(runValue) ?? {};
        const artifacts = Array.isArray(run.artifacts) ? run.artifacts : [];
        return {
          id: String(run.id ?? ''),
          attempt: Number(run.attempt) || 0,
          status: String(run.status ?? 'unknown'),
          verdict: typeof run.verdict === 'string' ? run.verdict : null,
          createdAt: typeof run.createdAt === 'string' ? run.createdAt : null,
          finishedAt: typeof run.finishedAt === 'string' ? run.finishedAt : null,
          artifacts: artifacts.map((artifactValue) => {
            const artifact = asRecord(artifactValue) ?? {};
            return {
              id: String(artifact.id ?? ''),
              kind: String(artifact.kind ?? 'file'),
              path: String(artifact.path ?? ''),
              bytes: Number(artifact.bytes) || 0,
            };
          }),
        };
      }),
    };
  });
}

function verdictBadgeVariant(
  verdict: string | null,
): 'success' | 'destructive' | 'warning' {
  if (verdict === 'match') return 'success';
  if (verdict === 'mismatch' || verdict === 'failed') return 'destructive';
  return 'warning';
}

const ARTIFACT_ROW_LIMIT = 8;

/**
 * Live mode: every number is read from `/api/sources` and `/api/experiments`.
 * There is deliberately no fixture fallback here — a database workspace that
 * has not loaded yet shows a loading state, not demo values.
 */
const LiveOverviewPage: React.FC<{ workspaceId: string; onOpenGraph: () => void }> = ({
  workspaceId,
  onOpenGraph,
}) => {
  const mounted = useMounted();
  const [state, setState] = useState<LiveOverviewState>(() => ({
    workspaceId,
    status: 'loading',
    sources: [],
    experiments: [],
    claims: [],
    error: null,
  }));
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setState({
      workspaceId,
      status: 'loading',
      sources: [],
      experiments: [],
      claims: [],
      error: null,
    });

    const encoded = encodeURIComponent(workspaceId);
    Promise.all([
      fetchJson(`/api/sources?workspaceId=${encoded}`, controller.signal),
      fetchJson(`/api/experiments?workspaceId=${encoded}`, controller.signal),
    ])
      .then(([sourcesData, experimentsData]) => {
        if (!active) return;
        setState({
          workspaceId,
          status: 'ready',
          sources: normalizeSources(sourcesData),
          experiments: normalizeExperiments(experimentsData),
          claims: normalizeClaims(experimentsData),
          error: null,
        });
      })
      .catch((err: unknown) => {
        if (!active || controller.signal.aborted) return;
        setState({
          workspaceId,
          status: 'error',
          sources: [],
          experiments: [],
          claims: [],
          error: err instanceof Error ? err.message : 'Failed to load workspace data',
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [workspaceId, revision]);

  const live = state.workspaceId === workspaceId ? state : null;
  const status = live?.status ?? 'loading';

  const sources = useMemo(() => live?.sources ?? [], [live]);
  const experiments = useMemo(() => live?.experiments ?? [], [live]);
  const claims = useMemo(() => live?.claims ?? [], [live]);

  const counts = useMemo(
    () => summarizeOverviewCounts(sources, experiments, claims),
    [sources, experiments, claims],
  );
  const activity = useMemo(
    () => buildWorkspaceActivity(sources, experiments),
    [sources, experiments],
  );
  const researchQuestion = useMemo(
    () => resolveResearchQuestion(experiments, claims),
    [experiments, claims],
  );
  const artifacts = useMemo(() => flattenRunArtifacts(experiments), [experiments]);

  const sourceSeries = useMemo(
    () => (sources.length >= 2 ? sources.map((_, idx) => idx + 1) : []),
    [sources],
  );

  const experimentSeries = useMemo(
    () => (experiments.length >= 2 ? experiments.map((_, idx) => idx + 1) : []),
    [experiments],
  );

  const runSeries = useMemo(() => {
    const runs = experiments.flatMap((exp) => exp.runs);
    return runs.length >= 2 ? runs.map((run) => Math.max(1, run.attempt)) : [];
  }, [experiments]);

  const { verdictDistribution, verdictTotals } = useMemo(() => {
    let matched = 0;
    let mismatched = 0;
    let pending = 0;
    for (const exp of experiments) {
      for (const run of exp.runs) {
        if (run.verdict === 'match') matched += 1;
        else if (run.verdict === 'mismatch' || run.verdict === 'failed' || run.status === 'failed') {
          mismatched += 1;
        } else {
          pending += 1;
        }
      }
    }
    return {
      verdictDistribution: [
        { stage: 'Matched', matched, mismatched: 0, pending: 0 },
        { stage: 'Mismatch / Fail', matched: 0, mismatched, pending: 0 },
        { stage: 'Pending', matched: 0, mismatched: 0, pending },
      ],
      verdictTotals: { matched, mismatched, pending },
    };
  }, [experiments]);

  if (status === 'loading') {
    return (
      <div className="mx-auto max-w-7xl p-6 space-y-6 animate-fade-in">
        <Badge variant="outline">Live Workspace · Database</Badge>
        <div className="border border-border bg-card rounded-specimen p-10">
          <div className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-brand" />
            <span>Loading sources, claims and experiments from the database…</span>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="mx-auto max-w-7xl p-6 space-y-6 animate-fade-in">
        <div className="flex items-start justify-between gap-3 rounded-specimen border border-destructive/40 bg-destructive/10 p-4 text-sm">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="size-4 mt-0.5 text-destructive shrink-0" />
            <div>
              <div className="font-semibold text-foreground">Workspace data unavailable</div>
              <div className="text-muted-foreground">
                {live?.error ?? 'Failed to load workspace data'}
              </div>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRevision((value) => value + 1)}
          >
            <RefreshCw className="size-3.5" />
            <span>Retry</span>
          </Button>
        </div>
        <div className="border border-border bg-card rounded-specimen p-8">
          <p className="text-center text-sm text-muted-foreground">
            No values shown; live workspace never substitutes fixture data.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl p-6 space-y-6 animate-fade-in">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
              Workspace Overview
            </h1>
            <Badge variant="success">Live Database</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Persisted counts and experiment outcomes from workspace database.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRevision((value) => value + 1)}
          >
            <RefreshCw className="size-3.5" />
            <span>Refresh</span>
          </Button>
          <Button size="sm" onClick={onOpenGraph}>
            <span>Open Research Graph</span>
            <ArrowRight className="size-4" />
          </Button>
        </div>
      </div>

      {/* Primary Architectural Instrument Grid */}
      <div className="relative border border-border bg-card rounded-specimen">
        <RegistrationCrosshair className="absolute -top-1 -left-1 z-10" />
        <RegistrationCrosshair className="absolute -top-1 -right-1 z-10" />
        <RegistrationCrosshair className="absolute -bottom-1 -left-1 z-10" />
        <RegistrationCrosshair className="absolute -bottom-1 -right-1 z-10" />

        {/* Row 1: 3 KPI Cells */}
        <NumberFlowGroup>
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border border-b border-border">
            <div className="p-5 sm:p-6">
              <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                Research Sources
              </div>
              <div className="mt-2 font-mono text-3xl font-bold tracking-tight text-foreground tabular-nums">
                <NumberFlow
                  value={counts.sources}
                  format={{ minimumIntegerDigits: 2 }}
                  respectMotionPreference
                  willChange
                />
              </div>
              <KpiSparkSlot
                mounted={mounted}
                data={sourceSeries}
                color="blue"
                caption="Cumulative persisted sources"
                emptyLabel={counts.sources === 0 ? 'No sources ingested' : '1 source persisted'}
              />
            </div>

            <div className="p-5 sm:p-6">
              <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                Evidence-Backed Claims
              </div>
              <div className="mt-2 font-mono text-3xl font-bold tracking-tight text-brand tabular-nums">
                <NumberFlow
                  value={counts.claims}
                  format={{ minimumIntegerDigits: 2 }}
                  respectMotionPreference
                  willChange
                />
              </div>
              <KpiSparkSlot
                mounted={mounted}
                data={experimentSeries}
                color="orange"
                caption="Plans anchored to claims"
                emptyLabel={counts.claims === 0 ? 'No claims extracted' : `${counts.claims} claim node`}
              />
            </div>

            <div className="p-5 sm:p-6">
              <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                Experiment Runs
              </div>
              <div className="mt-2 font-mono text-3xl font-bold tracking-tight text-foreground tabular-nums">
                <NumberFlow
                  value={counts.runs}
                  format={{ minimumIntegerDigits: 2 }}
                  respectMotionPreference
                  willChange
                />
              </div>
              <KpiSparkSlot
                mounted={mounted}
                data={runSeries}
                color="green"
                caption="Recorded sandbox attempts"
                emptyLabel={counts.runs === 0 ? 'No runs recorded yet' : '1 run recorded'}
              />
            </div>
          </div>
        </NumberFlowGroup>

        {/* Row 2: Run Outcomes + Activity + Research Question */}
        <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-border">
          {/* Cell 1: Run Verdicts DitherKit BarChart */}
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-base font-semibold text-foreground">
                <BarChart3 className="size-4 text-brand" />
                <span>Run Verdicts</span>
              </div>
              <Badge variant="outline">{counts.runs} runs</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Verification outcomes across persisted runs.
            </p>

            {counts.runs === 0 ? (
              <div className="flex h-52 flex-col items-center justify-center rounded-specimen border border-dashed border-border bg-secondary/25 p-4 text-center space-y-1.5">
                <div className="text-sm font-semibold text-foreground">No runs recorded yet</div>
                <p className="text-xs text-muted-foreground">
                  Approve a plan to execute sandbox verification.
                </p>
              </div>
            ) : (
              <>
                <div className="relative h-48 w-full">
                  {mounted && (
                    <BarChart
                      data={verdictDistribution}
                      config={LIVE_VERDICT_CONFIG}
                      stackType="stacked"
                      margins={{ top: 24, right: 8, bottom: 26, left: 28 }}
                      className="h-48 w-full"
                    >
                      <Grid horizontal />
                      <XAxis dataKey="stage" />
                      <YAxis tickCount={4} />
                      <Bar dataKey="matched" variant="gradient" isClickable />
                      <Bar dataKey="mismatched" variant="hatched" isClickable />
                      <Bar dataKey="pending" variant="dotted" isClickable />
                      <Legend isClickable />
                      <ChartTooltip labelKey="stage" />
                    </BarChart>
                  )}
                </div>
                <div className="border-t border-border pt-2.5">
                  <BlockLegend config={LIVE_VERDICT_CONFIG} values={verdictTotals} />
                </div>
              </>
            )}
          </div>

          {/* Cell 2: Workspace Activity Timeline */}
          <div className="p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-foreground">Workspace Activity</h2>
              <p className="text-sm text-muted-foreground">Recent ingestion, planning, and runs.</p>
            </div>

            {activity.length === 0 ? (
              <div className="rounded-specimen border border-dashed border-border bg-secondary/25 p-6 text-center space-y-1.5">
                <div className="text-sm font-semibold text-foreground">No activity yet</div>
                <p className="text-xs text-muted-foreground">
                  Ingest a source or create an experiment plan.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border border-t border-border">
                {activity.map((item) => (
                  <div key={item.key} className="flex items-start gap-3 py-3">
                    <span
                      className={cn(
                        'size-2 rounded-specimen mt-1.5 shrink-0',
                        ACTIVITY_DOT[item.tone],
                      )}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-foreground">{item.title}</div>
                      <div className="text-xs text-muted-foreground truncate">{item.detail}</div>
                      <div className="text-xs font-mono text-dim mt-0.5 tabular-nums">
                        {formatDate(item.at)}
                      </div>
                    </div>
                    <Badge variant="outline">{item.badge}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Cell 3: Research Question */}
          <div className="p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                Active Research Question
              </div>
              {researchQuestion ? (
                <>
                  <h2 className="font-serif text-lg font-semibold leading-snug text-foreground">
                    {researchQuestion.title}
                  </h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {researchQuestion.text ?? 'Claim text is unavailable for this node.'}
                  </p>
                  <div className="text-xs font-mono text-dim border-t border-border pt-2.5">
                    {researchQuestion.from === 'experiment'
                      ? 'Anchored from latest experiment plan'
                      : 'From extracted claim node'}
                  </div>
                </>
              ) : (
                <div className="rounded-specimen border border-dashed border-border bg-secondary/25 p-5 text-center space-y-1">
                  <div className="text-sm font-semibold text-foreground">No research question yet</div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Ingest a paper or repository to extract an evidence-backed claim.
                  </p>
                </div>
              )}
            </div>

            <Button className="w-full" onClick={onOpenGraph}>
              <span>Inspect in Graph</span>
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Recent Artifacts Table */}
      <div className="border border-border bg-card rounded-specimen overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/30 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-foreground">Recent Run Artifacts</h2>
            <p className="text-sm text-muted-foreground">
              Plots, metrics JSON, and reproducibility notebooks.
            </p>
          </div>
          <Badge variant="secondary">
            {artifacts.length} artifact{artifacts.length === 1 ? '' : 's'}
          </Badge>
        </div>

        {artifacts.length === 0 ? (
          <div className="p-8 text-center space-y-1">
            <div className="text-sm font-semibold text-foreground">No artifacts yet</div>
            <p className="text-xs text-muted-foreground">
              Artifacts appear once an approved experiment run completes.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/20 font-mono text-xs text-muted-foreground uppercase tracking-wider">
                  <th className="px-6 py-3 font-medium">Artifact</th>
                  <th className="px-6 py-3 font-medium">Type</th>
                  <th className="px-6 py-3 font-medium">Run Status</th>
                  <th className="px-6 py-3 font-medium">Verdict</th>
                  <th className="px-6 py-3 font-medium text-right">Size</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {artifacts.slice(0, ARTIFACT_ROW_LIMIT).map((artifact) => (
                  <tr key={artifact.id} className="hover:bg-surface-hover transition-colors">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2.5 font-medium text-foreground">
                        <FileText className="size-4 text-brand shrink-0" />
                        <span className="truncate max-w-xs" title={artifact.path}>
                          {artifact.path}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground pl-6.5 mt-0.5">
                        {artifact.claimTitle} · attempt {artifact.attempt}
                      </div>
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-muted-foreground uppercase">
                      {artifact.kind}
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge variant="secondary">{artifact.runStatus}</Badge>
                    </td>
                    <td className="px-6 py-3.5">
                      {artifact.runVerdict ? (
                        <Badge variant={verdictBadgeVariant(artifact.runVerdict)}>
                          {artifact.runVerdict}
                        </Badge>
                      ) : (
                        <span className="text-xs font-mono text-dim">pending</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono text-xs text-muted-foreground tabular-nums">
                      {formatBytes(artifact.bytes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {artifacts.length > ARTIFACT_ROW_LIMIT && (
              <div className="border-t border-border px-6 py-3 text-xs font-mono text-muted-foreground">
                Showing {ARTIFACT_ROW_LIMIT} of {artifacts.length} artifacts.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
