import { FileCheck2, LockKeyhole, ShieldAlert, Terminal } from 'lucide-react';

const STAGES = [
  {
    step: '01',
    title: 'Verbatim Quote Lock',
    desc: 'Every extracted claim binds to an exact PDF page and character offset slice so auditors verify provenance before code generation.',
    detail: 'CHUNK CHARS 20155-20699',
    icon: FileCheck2,
  },
  {
    step: '02',
    title: 'Human Approval Gate',
    desc: 'Every experiment script, SHA-256 dataset reference, and memory cap pauses for explicit researcher sign-off prior to execution.',
    detail: 'gateSeq · approve / reject',
    icon: ShieldAlert,
  },
  {
    step: '03',
    title: 'Offline E2B Sandbox',
    desc: 'Approved specs execute in a container with zero outbound network access, pinned scientific packages, and deterministic seeds.',
    detail: 'network: none · 1 vCPU',
    icon: LockKeyhole,
  },
  {
    step: '04',
    title: 'Code-Computed Verdict',
    desc: 'Structured assertions read /output/metrics.json directly—producing reproducible verdicts and downloadable Colab notebooks.',
    detail: 'metrics.json -> match',
    icon: Terminal,
  },
];

/** Custom schematic flow banner plus structured 4-stage verification pipeline. */
export function ArchitectureDiagram() {
  return (
    <div className="space-y-8">
      {/* Crisp Vector Signal Path Diagram */}
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 overflow-hidden">
        <svg
          viewBox="0 0 960 120"
          className="w-full h-auto hidden md:block"
          role="img"
          aria-label="Pipeline flow: Source Quote Lock to Human Approval Gate to Offline Sandbox to Code Verdict"
        >
          {/* Connecting rails */}
          <line
            x1="150"
            y1="60"
            x2="360"
            y2="60"
            stroke="var(--border-secondary)"
            strokeWidth="2"
            strokeDasharray="5 5"
          />
          <line
            x1="390"
            y1="60"
            x2="600"
            y2="60"
            stroke="var(--brand)"
            strokeWidth="2"
          />
          <line
            x1="630"
            y1="60"
            x2="840"
            y2="60"
            stroke="var(--status-ok)"
            strokeWidth="2"
          />

          {/* Stage Nodes */}
          <g transform="translate(20, 22)">
            <rect
              width="190"
              height="76"
              rx="12"
              fill="var(--background)"
              stroke="var(--border-secondary)"
              strokeWidth="1.5"
            />
            <text x="18" y="32" fill="var(--brand)" fontSize="11" fontFamily="Geist Mono, monospace">
              STAGE 01 · SOURCE
            </text>
            <text x="18" y="54" fill="var(--foreground)" fontSize="14" fontWeight="600">
              Quote Anchor Lock
            </text>
          </g>

          <g transform="translate(260, 22)">
            <rect
              width="190"
              height="76"
              rx="12"
              fill="var(--background)"
              stroke="var(--brand)"
              strokeWidth="1.5"
            />
            <text x="18" y="32" fill="var(--brand)" fontSize="11" fontFamily="Geist Mono, monospace">
              STAGE 02 · HITL
            </text>
            <text x="18" y="54" fill="var(--foreground)" fontSize="14" fontWeight="600">
              Human Approval Gate
            </text>
          </g>

          <g transform="translate(500, 22)">
            <rect
              width="190"
              height="76"
              rx="12"
              fill="var(--background)"
              stroke="var(--border-secondary)"
              strokeWidth="1.5"
            />
            <text x="18" y="32" fill="var(--muted-foreground)" fontSize="11" fontFamily="Geist Mono, monospace">
              STAGE 03 · E2B
            </text>
            <text x="18" y="54" fill="var(--foreground)" fontSize="14" fontWeight="600">
              Isolated Sandbox
            </text>
          </g>

          <g transform="translate(740, 22)">
            <rect
              width="200"
              height="76"
              rx="12"
              fill="var(--background)"
              stroke="var(--status-ok)"
              strokeWidth="1.5"
            />
            <text x="18" y="32" fill="var(--status-ok)" fontSize="11" fontFamily="Geist Mono, monospace">
              STAGE 04 · OUTPUT
            </text>
            <text x="18" y="54" fill="var(--foreground)" fontSize="14" fontWeight="600">
              Computed Verdict
            </text>
          </g>
        </svg>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-0 md:pt-6 md:border-t md:border-border/70">
          {STAGES.map((stage) => {
            const Icon = stage.icon;
            return (
              <div key={stage.step} className="space-y-2.5 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-secondary text-brand">
                    <Icon className="size-4" />
                  </span>
                  <span className="font-mono text-2xs text-muted-foreground">Step {stage.step}</span>
                </div>
                <h3 className="text-sm font-semibold text-foreground">{stage.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{stage.desc}</p>
                <div className="font-mono text-2xs text-brand/90 truncate">{stage.detail}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
