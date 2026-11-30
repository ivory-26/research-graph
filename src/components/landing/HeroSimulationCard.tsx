import { useMemo, useState } from 'react';
import NumberFlow, { NumberFlowGroup } from '@number-flow/react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { HERO_EXPERIMENT_SPEC_RUN_A, HERO_RECORDED_RUN_RESULT } from '../../../fixtures/hero-spec';
import { cn } from '../../lib/utils';
import { Bar } from '../dither-kit/bar';
import { BarChart } from '../dither-kit/bar-chart';
import { Grid } from '../dither-kit/grid';
import { ReferenceLine } from '../dither-kit/reference-line';
import { Tooltip as ChartTooltip } from '../dither-kit/tooltip';
import { XAxis } from '../dither-kit/x-axis';
import { YAxis } from '../dither-kit/y-axis';
import { Badge } from '../ui/badge';
import { RegistrationCrosshair } from '../ui/registration-crosshair';

type SimMode = 'impurity' | 'permutation';

interface SimulationRunSpec {
  id: string;
  tabTitle: string;
  paramExpr: string;
  rank: number;
  importance: number;
  shift: number;
  criterion: string;
  verdict: string;
  badgeVariant: 'brand' | 'success';
}

const { metrics, durationMs, environment } = HERO_RECORDED_RUN_RESULT;
const { parameters, network } = HERO_EXPERIMENT_SPEC_RUN_A;

const SIMULATION_RUNS: Record<SimMode, SimulationRunSpec> = {
  impurity: {
    id: 'run-a',
    tabTitle: 'Run A · Impurity',
    paramExpr: 'importance_method=impurity',
    rank: metrics.rank_impurity_noise_20,
    importance: metrics.noise_20_gini_importance,
    shift: 0,
    criterion: 'rank_impurity_noise_20 <= 5',
    verdict: 'MATCH · Bias reproduced',
    badgeVariant: 'brand',
  },
  permutation: {
    id: 'run-b',
    tabTitle: 'Run B · Permutation',
    paramExpr: 'importance_method=permutation',
    rank: metrics.rank_permutation_noise_20,
    importance: metrics.noise_20_perm_importance,
    shift: metrics.rank_permutation_noise_20 - metrics.rank_impurity_noise_20,
    criterion: 'rank_permutation_noise_20 > 5',
    verdict: 'MATCH · Bias eliminated',
    badgeVariant: 'success',
  },
};

const HERO_CHART_CONFIG = {
  rank: { label: `noise_20 Rank (# of ${metrics.n_features})`, color: 'orange' as const },
};

/**
 * Interactive claim proof plate backed by the recorded Strobl et al. (2007)
 * breast-w fixture (`fixtures/hero-spec.ts`), labelled explicitly as recorded.
 */
export function HeroSimulationCard() {
  const [selectedRun, setSelectedRun] = useState<SimMode>('permutation');
  const active = SIMULATION_RUNS[selectedRun];

  const chartData = useMemo(
    () => [
      {
        run: 'Run A · Impurity',
        rank: SIMULATION_RUNS.impurity.rank,
      },
      {
        run: 'Run B · Permutation',
        rank: SIMULATION_RUNS.permutation.rank,
      },
    ],
    [],
  );

  return (
    <div className="relative border border-border bg-card p-1.5 sm:p-2">
      <RegistrationCrosshair className="absolute -top-1 -left-1 z-20" />
      <RegistrationCrosshair className="absolute -top-1 -right-1 z-20" />
      <RegistrationCrosshair className="absolute -bottom-1 -left-1 z-20" />
      <RegistrationCrosshair className="absolute -bottom-1 -right-1 z-20" />

      <div className="bg-border-strong p-px chamfer-plate">
        <div className="bg-background chamfer-plate divide-y divide-border">
          {/* Specimen Provenance Header */}
          <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3.5 sm:px-5">
            <div className="min-w-0 space-y-1">
              <div className="font-mono text-xs text-muted-foreground">
                Recorded fixture · Strobl et al. (2007) breast-w (n={metrics.n_samples}, seed={environment.seeds[0]})
              </div>
              <h2 className="font-serif text-base sm:text-lg font-semibold tracking-tight text-foreground">
                High-Cardinality Noise Rank Counterfactual
              </h2>
            </div>

            <div className="inline-flex shrink-0 chamfer-stamp">
              <Badge variant={active.badgeVariant}>{active.verdict}</Badge>
            </div>
          </div>

          {/* Hairline-Divided Machined Mode Toggle */}
          <div
            role="tablist"
            aria-label="Select recorded simulation run"
            className="grid grid-cols-2 divide-x divide-border bg-secondary/40"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedRun === 'impurity'}
              onClick={() => setSelectedRun('impurity')}
              className={cn(
                'min-w-0 px-4 py-2.5 text-left border-b-2 transition-colors duration-150 ease-out cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                selectedRun === 'impurity'
                  ? 'bg-card text-foreground border-b-brand'
                  : 'text-muted-foreground border-b-transparent hover:text-foreground hover:bg-surface-hover',
              )}
            >
              <div className="font-mono text-xs font-semibold truncate">
                Run A: {SIMULATION_RUNS.impurity.paramExpr}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground truncate">
                Gini impurity importance
              </div>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={selectedRun === 'permutation'}
              onClick={() => setSelectedRun('permutation')}
              className={cn(
                'min-w-0 px-4 py-2.5 text-left border-b-2 transition-colors duration-150 ease-out cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                selectedRun === 'permutation'
                  ? 'bg-card text-foreground border-b-brand'
                  : 'text-muted-foreground border-b-transparent hover:text-foreground hover:bg-surface-hover',
              )}
            >
              <div className="font-mono text-xs font-semibold truncate">
                Run B: {SIMULATION_RUNS.permutation.paramExpr}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground truncate">
                Out-of-bag permutation
              </div>
            </button>
          </div>

          {/* Rolling NumberFlow Telemetry Strip */}
          <NumberFlowGroup>
            <div className="grid grid-cols-3 divide-x divide-border bg-card/60">
              <div className="min-w-0 px-3.5 py-3 sm:px-5">
                <div className="font-sans text-xs text-muted-foreground truncate">
                  noise_20 Rank
                </div>
                <div
                  className={cn(
                    'mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums',
                    selectedRun === 'impurity' ? 'text-brand' : 'text-status-ok',
                  )}
                >
                  #<NumberFlow value={active.rank} respectMotionPreference />
                  <span className="text-xs font-normal text-muted-foreground"> / {metrics.n_features}</span>
                </div>
              </div>

              <div className="min-w-0 px-3.5 py-3 sm:px-5">
                <div className="font-sans text-xs text-muted-foreground truncate">
                  Importance
                </div>
                <div className="mt-1 font-mono text-xl sm:text-2xl font-bold text-foreground tabular-nums">
                  <NumberFlow
                    value={active.importance}
                    format={{
                      signDisplay: 'exceptZero',
                      minimumFractionDigits: 3,
                      maximumFractionDigits: 3,
                    }}
                    respectMotionPreference
                  />
                </div>
              </div>

              <div className="min-w-0 px-3.5 py-3 sm:px-5">
                <div className="font-sans text-xs text-muted-foreground truncate">
                  Rank Shift
                </div>
                <div
                  className={cn(
                    'mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums',
                    selectedRun === 'permutation' ? 'text-status-ok' : 'text-muted-foreground',
                  )}
                >
                  <NumberFlow
                    value={active.shift}
                    format={{ signDisplay: 'exceptZero' }}
                    respectMotionPreference
                  />
                </div>
              </div>
            </div>
          </NumberFlowGroup>

          {/* Embedded DitherKit Chart directly in hairline cell */}
          <div className="px-4 py-3.5 sm:px-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-muted-foreground">
              <span>Higher rank clears bias threshold</span>
              <span>{String(parameters.n_estimators)} trees · breast-w</span>
            </div>
            <div className="h-40 w-full">
              <BarChart
                data={chartData}
                config={HERO_CHART_CONFIG}
                margins={{ top: 18, right: 12, bottom: 24, left: 28 }}
                className="h-40 w-full"
              >
                <Grid horizontal />
                <XAxis dataKey="run" />
                <YAxis tickCount={4} />
                <ReferenceLine
                  y={5}
                  label="Bias threshold (rank <= 5)"
                  labelAlign="left"
                  strokeDasharray="4 4"
                  className="stroke-brand/80"
                />
                <Bar dataKey="rank" variant="gradient" />
                <ChartTooltip labelKey="run" />
              </BarChart>
            </div>
          </div>

          {/* Verbatim Page-5 Anchor & Code Criterion */}
          <div className="px-4 py-3.5 sm:px-5 bg-secondary/30 space-y-3">
            <blockquote className="border-l-2 border-brand pl-3 font-sans text-xs sm:text-sm text-muted-foreground leading-relaxed">
              &ldquo;Like the selection frequencies for the randomForest function (cf. top row in
              Figure 1) the Gini importance shows a strong preference for variables with many
              categories and the continuous variable...&rdquo;
              <footer className="mt-1 font-mono text-xs text-foreground">
                Strobl et al. (2007), p. 5 · chunk chars 20155–20699
              </footer>
            </blockquote>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-border font-mono text-xs">
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <CheckCircle2 className="size-3.5 text-status-ok shrink-0" />
                <span>{active.criterion}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <ShieldCheck className="size-3.5 text-brand shrink-0" />
                <span>network: &apos;{network}&apos; · {durationMs}ms</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
