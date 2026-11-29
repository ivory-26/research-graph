import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useRouterState } from '@tanstack/react-router';
import {
  Plus,
  RefreshCw,
  Loader2,
  AlertTriangle,
  Play,
  CheckCircle2,
  XCircle,
  ExternalLink,
} from 'lucide-react';
import { HERO_EXPERIMENT_SPEC_RUN_A } from '../../../fixtures/hero-spec';
import { isDatabaseWorkspaceId } from '../../utils/graphClient';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Separator } from '../ui/separator';
import { cn } from '../../lib/utils';

interface ExperimentsPageProps {
  onOpenApproval: () => void;
  onOpenCompare: () => void;
  workspaceId?: string;
  onShowToast?: (msg: string) => void;
  onOpenRunExport?: (run: { runId: string; label: string }) => void;
}

interface LiveRunArtifact {
  id: string;
  kind: string;
  path: string;
  sha256: string;
  bytes: number;
}

interface LiveVerdictCheck {
  metric: string;
  op: string;
  threshold: number;
  tolerance: number | null;
  measured: number | null;
  passed: boolean;
}

interface LiveRun {
  id: string;
  attempt: number;
  status: string;
  runner: string;
  parameters: Record<string, unknown>;
  metrics: Record<string, number>;
  verdict: string | null;
  verdictDetail: { checks: LiveVerdictCheck[]; explanation: string | null } | null;
  stdout: string;
  stderr: string;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  artifacts: LiveRunArtifact[];
}

interface LiveExperiment {
  id: string;
  claimNodeId: string;
  claimTitle: string;
  claimText: string | null;
  templateId: string | null;
  templateName: string | null;
  mode: string;
  approvalState: string;
  createdAt: string;
  parameters: Record<string, unknown>;
  criteria: { mode: string; checks: Array<{ metric: string; op: string; value: number }> };
  datasets: Array<{ name: string; url: string; bytes: number | null; sha256: string | null }>;
  timeoutSeconds: number;
  memoryMb: number;
  cpuCount: number;
  network: string;
  entrypoint: string;
  files: Record<string, string>;
  runs: LiveRun[];
}

interface LiveClaim {
  id: string;
  title: string;
  sourceId: string | null;
  text: string | null;
  datasetName: string | null;
  methodName: string | null;
}

interface TemplateInfo {
  id: string;
  name: string;
  description: string;
  claimHint: string;
  dataset: string;
  method: string;
  mode: string;
  parameters: {
    importance_method: {
      label: string;
      options: Array<{ value: string; label: string }>;
      defaultValue: string;
    };
    n_estimators: { label: string; min: number; max: number; defaultValue: number };
    seed: { label: string; min: number; max: number; defaultValue: number };
  };
  timeoutSeconds: number;
  memoryMb: number;
  cpuCount: number;
  network: string;
  criteria: { mode: string; checks: Array<{ metric: string; op: string; value: number }> };
}

function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function verdictBadgeVariant(
  verdict: string | null,
): 'success' | 'destructive' | 'warning' {
  if (verdict === 'match') return 'success';
  if (verdict === 'mismatch' || verdict === 'failed') return 'destructive';
  return 'warning';
}

function statusTextClass(status: string): string {
  if (status === 'succeeded') return 'text-status-ok font-semibold';
  if (status === 'failed' || status === 'timeout' || status === 'cancelled') {
    return 'text-destructive font-semibold';
  }
  if (status === 'running') return 'text-brand font-semibold';
  return 'text-muted-foreground';
}

export const ExperimentsPage: React.FC<ExperimentsPageProps> = (props) => {
  const routerSearch = useRouterState({
    select: (state) => state.location.search as Record<string, unknown>,
  });
  const searchWorkspace =
    typeof routerSearch?.workspace === 'string' ? routerSearch.workspace : undefined;
  const activeWorkspaceId = props.workspaceId ?? searchWorkspace;
  const activeExperimentId =
    typeof routerSearch?.experimentId === 'string' ? routerSearch.experimentId : null;

  if (isDatabaseWorkspaceId(activeWorkspaceId)) {
    return (
      <LiveExperimentsPage
        {...props}
        workspaceId={activeWorkspaceId}
        activeExperimentId={activeExperimentId}
      />
    );
  }

  return <FixtureExperimentsPage {...props} />;
};

const FixtureExperimentsPage: React.FC<ExperimentsPageProps> = ({
  onOpenApproval,
  onOpenCompare,
}) => {
  return (
    <div className="mx-auto max-w-7xl p-6 space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Experiments</h1>
            <Badge variant="brand">Fixture Preview</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Configured tabular verification plans and sandbox execution boundaries.
          </p>
        </div>
        <Button size="sm" onClick={onOpenApproval}>
          <Plus className="size-3.5" />
          <span>New Experiment</span>
        </Button>
      </div>

      {/* Grid 2: Experiment Plan & Execution Safety Boundary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="flex flex-col justify-between">
          <CardHeader>
            <CardDescription className="text-xs font-mono uppercase tracking-wider">
              Experiment Plan
            </CardDescription>
            <CardTitle className="text-base">Random Forest Variable Importance</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Test whether impurity-based importance ranks high-cardinality synthetic noise features
              among the top predictors.
            </p>
            <Separator />
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Dataset:</span>
                <strong className="text-foreground">Breast-w + 3 noise columns</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Estimator:</span>
                <strong className="text-foreground font-mono">
                  RandomForest · {Number(HERO_EXPERIMENT_SPEC_RUN_A.parameters.n_estimators || 100)}{' '}
                  trees
                </strong>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Reproduction mode:</span>
                <Badge variant="brand">{HERO_EXPERIMENT_SPEC_RUN_A.mode.toUpperCase()}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Execution target:</span>
                <strong className="text-foreground">E2B isolated sandbox</strong>
              </div>
            </div>
            <Button className="w-full" onClick={onOpenApproval}>
              Review plan & approve →
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Execution Safety Boundary</CardTitle>
            <CardDescription className="text-sm">
              Zero-network offline sandbox constraints
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 text-xs">
            <div className="flex justify-between items-center border-b border-border pb-2.5">
              <span className="text-muted-foreground">Network access:</span>
              <Badge variant="secondary">
                {HERO_EXPERIMENT_SPEC_RUN_A.network === 'none'
                  ? 'DISABLED'
                  : HERO_EXPERIMENT_SPEC_RUN_A.network}
              </Badge>
            </div>
            <div className="flex justify-between items-center border-b border-border pb-2.5">
              <span className="text-muted-foreground">Memory limit:</span>
              <strong className="text-foreground font-mono">
                {HERO_EXPERIMENT_SPEC_RUN_A.memoryMb} MB
              </strong>
            </div>
            <div className="flex justify-between items-center border-b border-border pb-2.5">
              <span className="text-muted-foreground">Timeout:</span>
              <strong className="text-foreground font-mono">
                {HERO_EXPERIMENT_SPEC_RUN_A.timeoutSeconds} seconds
              </strong>
            </div>
            <div className="flex justify-between items-center border-b border-border pb-2.5">
              <span className="text-muted-foreground">Dataset:</span>
              <strong className="text-foreground font-mono">
                {HERO_EXPERIMENT_SPEC_RUN_A.datasets[0]?.name || 'breast-w'} (
                {HERO_EXPERIMENT_SPEC_RUN_A.mode})
              </strong>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Human approval:</span>
              <Badge variant="brand">REQUIRED</Badge>
            </div>
            <Separator />
            <p className="text-xs text-muted-foreground leading-relaxed">
              Every experiment is configured for an isolated ephemeral microVM. Datasets and
              dependencies are specified deterministically before execution.
            </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Experiment Runs Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base">Experiment Specifications (Preview)</CardTitle>
            <Badge variant="brand">PREVIEW</Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-secondary/40 font-mono text-muted-foreground uppercase tracking-wider">
                <th className="p-3.5 font-medium">RUN</th>
                <th className="p-3.5 font-medium">METHOD</th>
                <th className="p-3.5 font-medium">MODE</th>
                <th className="p-3.5 font-medium">CRITERIA</th>
                <th className="p-3.5 font-medium">STATUS</th>
                <th className="p-3.5 text-right font-medium">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              <tr className="hover:bg-surface-hover transition-colors">
                <td className="p-3.5 font-semibold text-foreground">Run A · root</td>
                <td className="p-3.5 text-muted-foreground">Impurity importance</td>
                <td className="p-3.5">
                  <Badge variant="brand">ADAPTED</Badge>
                </td>
                <td className="p-3.5 font-mono text-muted-foreground">
                  rank_impurity(noise_20) &le; 5
                </td>
                <td className="p-3.5">
                  <Badge variant="secondary">SPECIFICATION</Badge>
                </td>
                <td className="p-3.5 text-right">
                  <Button variant="outline" size="xs" onClick={onOpenCompare}>
                    Compare
                  </Button>
                </td>
              </tr>
              <tr className="hover:bg-surface-hover transition-colors">
                <td className="p-3.5 font-semibold text-foreground">Run B · what-if</td>
                <td className="p-3.5 text-muted-foreground">Permutation importance</td>
                <td className="p-3.5">
                  <Badge variant="brand">ADAPTED</Badge>
                </td>
                <td className="p-3.5 font-mono text-muted-foreground">
                  rank_permutation(noise_20) &gt; 5
                </td>
                <td className="p-3.5">
                  <Badge variant="secondary">SPECIFICATION</Badge>
                </td>
                <td className="p-3.5 text-right">
                  <Button variant="outline" size="xs" onClick={onOpenCompare}>
                    Compare
                  </Button>
                </td>
              </tr>
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
};

const LiveExperimentsPage: React.FC<
  ExperimentsPageProps & { workspaceId: string; activeExperimentId: string | null }
> = ({ workspaceId, activeExperimentId, onShowToast, onOpenRunExport }) => {
  const navigate = useNavigate({ from: '/' });
  const [experiments, setExperiments] = useState<LiveExperiment[]>([]);
  const [claims, setClaims] = useState<LiveClaim[]>([]);
  const [template, setTemplate] = useState<TemplateInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedExperimentId, setSelectedExperimentId] = useState<string | null>(null);

  const [selectedClaimId, setSelectedClaimId] = useState<string>('');
  const [importanceMethod, setImportanceMethod] = useState<'impurity' | 'permutation'>('impurity');
  const [nEstimators, setNEstimators] = useState(
    Number(HERO_EXPERIMENT_SPEC_RUN_A.parameters.n_estimators || 100),
  );
  const [seed, setSeed] = useState(Number(HERO_EXPERIMENT_SPEC_RUN_A.parameters.seed || 42));
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const defaultsAppliedRef = useRef(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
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
      setExperiments(Array.isArray(data.experiments) ? data.experiments : []);
      setClaims(Array.isArray(data.claims) ? data.claims : []);
      setTemplate(data.template ?? null);
      setSelectedExperimentId((current) => {
        if (current && data.experiments?.some((exp: LiveExperiment) => exp.id === current)) {
          return current;
        }
        return data.experiments?.[0]?.id ?? null;
      });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load experiments');
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (defaultsAppliedRef.current || !template) return;
    defaultsAppliedRef.current = true;
    setImportanceMethod(
      template.parameters.importance_method.defaultValue === 'permutation'
        ? 'permutation'
        : 'impurity',
    );
    setNEstimators(template.parameters.n_estimators.defaultValue);
    setSeed(template.parameters.seed.defaultValue);
  }, [template]);

  useEffect(() => {
    if (!selectedClaimId && claims.length > 0) {
      setSelectedClaimId(claims[0]!.id);
    }
  }, [claims, selectedClaimId]);

  // Poll while the shell has an experiment stream open (the URL names a run that
  // may pass the approval gate) or while a run row is still in flight. A plan
  // that is merely pending, with no stream, is not polled forever.
  const hasActiveWork = useMemo(
    () =>
      activeExperimentId !== null ||
      experiments.some((experiment) =>
        experiment.runs.some((run) => run.status === 'queued' || run.status === 'running'),
      ),
    [activeExperimentId, experiments],
  );

  useEffect(() => {
    if (!hasActiveWork) return;
    const timer = setInterval(() => {
      void load();
    }, 4000);
    return () => clearInterval(timer);
  }, [hasActiveWork, load]);

  // The shell clears `experimentId` on the terminal stream event. Fetch once
  // more so the page shows the terminal run instead of its last `running` poll.
  const previousActiveExperimentIdRef = useRef<string | null>(activeExperimentId);
  useEffect(() => {
    if (previousActiveExperimentIdRef.current && !activeExperimentId) {
      void load();
    }
    previousActiveExperimentIdRef.current = activeExperimentId;
  }, [activeExperimentId, load]);

  const handleCreate = async () => {
    if (!selectedClaimId || isCreating) return;
    setIsCreating(true);
    setCreateError(null);
    try {
      const res = await fetch('/api/experiments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          workspaceId,
          claimNodeId: selectedClaimId,
          templateId: 'rf-variable-importance',
          parameters: {
            importance_method: importanceMethod,
            n_estimators: nEstimators,
            seed,
          },
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const details =
          data && Array.isArray(data.details) && data.details.length > 0
            ? `: ${data.details.join('; ')}`
            : '';
        throw new Error(
          `${(data && typeof data.error === 'string' && data.error) || `HTTP ${res.status}`}${details}`,
        );
      }

      await load();
      const createdId = data?.experiment?.id;
      onShowToast?.('Experiment created. The plan is waiting for approval.');
      if (typeof createdId === 'string') {
        setSelectedExperimentId(createdId);
        navigate({
          search: (prev) => ({
            ...prev,
            page: 'experiments',
            workspace: workspaceId,
            experimentId: createdId,
          }),
        });
      }
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create the experiment');
    } finally {
      setIsCreating(false);
    }
  };

  const openStream = (experimentId: string) => {
    setSelectedExperimentId(experimentId);
    navigate({
      search: (prev) => ({
        ...prev,
        page: 'experiments',
        workspace: workspaceId,
        experimentId,
      }),
    });
  };

  const scrollToForm = () => {
    if (typeof document === 'undefined') return;
    document.getElementById('new-experiment')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openGraph = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('page', 'graph');
    url.searchParams.set('workspace', workspaceId);
    url.searchParams.delete('experimentId');
    // A document navigation refetches the graph, which is mounted state rather
    // than a route loader. The projected run/result nodes then appear.
    window.location.assign(url.toString());
  };

  const selectedExperiment = experiments.find(
    (experiment) => experiment.id === selectedExperimentId,
  );

  return (
    <div className="mx-auto max-w-7xl p-6 space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Experiments</h1>
            <Badge variant="success">Live Database</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Plans are stored in the database. Results below are read from{' '}
            <code className="font-mono text-xs text-foreground">runs</code> rows; nothing on this
            page is fixture data.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={openGraph}>
            <ExternalLink className="size-3.5" />
            <span>Open graph</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={isLoading}>
            <RefreshCw className={cn('size-3.5', isLoading && 'animate-spin')} />
            <span>Refresh</span>
          </Button>
          <Button size="sm" onClick={scrollToForm}>
            <Plus className="size-3.5" />
            <span>New experiment</span>
          </Button>
        </div>
      </div>

      {loadError && (
        <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive">
          <AlertTriangle className="size-4 mt-0.5 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* New experiment from the single supported template */}
      <Card id="new-experiment">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-xl space-y-1.5">
              <CardDescription className="text-xs font-mono uppercase tracking-wider">
                Supported Tabular Experiment
              </CardDescription>
              <CardTitle className="text-base">
                {template?.name ?? 'Random forest variable importance'}
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {template?.description ??
                  'Tests whether impurity-based importance ranks a high-cardinality noise feature among the top predictors.'}
              </p>
              <p className="text-xs text-muted-foreground">
                {template?.claimHint ?? 'Choose a claim about random-forest feature importance.'}
              </p>
            </div>
            <div className="text-xs font-mono text-muted-foreground space-y-1 min-w-52 rounded-lg border border-border bg-secondary/40 p-3">
              <div>
                Dataset: <span className="text-foreground">{template?.dataset ?? 'breast-w'}</span>
              </div>
              <div>
                Method: <span className="text-foreground">{template?.method ?? 'scikit-learn'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span>Mode:</span>
                <Badge variant="brand">ADAPTED</Badge>
              </div>
              <div>
                Network:{' '}
                <span className="text-foreground uppercase">
                  {template?.network === 'none' ? 'DISABLED' : template?.network ?? 'none'}
                </span>
              </div>
              {template?.criteria?.checks?.length ? (
                <div>
                  Criteria:{' '}
                  <span className="text-foreground">
                    {template.criteria.checks
                      .map((check) => `${check.metric} ${check.op} ${check.value}`)
                      .join(' · ')}
                  </span>
                </div>
              ) : null}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {claims.length === 0 ? (
            <div className="rounded-xl border border-dashed border-status-warn/40 bg-status-warn/10 p-4 text-xs text-foreground">
              No claim nodes exist in this workspace yet. Ingest a source first so the experiment can
              attach to a verified claim.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground block">
                  Claim
                </label>
                <select
                  value={selectedClaimId}
                  onChange={(event) => setSelectedClaimId(event.target.value)}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-ring"
                >
                  {claims.map((claim) => (
                    <option key={claim.id} value={claim.id}>
                      {claim.title}
                    </option>
                  ))}
                </select>
                {selectedClaimId && (
                  <p className="text-xs text-muted-foreground pt-1">
                    {claims.find((claim) => claim.id === selectedClaimId)?.text ??
                      'Claim text unavailable.'}
                  </p>
                )}
                <p className="text-xs text-status-warn pt-0.5">
                  Only claims about random-forest feature importance are accepted. The template always
                  runs the fixed adapted breast-w protocol, not the claim&apos;s original dataset.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono uppercase text-muted-foreground block">
                    Importance method
                  </label>
                  <select
                    value={importanceMethod}
                    onChange={(event) =>
                      setImportanceMethod(
                        event.target.value === 'permutation' ? 'permutation' : 'impurity',
                      )
                    }
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground outline-none focus:border-ring"
                  >
                    <option value="impurity">Impurity (Gini)</option>
                    <option value="permutation">Permutation</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-mono uppercase text-muted-foreground block">
                    Estimators
                  </label>
                  <input
                    type="number"
                    min={template?.parameters.n_estimators.min ?? 10}
                    max={template?.parameters.n_estimators.max ?? 500}
                    step={1}
                    value={nEstimators}
                    onChange={(event) => setNEstimators(Number(event.target.value))}
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground outline-none focus:border-ring"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-mono uppercase text-muted-foreground block">
                    Seed
                  </label>
                  <input
                    type="number"
                    min={template?.parameters.seed.min ?? 0}
                    max={template?.parameters.seed.max ?? 2_147_483_647}
                    step={1}
                    value={seed}
                    onChange={(event) => setSeed(Number(event.target.value))}
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground outline-none focus:border-ring"
                  />
                </div>
              </div>

              {createError && (
                <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  <AlertTriangle className="size-4 mt-0.5 shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              <Button
                type="button"
                onClick={() => void handleCreate()}
                disabled={isCreating || !selectedClaimId}
              >
                {isCreating ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Play className="size-4" />
                )}
                <span>{isCreating ? 'Creating plan...' : 'Create plan & request approval'}</span>
              </Button>
              <p className="text-xs text-muted-foreground">
                Creating a plan does not execute code. The pipeline opens the approval gate; the
                isolated runner starts only after a recorded human decision.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Persisted experiments */}
      <div className="space-y-3">
        <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
          PERSISTED EXPERIMENTS ({experiments.length})
        </div>

        {isLoading && experiments.length === 0 && (
          <Card>
            <CardContent className="p-8">
              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="size-4 animate-spin text-brand" />
                <span>Loading experiments from the database...</span>
              </div>
            </CardContent>
          </Card>
        )}

        {!isLoading && experiments.length === 0 && (
          <Card>
            <CardContent className="p-8 text-center space-y-1">
              <div className="text-sm font-semibold text-foreground">No experiments yet</div>
              <p className="text-xs text-muted-foreground">
                Choose a claim above to create the supported tabular plan.
              </p>
            </CardContent>
          </Card>
        )}

        {experiments.map((experiment) => {
          const isSelected = experiment.id === selectedExperiment?.id;
          return (
            <div
              key={experiment.id}
              className={cn(
                'rounded-xl border bg-card p-5 space-y-3.5 transition-colors',
                isSelected ? 'border-brand ring-1 ring-brand/30' : 'border-border',
              )}
            >
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-foreground truncate">
                      {experiment.claimTitle}
                    </span>
                    <Badge variant="brand">{experiment.mode.toUpperCase()}</Badge>
                    <Badge variant="secondary">{experiment.approvalState.toUpperCase()}</Badge>
                  </div>
                  <div className="text-xs font-mono text-muted-foreground">
                    {formatDate(experiment.createdAt)} · {experiment.runs.length} run
                    {experiment.runs.length === 1 ? '' : 's'} · {experiment.entrypoint}
                  </div>
                  {experiment.claimText && (
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {experiment.claimText}
                    </p>
                  )}
                  {experiment.templateId ? (
                    <div
                      className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap"
                      title={experiment.templateName ?? undefined}
                    >
                      <Badge variant="brand">Template test · fixed breast-w protocol</Badge>
                      <span>{experiment.templateName}</span>
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground">
                      Custom spec · not a supported template
                    </div>
                  )}
                </div>
                <Button variant="outline" size="sm" onClick={() => openStream(experiment.id)}>
                  <Play className="size-3.5" />
                  <span>
                    {experiment.runs.length === 0 ? 'Open plan & approve' : 'Open stream'}
                  </span>
                </Button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono border-t border-border pt-3">
                <div>
                  <div className="text-muted-foreground uppercase">Method</div>
                  <div className="text-foreground">
                    {String(experiment.parameters.importance_method ?? '—')}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground uppercase">Estimators</div>
                  <div className="text-foreground">
                    {String(experiment.parameters.n_estimators ?? '—')}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground uppercase">Seed</div>
                  <div className="text-foreground">
                    {String(experiment.parameters.seed ?? '—')}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground uppercase">Isolation</div>
                  <div className="text-foreground">
                    {experiment.memoryMb} MB · {experiment.cpuCount} vCPU · network{' '}
                    {experiment.network}
                  </div>
                </div>
              </div>

              {experiment.runs.length === 0 ? (
                <div className="text-xs text-muted-foreground border-t border-border pt-3">
                  No run row yet. Opening the plan stream requests the gate and starts execution
                  only after approval.
                </div>
              ) : (
                <div className="space-y-3 border-t border-border pt-3">
                  {experiment.runs.map((run) => (
                    <div key={run.id} className="space-y-2.5">
                      <div className="flex items-center gap-2 flex-wrap text-xs font-mono">
                        <span className="text-foreground font-semibold">
                          Attempt {run.attempt}
                        </span>
                        <span className={cn('uppercase', statusTextClass(run.status))}>
                          {run.status}
                        </span>
                        <span className="text-muted-foreground">·</span>
                        <span className="text-muted-foreground">{run.runner}</span>
                        {run.verdict && (
                          <Badge variant={verdictBadgeVariant(run.verdict)}>
                            {run.verdict.toUpperCase()}
                          </Badge>
                        )}
                        <span className="text-muted-foreground ml-auto">
                          {formatDate(run.finishedAt ?? run.startedAt ?? run.createdAt)}
                        </span>
                      </div>

                      {run.verdictDetail?.explanation && (
                        <p className="text-xs text-muted-foreground">
                          {run.verdictDetail.explanation}
                        </p>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <div className="text-xs font-mono uppercase text-muted-foreground mb-1">
                            Measured metrics
                          </div>
                          {Object.keys(run.metrics).length === 0 ? (
                            <div className="text-xs text-muted-foreground">No metrics</div>
                          ) : (
                            <table className="w-full text-xs font-mono">
                              <tbody>
                                {Object.entries(run.metrics).map(([metric, value]) => (
                                  <tr key={metric} className="border-b border-border/60">
                                    <td className="py-1 pr-2 text-muted-foreground">{metric}</td>
                                    <td className="py-1 text-foreground text-right">
                                      {Number.isFinite(value) ? value : String(value)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-mono uppercase text-muted-foreground mb-1">
                            Criteria checks
                          </div>
                          {!run.verdictDetail || run.verdictDetail.checks.length === 0 ? (
                            <div className="text-xs text-muted-foreground">
                              No verdict detail recorded
                            </div>
                          ) : (
                            <table className="w-full text-xs font-mono">
                              <tbody>
                                {run.verdictDetail.checks.map((check) => (
                                  <tr
                                    key={`${check.metric}-${check.op}`}
                                    className="border-b border-border/60"
                                  >
                                    <td className="py-1 pr-2 text-muted-foreground">
                                      {check.metric} {check.op} {check.threshold}
                                    </td>
                                    <td className="py-1 text-right text-foreground">
                                      {check.measured === null ? 'missing' : check.measured}
                                    </td>
                                    <td className="py-1 pl-2 text-right">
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
                          )}
                        </div>
                      </div>

                      {run.artifacts.length > 0 && (
                        <div className="text-xs font-mono text-muted-foreground">
                          Artifacts:{' '}
                          {run.artifacts
                            .map((artifact) => `${artifact.path} (${formatBytes(artifact.bytes)})`)
                            .join(' · ')}
                          {onOpenRunExport && (
                            <button
                              type="button"
                              className="ml-2 text-brand hover:underline cursor-pointer"
                              onClick={() =>
                                onOpenRunExport({
                                  runId: run.id,
                                  label: `Attempt ${run.attempt}`,
                                })
                              }
                            >
                              Export run artifacts
                            </button>
                          )}
                        </div>
                      )}

                      {(run.stdout || run.stderr) && (
                        <details className="text-xs">
                          <summary className="cursor-pointer font-mono text-muted-foreground hover:text-foreground">
                            Captured output
                          </summary>
                          {run.stdout && (
                            <pre className="mt-1.5 max-h-48 overflow-auto rounded-lg bg-background border border-border p-2.5 font-mono text-xs whitespace-pre-wrap text-muted-foreground">
                              {run.stdout}
                            </pre>
                          )}
                          {run.stderr && (
                            <pre className="mt-1.5 max-h-32 overflow-auto rounded-lg bg-destructive/10 border border-destructive/30 p-2.5 font-mono text-xs whitespace-pre-wrap text-destructive">
                              {run.stderr}
                            </pre>
                          )}
                        </details>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <details className="text-xs border-t border-border pt-2.5">
                <summary className="cursor-pointer font-mono text-muted-foreground hover:text-foreground">
                  Stored plan script ({Object.keys(experiment.files).length} file
                  {Object.keys(experiment.files).length === 1 ? '' : 's'})
                </summary>
                {Object.entries(experiment.files).map(([path, source]) => (
                  <div key={path} className="mt-2">
                    <div className="text-muted-foreground font-mono mb-1">{path}</div>
                    <pre className="max-h-56 overflow-auto rounded-lg bg-background border border-border p-2.5 font-mono text-xs whitespace-pre-wrap text-muted-foreground">
                      {source}
                    </pre>
                  </div>
                ))}
              </details>
            </div>
          );
        })}
      </div>
    </div>
  );
};
