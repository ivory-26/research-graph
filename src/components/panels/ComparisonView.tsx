import React, { useEffect, useMemo, useState } from 'react';
import NumberFlow, { NumberFlowGroup } from '@number-flow/react';
import { X, ArrowRight, CheckCircle2, BarChart3 } from 'lucide-react';
import { DEMO_NODES } from '../../data/demoWorkspace';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Separator } from '../ui/separator';
import { BarChart } from '../dither-kit/bar-chart';
import { Bar } from '../dither-kit/bar';
import { Grid } from '../dither-kit/grid';
import { XAxis } from '../dither-kit/x-axis';
import { YAxis } from '../dither-kit/y-axis';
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
  rank: { label: 'noise_20 Rank (#)', color: 'orange' as const },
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
  const verdictLabelA = rawVerdictA ? rawVerdictA.toUpperCase() : 'NOT YET EVALUATED';
  const verdictLabelB = rawVerdictB ? rawVerdictB.toUpperCase() : 'NOT YET EVALUATED';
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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 p-6 text-foreground animate-fade-in">
      {/* Title Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Run A vs Run B · Differential Analysis
            </span>
            <Badge variant="brand">Fixture Preview</Badge>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground leading-snug">
            Gini importance is biased toward high-cardinality features; permutation importance is
            not.
          </h1>
        </div>
        {isModal && onClose && (
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close comparison">
            <X className="size-4" />
          </Button>
        )}
      </div>

      {/* Derived Changed Parameter Banner */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-5 py-3 shadow-sm">
        <Badge variant="secondary">
          {changedParams.length} PARAMETER{changedParams.length === 1 ? '' : 'S'} CHANGED
        </Badge>
        {changedParams.length > 0 ? (
          changedParams.map((diff) => (
            <div key={diff.key} className="flex items-center gap-2 font-mono text-sm">
              <span className="font-semibold text-foreground">{diff.key}</span>
              <span className="font-semibold text-brand">{diff.from}</span>
              <ArrowRight className="size-4 text-muted-foreground" />
              <span className="font-semibold text-status-ok">{diff.to}</span>
            </div>
          ))
        ) : (
          <span className="text-xs font-mono text-muted-foreground">
            No parameter differences detected
          </span>
        )}
      </div>

      {/* Side-by-Side Run Cards */}
      <NumberFlowGroup>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Run A · Root */}
          <Card className="flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardDescription className="text-xs font-mono uppercase tracking-wider">
                    Run A · Root Baseline
                  </CardDescription>
                  <CardTitle className="text-lg mt-1">Impurity Importance</CardTitle>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="brand">{String(runA?.data?.mode ?? 'unspecified')}</Badge>
                  <Badge variant="secondary">{verdictLabelA}</Badge>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
                  <span>noise_20 Bias Rank (lower rank = stronger false positive)</span>
                  <span className="font-bold text-brand text-sm tabular-nums">
                    #{typeof rankA === 'number' ? <NumberFlow value={rankA} respectMotionPreference /> : rankA}
                  </span>
                </div>
                <svg
                  className="h-2.5 w-full rounded-full bg-border overflow-hidden"
                  viewBox="0 0 100 10"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <rect x="0" y="0" width={pctA} height="10" rx="5" fill="var(--brand)" />
                </svg>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-muted-foreground">
                <span>
                  {sampleCount != null ? `${sampleCount} samples` : 'unknown samples'} ·{' '}
                  {featureCount != null ? `${featureCount} base` : 'unknown'} +{' '}
                  {noiseCount != null ? `${noiseCount} noise` : 'unknown'}
                </span>
                <span>Method: {String(paramA.importance_method ?? 'unknown')}</span>
              </div>

              <Separator />

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="text-muted-foreground">{criteriaA || 'Target rank criterion'}</span>
                <span className="font-semibold text-brand">
                  Rank #{rankA} · {verdictLabelA}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Run B · What-If Child */}
          <Card className="flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardDescription className="text-xs font-mono uppercase tracking-wider">
                    Run B · What-If Intervention
                  </CardDescription>
                  <CardTitle className="text-lg mt-1">Permutation Importance</CardTitle>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="brand">{String(runB?.data?.mode ?? 'unspecified')}</Badge>
                  <Badge variant="success">{verdictLabelB}</Badge>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
                  <span>noise_20 Demoted Rank (higher rank = mitigated bias)</span>
                  <span className="font-bold text-status-ok text-sm tabular-nums">
                    #{typeof rankB === 'number' ? <NumberFlow value={rankB} respectMotionPreference /> : rankB}
                  </span>
                </div>
                <svg
                  className="h-2.5 w-full rounded-full bg-border overflow-hidden"
                  viewBox="0 0 100 10"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <rect x="0" y="0" width={pctB} height="10" rx="5" fill="var(--status-ok)" />
                </svg>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-muted-foreground">
                <span>
                  {sampleCount != null ? `${sampleCount} samples` : 'unknown samples'} ·{' '}
                  {featureCount != null ? `${featureCount} base` : 'unknown'} +{' '}
                  {noiseCount != null ? `${noiseCount} noise` : 'unknown'}
                </span>
                <span>Method: {String(paramB.importance_method ?? 'unknown')}</span>
              </div>

              <Separator />

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="text-muted-foreground">{criteriaB || 'Target rank criterion'}</span>
                <span className="font-semibold text-status-ok">
                  Rank #{rankB} · {verdictLabelB}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </NumberFlowGroup>

      {/* DitherKit Comparative Rank Shift Chart */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base">
              <span className="inline-flex items-center gap-2">
                <BarChart3 className="size-4 text-brand" />
                <span>High-Cardinality Noise Rank Shift (noise_20)</span>
              </span>
            </CardTitle>
            {delta !== null && (
              <Badge variant="success">
                {delta >= 0 ? `+${delta}` : delta} rank positions
              </Badge>
            )}
          </div>
          <CardDescription className="text-sm">
            Comparing noise feature rank position across Impurity vs Permutation importance from
            the Strobl et al. (2007) fixture specification.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="h-52 w-full">
            {mounted && (
              <BarChart
                data={chartData}
                config={COMPARE_CHART_CONFIG}
                margins={{ top: 16 }}
                className="h-52 w-full"
              >
                <Grid horizontal />
                <XAxis dataKey="run" />
                <YAxis tickCount={6} />
                <Bar dataKey="rank" variant="gradient" />
                <ChartTooltip labelKey="run" />
              </BarChart>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Delta Verdict Card */}
      <Card>
        <CardContent>
          <div className="flex items-start gap-3.5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-brand/35 bg-brand-muted text-brand">
              <CheckCircle2 className="size-4" />
            </div>
            <div className="space-y-1">
              <div className="text-sm font-semibold text-foreground">
                Hypothesis Specification & Fixture Preview
              </div>
              <p className="text-xs font-mono text-muted-foreground leading-relaxed">
                Specification preview: The 20-category noise feature moves from Rank #{rankA} with
                Gini impurity to Rank #{rankB} with permutation
                {delta !== null ? ` (Δ = ${delta >= 0 ? `+${delta}` : delta} positions)` : ''}.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-md animate-fade-in overflow-y-auto">
        <div className="max-h-screen w-full max-w-4xl overflow-y-auto rounded-xl border border-border bg-background shadow-2xl">
          {content}
        </div>
      </div>
    );
  }

  return <div className="h-full w-full overflow-y-auto bg-background">{content}</div>;
};
