import { useState } from 'react';
import {
  Activity,
  GitCompare,
  LayoutDashboard,
  Network,
  ShieldCheck,
} from 'lucide-react';
import { Badge } from '../ui/badge';

interface ShowcaseItem {
  id: string;
  label: string;
  title: string;
  caption: string;
  tag: string;
  image: string;
  alt: string;
  icon: typeof Network;
}

const SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    id: 'graph',
    label: 'Evidence Graph',
    title: 'Interactive Citation Lineage & Memory Graph',
    caption:
      'Trace paper claims directly to page-locked evidence chunks, experiment methods, datasets, and code-computed outcomes on one unified React Flow canvas.',
    tag: 'Canvas · Provenance',
    image: '/assets/landing/graph-inspector.png',
    alt: 'ResearchGraph canvas with Strobl et al. 2007 lineage and docked verbatim quote EvidencePanel inspector',
    icon: Network,
  },
  {
    id: 'overview',
    label: 'Overview',
    title: 'Three-Second Verification Clarity',
    caption:
      'Monitor verified sources, evidence-backed claims, experiment composition via DitherKit charts, and recent runs without sifting through logs.',
    tag: 'Dashboard · NumberFlow',
    image: '/assets/landing/overview.png',
    alt: 'ResearchGraph Workspace Overview showing NumberFlow KPIs, DitherKit bar chart, and seeded artifacts',
    icon: LayoutDashboard,
  },
  {
    id: 'approval',
    label: 'Approval Gate',
    title: 'Human-in-the-Loop Execution Guardrail',
    caption:
      'Review network isolation policy, SHA-256 dataset pinning, and full entrypoint Python source code before granting execution permission.',
    tag: 'HITL · Safety',
    image: '/assets/landing/hitl-approval.png',
    alt: 'Human Approval Gate modal showing isolated sandbox policy, dataset pinning, and Python script source',
    icon: ShieldCheck,
  },
  {
    id: 'monitor',
    label: 'Agent Timeline',
    title: 'Live Per-Experiment SSE Telemetry',
    caption:
      'Inspect deterministic stage order from PDF ingestion through extraction, validation, planning, sandbox execution, and repair attempts.',
    tag: 'Streaming · SSE',
    image: '/assets/landing/agent-monitor.png',
    alt: 'Agent Monitor view displaying fixed pipeline stage ordering and recorded task specification',
    icon: Activity,
  },
  {
    id: 'compare',
    label: 'Run Comparison',
    title: 'Differential Run A vs Run B Analysis',
    caption:
      'Compare counterfactual parameter changes side-by-side with NumberFlow rank delta tracking and DitherKit feature rank charts.',
    tag: 'Differential · Verdict',
    image: '/assets/landing/comparison.png',
    alt: 'Run A vs Run B Comparison view comparing Gini impurity rank #4 to permutation rank #11',
    icon: GitCompare,
  },
];

/** Authentic multi-screen showcase built from real Phase 1-3 screenshots. */
export function ProductShowcase() {
  const [activeId, setActiveId] = useState<string>('graph');
  const current = SHOWCASE_ITEMS.find((item) => item.id === activeId) ?? SHOWCASE_ITEMS[0];

  return (
    <div className="space-y-6">
      {/* Selector Pills */}
      <div
        role="tablist"
        aria-label="Workspace product screenshots"
        className="flex flex-wrap items-center gap-2"
      >
        {SHOWCASE_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === current.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveId(item.id)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'border-brand bg-brand-muted text-foreground shadow-sm'
                  : 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-surface-hover'
              }`}
            >
              <Icon className={`size-3.5 ${isActive ? 'text-brand' : 'text-muted-foreground'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Showcase Frame */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary/40 px-5 py-3.5">
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-foreground">{current.title}</span>
              <Badge variant="brand">{current.tag}</Badge>
            </div>
            <p className="text-xs text-muted-foreground max-w-3xl">{current.caption}</p>
          </div>
          <span className="hidden sm:inline font-mono text-2xs text-muted-foreground">
            Captured build screenshot
          </span>
        </div>

        <div className="bg-background p-2 sm:p-4">
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <img
              src={current.image}
              alt={current.alt}
              width={1440}
              height={900}
              className="block w-full h-auto object-cover"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
