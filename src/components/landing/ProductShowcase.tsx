import { useState } from 'react';
import { DEMO_STRATEGIES } from '../../data/demoWorkspace';
import { Badge } from '../ui/badge';
import { RegistrationCrosshair } from '../ui/registration-crosshair';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';

interface SpecimenAnnotation {
  label: string;
  value: string;
}

interface ShowcaseItem {
  id: string;
  number: string;
  tabLabel: string;
  title: string;
  caption: string;
  stamp: string;
  image: string;
  alt: string;
  annotations: [SpecimenAnnotation, SpecimenAnnotation, SpecimenAnnotation];
}

const fixtureAttempts = DEMO_STRATEGIES.reduce((sum, strategy) => sum + strategy.attempts, 0);
const fixtureLatencies = DEMO_STRATEGIES.map((strategy) => strategy.avgLatencyMs);
const fixtureMeanSeconds = fixtureLatencies.reduce((sum, latency) => sum + latency, 0)
  / fixtureLatencies.length / 1000;
const taskLedger = fixtureLatencies.length
  ? `${fixtureAttempts} tasks · ${fixtureMeanSeconds.toFixed(1)}s recorded mean per strategy`
  : 'No recorded tasks';

const SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    id: 'graph',
    number: '01',
    tabLabel: '01 · Evidence Graph',
    title: 'Citation Lineage & Verbatim Quote Inspector',
    caption:
      'Trace extracted claims back to page-sliced verbatim excerpts, dataset adaptations, and counterfactual experiment nodes on one canvas.',
    stamp: 'Canvas · Provenance',
    image: '/assets/landing/graph-inspector.png',
    alt: 'ResearchGraph canvas showing Strobl et al. 2007 lineage and docked verbatim quote inspector at page 5 chars 20155 to 20699',
    annotations: [
      { label: 'Page Slice Anchor', value: 'Page 5 · chars 20155–20699' },
      { label: 'Graph Topology', value: '3 sources -> 1 claim -> 2 runs' },
      { label: 'Audit State', value: 'Verbatim excerpt accepted' },
    ],
  },
  {
    id: 'overview',
    number: '02',
    tabLabel: '02 · Overview',
    title: 'Workspace Telemetry & Fixture Composition',
    caption:
      'Survey source count, evidence-backed claims, and node breakdown at a glance with NumberFlow readouts and DitherKit bars.',
    stamp: 'Overview · DitherKit',
    image: '/assets/landing/overview.png',
    alt: 'ResearchGraph Workspace Overview showing NumberFlow KPIs, DitherKit bar chart, and seeded artifacts',
    annotations: [
      { label: 'KPI Readout', value: '03 sources · 01 claim · 02 runs' },
      { label: 'Composition Plot', value: 'Ordered-dither bar readout' },
      { label: 'Lineage Source', value: 'fixtures/workspace.json' },
    ],
  },
  {
    id: 'approval',
    number: '03',
    tabLabel: '03 · Approval Gate',
    title: 'Human-in-the-Loop Execution Guardrail',
    caption:
      'Execution pauses at gateSeq so you inspect network isolation, SHA-256 dataset pinning, and full Python source before running.',
    stamp: 'HITL · gateSeq',
    image: '/assets/landing/hitl-approval.png',
    alt: 'Human Approval Gate modal displaying network none policy, 1 vCPU 2048MB RAM limit, and Python main.py source',
    annotations: [
      { label: 'Approval Boundary', value: 'gateSeq pause prior to run' },
      { label: 'Sandbox Policy', value: 'network: none · 1 vCPU · 2048MB' },
      { label: 'Code Review', value: 'Full Python main.py visible' },
    ],
  },
  {
    id: 'monitor',
    number: '04',
    tabLabel: '04 · Agent Timeline',
    title: 'Deterministic Pipeline Stage Telemetry',
    caption:
      'Follow fixed execution stages from PDF ingestion through extraction, verbatim validation, planning, and sandbox execution.',
    stamp: 'Pipeline · SSE',
    image: '/assets/landing/agent-monitor.png',
    alt: 'Agent Monitor view displaying fixed pipeline stage ordering and recorded extract_claims task specification',
    annotations: [
      { label: 'Stage Order', value: 'Ingest -> Extract -> Validate -> Run' },
      { label: 'Task Ledger', value: taskLedger },
      { label: 'Task Payload', value: 'extract_claims spec inspected' },
    ],
  },
  {
    id: 'compare',
    number: '05',
    tabLabel: '05 · Run Comparison',
    title: 'Counterfactual Run A vs Run B Analysis',
    caption:
      'Isolate single-parameter interventions side-by-side with ordered-dither feature rank charts and deterministic criterion checks.',
    stamp: 'Delta · Verdict',
    image: '/assets/landing/comparison.png',
    alt: 'Run A vs Run B Comparison view showing Gini impurity rank #4 shifting to permutation rank #11 with +7 delta',
    annotations: [
      { label: 'Parameter Diff', value: 'impurity -> permutation' },
      { label: 'Ordered-Dither Shift', value: 'Rank #4 -> Rank #11 (+7)' },
      { label: 'Assertions', value: 'rank <= 5 vs rank > 5' },
    ],
  },
];

/** Numbered editorial specimen showcase using architectural underline tabs. */
export function ProductShowcase() {
  const [activeId, setActiveId] = useState<string>('graph');

  return (
    <Tabs value={activeId} onValueChange={setActiveId}>
      <div className="w-full overflow-x-auto">
        <TabsList aria-label="Workspace specimen screenshots">
          {SHOWCASE_ITEMS.map((item) => (
            <TabsTrigger key={item.id} value={item.id}>
              <span className="font-mono text-xs">{item.tabLabel}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </div>

      {SHOWCASE_ITEMS.map((item) => (
        <TabsContent key={item.id} value={item.id}>
          <div className="relative border border-border bg-card">
            <RegistrationCrosshair className="absolute -top-1 -left-1 z-20" />
            <RegistrationCrosshair className="absolute -top-1 -right-1 z-20" />
            <RegistrationCrosshair className="absolute -bottom-1 -left-1 z-20" />
            <RegistrationCrosshair className="absolute -bottom-1 -right-1 z-20" />

            {/* Specimen Metadata Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border bg-secondary/35 px-4 py-3.5 sm:px-5">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-xs font-semibold text-brand">
                    Specimen {item.number} / 05
                  </span>
                  <h3 className="font-serif text-base sm:text-lg font-semibold tracking-tight text-foreground">
                    {item.title}
                  </h3>
                </div>
                <p className="font-sans text-xs sm:text-sm text-muted-foreground max-w-3xl leading-relaxed">
                  {item.caption}
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <span className="hidden sm:inline font-mono text-xs text-muted-foreground">
                  1440×900 · Build capture
                </span>
                <Badge variant="outline">{item.stamp}</Badge>
              </div>
            </div>

            {/* Sharp Specimen Image Frame */}
            <div className="bg-background/70 p-2 sm:p-4">
              <div className="overflow-hidden rounded-specimen border border-border bg-card">
                <img
                  src={item.image}
                  alt={item.alt}
                  width={1440}
                  height={900}
                  className="block w-full h-auto object-cover"
                />
              </div>
            </div>

            {/* Specimen Telemetry Annotations */}
            <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-border bg-secondary/20 divide-y sm:divide-y-0 sm:divide-x divide-border">
              {item.annotations.map((note) => (
                <div key={note.label} className="min-w-0 px-4 py-2.5 sm:px-5">
                  <div className="font-sans text-xs text-muted-foreground">{note.label}</div>
                  <div className="mt-0.5 font-mono text-xs text-foreground truncate">
                    {note.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>
      ))}
    </Tabs>
  );
}
