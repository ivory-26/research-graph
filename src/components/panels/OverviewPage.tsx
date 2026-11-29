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
import { DEMO_SOURCES, DEMO_NODES } from '../../data/demoWorkspace';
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
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../ui/card';
import { Separator } from '../ui/separator';
import { BarChart } from '../dither-kit/bar-chart';
import { Bar } from '../dither-kit/bar';
import { Grid } from '../dither-kit/grid';
import { XAxis } from '../dither-kit/x-axis';
import { YAxis } from '../dither-kit/y-axis';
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

const VERDICT_CONFIG = {
  count: { label: 'Count', color: 'orange' as const },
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

  const fixtureChartData = useMemo(
    () => [
      { stage: 'Sources', count: sourceCount },
      { stage: 'Claims', count: claimCount },
      { stage: 'Runs', count: runCount },
      { stage: 'Results', count: resultCount },
    ],
    [sourceCount, claimCount, runCount, resultCount],
  );

  return (
    <div className="mx-auto max-w-7xl p-6 space-y-6 animate-fade-in">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Workspace Overview
            </h1>
            <Badge variant="warning">Demo Fixture · Not Measured</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Previewing seeded graph counts and claim lineage from{' '}
            <code className="font-mono text-xs text-foreground">fixtures/workspace.json</code>.
          </p>
        </div>

        <Button size="sm" onClick={onOpenGraph}>
          <span>Open Research Graph</span>
          <ArrowRight className="size-4" />
        </Button>
      </div>

      {/* 3 KPI Cards */}
      <NumberFlowGroup>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-mono uppercase tracking-wider">
                Research Sources
              </CardDescription>
              <CardTitle className="text-3xl font-bold font-mono tabular-nums">
                <NumberFlow
                  value={sourceCount}
                  format={{ minimumIntegerDigits: 2 }}
                  respectMotionPreference
                  willChange
                />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Configured literature papers in fixture
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-mono uppercase tracking-wider">
                Evidence-Backed Claims
              </CardDescription>
              <CardTitle className="text-3xl font-bold font-mono tabular-nums">
                <span className="text-brand">
                  <NumberFlow
                    value={claimCount}
                    format={{ minimumIntegerDigits: 2 }}
                    respectMotionPreference
                    willChange
                  />
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Claims anchored to verbatim source quotes
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-mono uppercase tracking-wider">
                Experiment Runs
              </CardDescription>
              <CardTitle className="text-3xl font-bold font-mono tabular-nums">
                <NumberFlow
                  value={runCount}
                  format={{ minimumIntegerDigits: 2 }}
                  respectMotionPreference
                  willChange
                />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Adapted verification specifications
              </p>
            </CardContent>
          </Card>
        </div>
      </NumberFlowGroup>

      {/* Analytics + Research Question Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Fixture Breakdown Chart */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">
                <span className="inline-flex items-center gap-2">
                  <BarChart3 className="size-4 text-brand" />
                  <span>Fixture Composition</span>
                </span>
              </CardTitle>
              <Badge variant="outline">Seeded Counts</Badge>
            </div>
            <CardDescription className="text-sm">
              Node breakdown from the offline Strobl et al. (2007) demo fixture.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-52 w-full">
              {mounted && (
                <BarChart data={fixtureChartData} config={VERDICT_CONFIG} className="h-52 w-full">
                  <Grid horizontal />
                  <XAxis dataKey="stage" />
                  <YAxis tickCount={4} />
                  <Bar dataKey="count" variant="gradient" />
                  <ChartTooltip labelKey="stage" />
                </BarChart>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Research Question Card */}
        <Card className="flex flex-col justify-between">
          <CardHeader>
            <CardDescription className="text-xs font-mono uppercase tracking-wider">
              Primary Research Question
            </CardDescription>
            <CardTitle className="text-lg leading-snug">
              Does impurity-based feature importance overvalue high-cardinality noise features?
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground leading-relaxed">
              The fixture workspace investigates a core reproducibility claim from the random
              forest literature (Strobl et al. 2007) and compares Gini impurity importance against
              permutation importance on an augmented benchmark.
            </p>
            <Separator />
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Evidence edge linked</span>
                <Badge variant="secondary">Seeded</Badge>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Experiment plan configured</span>
                <Badge variant="outline">Spec</Badge>
              </div>
            </div>
          </CardContent>
          <CardFooter>
            <Button className="w-full" onClick={onOpenGraph}>
              <span>Inspect Evidence Graph</span>
              <ArrowRight className="size-4" />
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Recent Artifacts Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Seeded Workspace Artifacts</CardTitle>
          <CardDescription className="text-sm">
            Illustrative entries included in the offline preview fixture.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-mono text-muted-foreground uppercase tracking-wider">
                  <th className="pb-2.5 font-medium">Artifact</th>
                  <th className="pb-2.5 font-medium">Type</th>
                  <th className="pb-2.5 font-medium">Status</th>
                  <th className="pb-2.5 font-medium text-right">Origin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr className="hover:bg-surface-hover transition-colors">
                  <td className="py-3 font-medium text-foreground">
                    <div className="flex items-center gap-2.5">
                      <FileText className="size-4 text-muted-foreground shrink-0" />
                      <span>Strobl et al. 2007</span>
                    </div>
                  </td>
                  <td className="py-3 text-muted-foreground">Source Paper</td>
                  <td className="py-3">
                    <Badge variant="secondary">Seeded</Badge>
                  </td>
                  <td className="py-3 text-right font-mono text-xs text-muted-foreground">
                    Fixture
                  </td>
                </tr>
                <tr className="hover:bg-surface-hover transition-colors">
                  <td className="py-3 font-medium text-foreground">
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="size-4 text-brand shrink-0" />
                      <span>Gini importance bias</span>
                    </div>
                  </td>
                  <td className="py-3 text-muted-foreground">Claim</td>
                  <td className="py-3">
                    <Badge variant="secondary">Seeded</Badge>
                  </td>
                  <td className="py-3 text-right font-mono text-xs text-muted-foreground">
                    Fixture
                  </td>
                </tr>
                <tr className="hover:bg-surface-hover transition-colors">
                  <td className="py-3 font-medium text-foreground">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="size-4 text-status-ok shrink-0" />
                      <span>Run B — permutation</span>
                    </div>
                  </td>
                  <td className="py-3 text-muted-foreground">Experiment Run</td>
                  <td className="py-3">
                    <Badge variant="outline">Spec</Badge>
                  </td>
                  <td className="py-3 text-right font-mono text-xs text-muted-foreground">
                    Template
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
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

  // A state tagged with another workspace is stale; render loading, never it.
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

  const verdictDistribution = useMemo(() => {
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
    return [
      { stage: 'Matched', count: matched },
      { stage: 'Mismatch/Fail', count: mismatched },
      { stage: 'Pending', count: pending },
    ];
  }, [experiments]);

  if (status === 'loading') {
    return (
      <div className="mx-auto max-w-7xl p-6 space-y-6 animate-fade-in">
        <Badge variant="outline">Live Workspace · Database</Badge>
        <Card>
          <CardContent className="p-10">
            <div className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-brand" />
              <span>Loading sources, claims and experiments from the database…</span>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="mx-auto max-w-7xl p-6 space-y-6 animate-fade-in">
        <div className="flex items-start justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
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
        <Card>
          <CardContent className="p-8">
            <p className="text-center text-sm text-muted-foreground">
              No values are shown because this page never substitutes fixture data for a live
              workspace.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl p-6 space-y-6 animate-fade-in">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Workspace Overview
            </h1>
            <Badge variant="success">Live Database</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Verified counts and experiment outcomes persisted for this research workspace.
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

      {/* 3 KPI Cards */}
      <NumberFlowGroup>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-mono uppercase tracking-wider">
                Research Sources
              </CardDescription>
              <CardTitle className="text-3xl font-bold font-mono tabular-nums">
                <NumberFlow
                  value={counts.sources}
                  format={{ minimumIntegerDigits: 2 }}
                  respectMotionPreference
                  willChange
                />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Source rows persisted in this workspace
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-mono uppercase tracking-wider">
                Evidence-Backed Claims
              </CardDescription>
              <CardTitle className="text-3xl font-bold font-mono tabular-nums">
                <span className="text-brand">
                  <NumberFlow
                    value={counts.claims}
                    format={{ minimumIntegerDigits: 2 }}
                    respectMotionPreference
                    willChange
                  />
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Extracted claim nodes in this workspace
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-mono uppercase tracking-wider">
                Experiment Runs
              </CardDescription>
              <CardTitle className="text-3xl font-bold font-mono tabular-nums">
                <NumberFlow
                  value={counts.runs}
                  format={{ minimumIntegerDigits: 2 }}
                  respectMotionPreference
                  willChange
                />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Recorded run attempts · adapted mode
              </p>
            </CardContent>
          </Card>
        </div>
      </NumberFlowGroup>

      {/* Run Outcomes + Activity + Research Question */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Real Run Outcome Breakdown Chart */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">
                <span className="inline-flex items-center gap-2">
                  <BarChart3 className="size-4 text-brand" />
                  <span>Run Verdicts</span>
                </span>
              </CardTitle>
              <Badge variant="outline">{counts.runs} runs</Badge>
            </div>
            <CardDescription className="text-sm">
              Distribution of deterministic verification outcomes across persisted runs.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            {counts.runs === 0 ? (
              <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-secondary/30 p-4 text-center space-y-1.5">
                <div className="text-sm font-semibold text-foreground">No runs recorded yet</div>
                <p className="text-xs text-muted-foreground">
                  Approve an experiment plan to execute offline verification in the sandbox.
                </p>
              </div>
            ) : (
              <div className="h-48 w-full">
                {mounted && (
                  <BarChart data={verdictDistribution} config={VERDICT_CONFIG} className="h-48 w-full">
                    <Grid horizontal />
                    <XAxis dataKey="stage" />
                    <YAxis tickCount={4} />
                    <Bar dataKey="count" variant="gradient" />
                    <ChartTooltip labelKey="stage" />
                  </BarChart>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Workspace Activity Timeline */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Workspace Activity</CardTitle>
            <CardDescription className="text-sm">
              Recent ingestion, planning, and run events.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {activity.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-secondary/30 p-6 text-center space-y-1.5">
                <div className="text-sm font-semibold text-foreground">No activity yet</div>
                <p className="text-xs text-muted-foreground">
                  Ingest a source or create an experiment plan. Activity is derived from persisted
                  rows in this workspace.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {activity.map((item, index) => (
                  <div
                    key={item.key}
                    className={cn(
                      'flex items-start gap-3',
                      index < activity.length - 1 && 'border-b border-border pb-3',
                    )}
                  >
                    <span className={cn('size-2.5 rounded-full mt-1.5 shrink-0', ACTIVITY_DOT[item.tone])} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-foreground">{item.title}</div>
                      <div className="text-xs text-muted-foreground truncate">{item.detail}</div>
                      <div className="text-xs font-mono text-dim mt-0.5">
                        {formatDate(item.at)}
                      </div>
                    </div>
                    <Badge variant="outline">{item.badge}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Research Question Card */}
        <Card className="flex flex-col justify-between">
          <CardHeader>
            <CardDescription className="text-xs font-mono uppercase tracking-wider">
              Active Research Question
            </CardDescription>
            {researchQuestion ? (
              <CardTitle className="text-base leading-snug">
                {researchQuestion.title}
              </CardTitle>
            ) : (
              <CardTitle className="text-base">No research question yet</CardTitle>
            )}
          </CardHeader>
          <CardContent>
            {researchQuestion ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {researchQuestion.text ?? 'Claim text is unavailable for this node.'}
                </p>
                <div className="text-xs font-mono text-dim">
                  {researchQuestion.from === 'experiment'
                    ? 'Anchored from latest experiment plan'
                    : 'From extracted claim node · no experiment plan yet'}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border bg-secondary/30 p-5 text-center">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  This workspace has no claim nodes yet. Ingest a paper or repository to extract an
                  evidence-backed claim.
                </p>
              </div>
            )}
          </CardContent>
          <CardFooter>
            <Button className="w-full" onClick={onOpenGraph}>
              <span>Inspect in Graph</span>
              <ArrowRight className="size-4" />
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Recent Artifacts Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Recent Run Artifacts</CardTitle>
              <CardDescription className="text-sm">
                Generated plots, metrics JSON files, and reproducibility notebooks.
              </CardDescription>
            </div>
            <Badge variant="secondary">
              {artifacts.length} artifact{artifacts.length === 1 ? '' : 's'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {artifacts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-secondary/30 p-6 text-center space-y-1">
              <div className="text-sm font-semibold text-foreground">No artifacts yet</div>
              <p className="text-xs text-muted-foreground">
                Artifacts are written by an approved experiment run and appear here afterwards.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs font-mono text-muted-foreground uppercase tracking-wider">
                    <th className="pb-2.5 font-medium">Artifact</th>
                    <th className="pb-2.5 font-medium">Type</th>
                    <th className="pb-2.5 font-medium">Run Status</th>
                    <th className="pb-2.5 font-medium">Verdict</th>
                    <th className="pb-2.5 font-medium text-right">Size</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {artifacts.slice(0, ARTIFACT_ROW_LIMIT).map((artifact) => (
                    <tr key={artifact.id} className="hover:bg-surface-hover transition-colors">
                      <td className="py-3">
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
                      <td className="py-3 font-mono text-xs text-muted-foreground uppercase">
                        {artifact.kind}
                      </td>
                      <td className="py-3">
                        <Badge variant="secondary">{artifact.runStatus}</Badge>
                      </td>
                      <td className="py-3">
                        {artifact.runVerdict ? (
                          <Badge variant={verdictBadgeVariant(artifact.runVerdict)}>
                            {artifact.runVerdict}
                          </Badge>
                        ) : (
                          <span className="text-xs font-mono text-dim">pending</span>
                        )}
                      </td>
                      <td className="py-3 text-right font-mono text-xs text-muted-foreground">
                        {formatBytes(artifact.bytes)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {artifacts.length > ARTIFACT_ROW_LIMIT && (
                <div className="pt-3 text-xs font-mono text-muted-foreground">
                  Showing {ARTIFACT_ROW_LIMIT} of {artifacts.length} artifacts.
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
