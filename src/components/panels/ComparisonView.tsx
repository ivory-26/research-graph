import React, { useEffect, useMemo, useState } from 'react';
import NumberFlow, { NumberFlowGroup } from '@number-flow/react';
import { X, ArrowRight, CheckCircle2, BarChart3 } from 'lucide-react';
import { DEMO_NODES } from '../../data/demoWorkspace';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { RegistrationCrosshair } from '../ui/registration-crosshair';
import { BarChart } from '../dither-kit/bar-chart';
import { Bar } from '../dither-kit/bar';
import { Grid } from '../dither-kit/grid';
import { XAxis } from '../dither-kit/x-axis';
import { YAxis } from '../dither-kit/y-axis';
import { ReferenceLine } from '../dither-kit/reference-line';
import { Legend } from '../dither-kit/legend';
import { Tooltip as ChartTooltip } from '../dither-kit/tooltip';

interface ComparisonViewProps {
  isModal?: boolean;
  isOpen?: boolean;
  onClose?: () => void;
}

function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  return mounted;
}

const COMPARE_CHART_CONFIG = {
  rank: { label: 'noise_20 Rank (# of 12)', color: 'orange' as const },
};

export const ComparisonView: React.FC<ComparisonViewProps> = ({
  isModal = false,
  isOpen = true,
  onClose,
}) => {
  const mounted = useMounted();

  const runA = DEMO_NODES.find((n) => n.id === 'run-a');
  const runB = DEMO_NODES.find((n) => n.id === 'run-b');
  const resA = DEMO_NODES.find((n) => n.id === 'result-a');
  const resB = DEMO_NODES.find((n) => n.id === 'result-b');

  const paramA = (runA?.data?.parameter ?? {}) as Record<string, unknown>;
  const paramB = (runB?.data?.parameter ?? {}) as Record<string, unknown>;
  const changedParams = Object.keys({ ...paramA, ...paramB })
    .filter((k) => paramA[k] !== paramB[k])
    .map((k) => ({
      key: k,
      from: String(paramA[k] ?? 'unset'),
      to: String(paramB[k] ?? 'unset'),
    }));

  const rankA = resA?.data?.metrics?.rank_impurity_noise_20 ?? '—';
  const rankB = resB?.data?.metrics?.rank_permutation_noise_20 ?? '—';
  const criteriaA = resA?.data?.criteria ?? '';
  const criteriaB = resB?.data?.criteria ?? '';
  const rawVerdictA = resA?.data?.verdict as string | null | undefined;
  const rawVerdictB = resB?.data?.verdict as string | null | undefined;
  const verdictLabelA = rawVerdictA ? rawVerdictA.toUpperCase() : 'SPECIFICATION';
  const verdictLabelB = rawVerdictB ? rawVerdictB.toUpperCase() : 'SPECIFICATION';
  const delta = typeof rankA === 'number' && typeof rankB === 'number' ? rankB - rankA : null;

  const datasetNode = DEMO_NODES.find((n) => n.type === 'dataset');
  const sampleCount = typeof datasetNode?.data?.rows === 'number' ? datasetNode.data.rows : null;
  const featureCount =
    typeof datasetNode?.data?.features === 'number' ? datasetNode.data.features : null;
  const noiseCount =
    typeof datasetNode?.data?.noiseColumns === 'string'
      ? datasetNode.data.noiseColumns.split(',').filter(Boolean).length
      : null;
  const maxRank = featureCount != null && noiseCount != null ? featureCount + noiseCount : 12;

  const pctA =
    typeof rankA === 'number' && maxRank
      ? Math.max(8, Math.min(100, Math.round((1 - (rankA - 1) / maxRank) * 100)))
      : 50;
  const pctB =
    typeof rankB === 'number' && maxRank
      ? Math.max(8, Math.min(100, Math.round((1 - (rankB - 1) / maxRank) * 100)))
      : 50;

  const chartData = useMemo(() => {
    const numA = typeof rankA === 'number' ? rankA : 0;
    const numB = typeof rankB === 'number' ? rankB : 0;
    return [
      { run: 'Run A · Impurity', rank: numA },
      { run: 'Run B · Permutation', rank: numB },
    ];
  }, [rankA, rankB]);

  if (isModal && !isOpen) return null;

  const content = (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-5 text-foreground animate-fade-in">
      {/* Editorial Title Header */}
      <div className="flex items-start justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground leading-snug">
              Gini importance favors high-cardinality noise; permutation importance does not.
            </h1>
            <Badge variant="brand">Fixture Preview</Badge>
          </div>
          <p className="text-sm text-muted-foreground font-mono">
            Run A vs Run B counterfactual comparison · Strobl et al. (2007) breast-w
          </p>
        </div>
        {isModal && onClose && (
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close comparison">
            <X className="size-4" />
          </Button>
        )}
      </div>

      {/* Hairline Parameter Diff Instrument Strip */}
      <div className="flex flex-wrap items-stretch border border-border bg-card rounded-specimen divide-y sm:divide-y-0 sm:divide-x divide-border overflow-hidden">
        <div className="flex items-center px-4 py-2.5 bg-secondary/40 font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {changedParams.length} Parameter{changedParams.length === 1 ? '' : 's'} Changed
        </div>
        {changedParams.length > 0 ? (
          changedParams.map((diff) => (
            <div
              key={diff.key}
              className="flex flex-wrap items-center gap-2.5 px-4 py-2.5 font-mono text-sm"
            >
              <span className="font-semibold text-foreground">{diff.key}</span>
              <span className="text-muted-foreground">:</span>
              <span className="font-semibold text-brand">{diff.from}</span>
              <ArrowRight className="size-3.5 text-muted-foreground" />
              <span className="font-semibold text-status-ok">{diff.to}</span>
            </div>
          ))
        ) : (
          <div className="px-4 py-2.5 text-xs font-mono text-muted-foreground">
            No parameter differences detected
          </div>
        )}
      </div>

      {/* Unified Architectural Comparison Grid */}
      <NumberFlowGroup>
        <div className="relative border border-border bg-card rounded-specimen">
          <RegistrationCrosshair className="absolute -top-1 -left-1 z-10" />
          <RegistrationCrosshair className="absolute -top-1 -right-1 z-10" />
          <RegistrationCrosshair className="absolute -bottom-1 -left-1 z-10" />
          <RegistrationCrosshair className="absolute -bottom-1 -right-1 z-10" />

          {/* Dual-Column Run A vs Run B Readouts */}
          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border border-b border-border">
            {/* Run A · Root Baseline */}
            <div className="p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    Run A · Root Baseline
                  </div>
                  <h2 className="font-serif text-xl font-semibold text-foreground mt-1">
                    Impurity Importance
                  </h2>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="brand">{String(runA?.data?.mode ?? 'adapted')}</Badge>
                  <Badge variant="secondary">{verdictLabelA}</Badge>
                </div>
              </div>

              <div className="grid grid-cols-2 divide-x divide-border border border-border rounded-specimen bg-secondary/20">
                <div className="p-3">
                  <div className="font-mono text-xs uppercase text-muted-foreground">Reported</div>
                  <div className="mt-1 font-mono text-sm font-semibold text-foreground">
                    Top-5 bias
                  </div>
                </div>
                <div className="p-3">
                  <div className="font-mono text-xs uppercase text-muted-foreground">Measured</div>
                  <div className="mt-1 font-mono text-lg font-bold text-brand tabular-nums">
                    #
                    {typeof rankA === 'number' ? (
                      <NumberFlow value={rankA} respectMotionPreference />
                    ) : (
                      rankA
                    )}
                    <span className="text-xs font-normal text-muted-foreground"> / {maxRank}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
                  <span>noise_20 Bias Rank (lower = stronger false positive)</span>
                </div>
                <svg
                  className="h-2 w-full bg-border overflow-hidden"
                  viewBox="0 0 100 8"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <rect x="0" y="0" width={pctA} height="8" rx="0" fill="var(--brand)" />
                </svg>
              </div>

              <div className="border-t border-border pt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="text-muted-foreground">
                  {criteriaA || 'rank_impurity(noise_20) <= 5'}
                </span>
                <span className="text-foreground">
                  {sampleCount ?? 569} rows · {featureCount ?? 9} + {noiseCount ?? 3} cols
                </span>
              </div>
            </div>

            {/* Run B · What-If Intervention */}
            <div className="p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                    Run B · What-If Intervention
                  </div>
                  <h2 className="font-serif text-xl font-semibold text-foreground mt-1">
                    Permutation Importance
                  </h2>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="brand">{String(runB?.data?.mode ?? 'adapted')}</Badge>
                  <Badge variant="success">{verdictLabelB}</Badge>
                </div>
              </div>

              <div className="grid grid-cols-2 divide-x divide-border border border-border rounded-specimen bg-secondary/20">
                <div className="p-3">
                  <div className="font-mono text-xs uppercase text-muted-foreground">Reported</div>
                  <div className="mt-1 font-mono text-sm font-semibold text-foreground">
                    Rank &gt; 5
                  </div>
                </div>
                <div className="p-3">
                  <div className="font-mono text-xs uppercase text-muted-foreground">Measured</div>
                  <div className="mt-1 font-mono text-lg font-bold text-status-ok tabular-nums">
                    #
                    {typeof rankB === 'number' ? (
                      <NumberFlow value={rankB} respectMotionPreference />
                    ) : (
                      rankB
                    )}
                    <span className="text-xs font-normal text-muted-foreground"> / {maxRank}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
                  <span>noise_20 Demoted Rank (higher = mitigated bias)</span>
                </div>
                <svg
                  className="h-2 w-full bg-border overflow-hidden"
                  viewBox="0 0 100 8"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <rect x="0" y="0" width={pctB} height="8" rx="0" fill="var(--status-ok)" />
                </svg>
              </div>

              <div className="border-t border-border pt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="text-muted-foreground">
                  {criteriaB || 'rank_permutation(noise_20) > 5'}
                </span>
                <span className="text-foreground">
                  Method: {String(paramB.importance_method ?? 'permutation')}
                </span>
              </div>
            </div>
          </div>

          {/* Climax DitherKit Chart Flush Inside Hairline Instrument Panel */}
          <div className="p-5 sm:p-6 space-y-4 border-b border-border">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-base font-semibold text-foreground">
                  <BarChart3 className="size-4 text-brand" />
                  <span>High-Cardinality Noise Rank Shift (noise_20)</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Impurity traps noise_20 inside the bias threshold (rank ≤ 5); permutation demotes
                  it to rank #{rankB}.
                </p>
              </div>

              {delta !== null && (
                <span className="inline-flex items-center gap-1 chamfer-stamp border border-status-ok/40 bg-status-ok/15 px-3 py-1 font-mono text-xs font-semibold text-status-ok tabular-nums">
                  <span>{delta >= 0 ? '+' : ''}</span>
                  <NumberFlow value={delta} respectMotionPreference />
                  <span>rank positions</span>
                </span>
              )}
            </div>

            <div className="relative h-52 w-full pt-1">
              {mounted && (
                <BarChart
                  data={chartData}
                  config={COMPARE_CHART_CONFIG}
                  margins={{ top: 24, right: 16, bottom: 24, left: 36 }}
                  className="h-52 w-full"
                >
                  <Grid horizontal />
                  <XAxis dataKey="run" />
                  <YAxis tickCount={6} />
                  <Bar dataKey="rank" variant="gradient" isClickable />
                  <ReferenceLine
                    y={5}
                    label="Bias threshold (rank <= 5)"
                    labelAlign="left"
                    strokeDasharray="4 4"
                    className="stroke-brand/75"
                  />
                  <Legend isClickable />
                  <ChartTooltip labelKey="run" />
                </BarChart>
              )}
            </div>
          </div>

          {/* Footer Delta Verdict Row */}
          <div className="p-5 sm:p-6 flex items-start gap-3.5 bg-secondary/20">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-specimen border border-brand/40 bg-brand-muted text-brand">
              <CheckCircle2 className="size-4" />
            </div>
            <div className="space-y-1">
              <div className="text-sm font-semibold text-foreground">
                Hypothesis Specification &amp; Fixture Preview
              </div>
              <p className="text-xs font-mono text-muted-foreground leading-relaxed tabular-nums">
                20-category noise feature moves from Rank #{rankA} (impurity) to Rank #{rankB}{' '}
                (permutation)
                {delta !== null ? ` · Δ = ${delta >= 0 ? `+${delta}` : delta} positions` : ''}.
              </p>
            </div>
          </div>
        </div>
      </NumberFlowGroup>
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-md animate-fade-in overflow-y-auto">
        <div className="max-h-screen w-full max-w-4xl overflow-y-auto rounded-specimen border border-border bg-background shadow-2xl">
          {content}
        </div>
      </div>
    );
  }

  return <div className="h-full w-full overflow-y-auto bg-background">{content}</div>;
};
