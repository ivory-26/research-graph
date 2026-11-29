import { useState, useMemo } from 'react';
import NumberFlow, { NumberFlowGroup } from '@number-flow/react';
import { BarChart3, CheckCircle2, Quote, ShieldCheck } from 'lucide-react';
import { Badge } from '../ui/badge';
import { BarChart } from '../dither-kit/bar-chart';
import { Bar } from '../dither-kit/bar';
import { Grid } from '../dither-kit/grid';
import { XAxis } from '../dither-kit/x-axis';
import { YAxis } from '../dither-kit/y-axis';
import { Tooltip as ChartTooltip } from '../dither-kit/tooltip';

type SimMode = 'impurity' | 'permutation';

const SIMULATION_RUNS: Record<
  SimMode,
  {
    id: string;
    label: string;
    method: string;
    rank: number;
    importance: number;
    criterion: string;
    verdict: string;
    summary: string;
  }
> = {
  impurity: {
    id: 'run-a',
    label: 'Run A · Impurity',
    method: 'Gini impurity importance',
    rank: 4,
    importance: 0.082,
    criterion: 'rank_impurity_noise_20 <= 5',
    verdict: 'MATCH · Bias reproduced',
    summary:
      '20-level uninformative noise_20 rises to Rank #4 out of 12 features, outranking genuine predictors.',
  },
  permutation: {
    id: 'run-b',
    label: 'Run B · Permutation',
    method: 'Out-of-bag permutation importance',
    rank: 11,
    importance: -0.019,
    criterion: 'rank_permutation_noise_20 > 5',
    verdict: 'MATCH · Bias eliminated',
    summary:
      'Evaluating accuracy drop under permutation demotes noise_20 down 7 places to Rank #11.',
  },
};

const HERO_CHART_CONFIG = {
  rank: { label: 'noise_20 Rank (# of 12)', color: 'orange' as const },
};

/**
 * Interactive preview backed by the recorded Strobl et al. (2007) breast-w
 * simulation fixture (`fixtures/hero-spec.ts`), labelled explicitly as recorded.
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
    <div className="rounded-2xl border border-border bg-card/95 p-5 sm:p-6 shadow-2xl backdrop-blur-md space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <BarChart3 className="size-4 text-brand shrink-0" />
            <span className="text-xs font-mono text-muted-foreground truncate">
              Recorded fixture · Strobl et al. (2007) breast-w
            </span>
          </div>
          <h2 className="text-sm font-semibold text-foreground">
            Interactive Claim Verification Preview
          </h2>
        </div>
        <Badge variant="success">{active.verdict}</Badge>
      </div>

      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="Select simulation experiment run"
        className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-secondary/70 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedRun === 'impurity'}
          onClick={() => setSelectedRun('impurity')}
          className={`rounded-lg px-3 py-2 text-left transition-colors cursor-pointer ${
            selectedRun === 'impurity'
              ? 'bg-card text-foreground shadow-sm border border-brand/40'
              : 'text-muted-foreground hover:text-foreground border border-transparent'
          }`}
        >
          <div className="text-xs font-mono font-semibold">Run A · Gini</div>
          <div className="text-2xs text-muted-foreground truncate">importance_method=impurity</div>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={selectedRun === 'permutation'}
          onClick={() => setSelectedRun('permutation')}
          className={`rounded-lg px-3 py-2 text-left transition-colors cursor-pointer ${
            selectedRun === 'permutation'
              ? 'bg-card text-foreground shadow-sm border border-brand/40'
              : 'text-muted-foreground hover:text-foreground border border-transparent'
          }`}
        >
          <div className="text-xs font-mono font-semibold">Run B · Permutation</div>
          <div className="text-2xs text-muted-foreground truncate">
            importance_method=permutation
          </div>
        </button>
      </div>

      {/* NumberFlow Readout Strip */}
      <NumberFlowGroup>
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="rounded-xl border border-border bg-background/70 p-3 min-w-0">
            <div className="text-2xs font-sans font-medium text-muted-foreground truncate">
              Feature Rank
            </div>
            <div className="mt-1 font-mono text-lg sm:text-2xl font-bold text-brand tabular-nums">
              #<NumberFlow value={active.rank} respectMotionPreference />
              <span className="text-xs font-normal text-muted-foreground"> / 12</span>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background/70 p-3 min-w-0">
            <div className="text-2xs font-sans font-medium text-muted-foreground truncate">
              Importance
            </div>
            <div className="mt-1 font-mono text-lg sm:text-2xl font-bold text-foreground tabular-nums">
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

          <div className="rounded-xl border border-border bg-background/70 p-3 min-w-0">
            <div className="text-2xs font-sans font-medium text-muted-foreground truncate">
              Rank Shift
            </div>
            <div className="mt-1 font-mono text-lg sm:text-2xl font-bold text-status-ok tabular-nums">
              {selectedRun === 'permutation' ? '+' : ''}
              <NumberFlow
                value={selectedRun === 'permutation' ? 7 : 0}
                respectMotionPreference
              />
            </div>
          </div>
        </div>
      </NumberFlowGroup>

      {/* DitherKit Chart */}
      <div className="rounded-xl border border-border bg-background/50 p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-2xs font-mono text-muted-foreground">
          <span>Higher rank number = lower spurious noise preference</span>
          <span>n=120 · seed 42</span>
        </div>
        <div className="h-36 w-full">
          <BarChart
            data={chartData}
            config={HERO_CHART_CONFIG}
            margins={{ top: 14, right: 12, bottom: 22, left: 28 }}
            className="h-36 w-full"
          >
            <Grid horizontal />
            <XAxis dataKey="run" />
            <YAxis tickCount={4} />
            <Bar dataKey="rank" variant="gradient" />
            <ChartTooltip labelKey="run" />
          </BarChart>
        </div>
      </div>

      {/* Verbatim Grounding & Deterministic Check */}
      <div className="rounded-xl border border-border/80 bg-secondary/40 p-3.5 space-y-2">
        <div className="flex items-start gap-2.5 text-xs text-muted-foreground">
          <Quote className="size-3.5 text-brand shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            &ldquo;Gini importance shows a strong preference for variables with many
            categories.&rdquo;
            <span className="ml-1.5 font-mono text-2xs text-foreground">
              — Strobl 2007, p. 5
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/70 text-2xs font-mono">
          <span className="inline-flex items-center gap-1.5 text-foreground">
            <CheckCircle2 className="size-3 text-status-ok shrink-0" />
            <span>{active.criterion}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <ShieldCheck className="size-3 text-brand shrink-0" />
            <span>network=none</span>
          </span>
        </div>
      </div>
    </div>
  );
}
