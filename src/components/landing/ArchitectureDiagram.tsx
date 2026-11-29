import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { FileCheck2, LockKeyhole, ShieldAlert, Terminal } from 'lucide-react';
import { cn } from '../../lib/utils';
import { RegistrationCrosshair } from '../ui/registration-crosshair';

type StageStep = '01' | '02' | '03' | '04';

interface StageSpec {
  step: StageStep;
  zone: string;
  title: string;
  desc: string;
  detail: string;
  icon: typeof FileCheck2;
}

const STAGES: StageSpec[] = [
  {
    step: '01',
    zone: 'Zone A · Trusted App',
    title: 'Verbatim Quote Lock',
    desc: 'Binds each extracted claim to an exact PDF page and character offset slice.',
    detail: 'p. 5 · chars 20155–20699',
    icon: FileCheck2,
  },
  {
    step: '02',
    zone: 'Zone A · Human Gate',
    title: 'Human Approval Gate',
    desc: 'Halts execution until you review the entrypoint script, dataset SHA-256, and caps.',
    detail: 'gateSeq · approve / reject',
    icon: ShieldAlert,
  },
  {
    step: '03',
    zone: 'Zone B · Untrusted MicroVM',
    title: 'Offline E2B Sandbox',
    desc: 'Runs pinned Python packages in an isolated container with zero outbound network.',
    detail: "network: 'none' · 1 vCPU",
    icon: LockKeyhole,
  },
  {
    step: '04',
    zone: 'Deterministic Grader',
    title: 'Code-Computed Verdict',
    desc: 'Evaluates assertions directly against /output/metrics.json outside the sandbox.',
    detail: '/output/metrics.json -> match',
    icon: Terminal,
  },
];

/**
 * Trust-boundary verification schematic separating Zone A (Trusted App & HITL Gate)
 * by a hard air-gap wall (`network: 'none'`) from Zone B (Untrusted E2B MicroVM)
 * and the external Deterministic Grader.
 */
export function ArchitectureDiagram() {
  const [activeStep, setActiveStep] = useState<StageStep>('02');
  const [mounted, setMounted] = useState(false);
  const prefersReducedMotion = Boolean(useReducedMotion());

  useEffect(() => {
    setMounted(true);
  }, []);

  const shouldAnimate = mounted && !prefersReducedMotion;

  const activeStage = STAGES.find((stage) => stage.step === activeStep) ?? STAGES[1];

  return (
    <div className="relative border border-border bg-card">
      <RegistrationCrosshair className="absolute -top-1 -left-1 z-20" />
      <RegistrationCrosshair className="absolute -top-1 -right-1 z-20" />
      <RegistrationCrosshair className="absolute -bottom-1 -left-1 z-20" />
      <RegistrationCrosshair className="absolute -bottom-1 -right-1 z-20" />

      {/* Schematic Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary/35 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
          <span className="text-foreground font-semibold">Trust-Boundary Schematic</span>
          <span className="text-border-strong">/</span>
          <span className="text-muted-foreground">
            Active node: {activeStage.step} · {activeStage.title}
          </span>
        </div>
        <div className="font-mono text-xs text-brand">
          Hard Air-Gap · network: &apos;none&apos;
        </div>
      </div>

      {/* Desktop / Tablet Bespoke Interactive Vector Schematic */}
      <div className="hidden md:block px-4 py-5 sm:px-6">
        <svg
          viewBox="0 0 960 206"
          className="w-full h-auto"
          role="region"
          aria-label="Trust-boundary schematic: Zone A Trusted Application and Human Gate separated by an air-gap wall from Zone B Untrusted E2B MicroVM and Deterministic Grading"
        >
          {/* Zone A Enclosure: Trusted App & Human Gate */}
          <rect
            x="16"
            y="14"
            width="436"
            height="176"
            fill="var(--background)"
            stroke="var(--border)"
            strokeWidth="1"
          />
          <text
            x="28"
            y="34"
            fill="var(--muted-foreground)"
            fontSize="10"
            fontFamily="var(--font-mono)"
            letterSpacing="0.06em"
          >
            Zone A · Trusted Application &amp; Human Gate
          </text>

          {/* Zone B Enclosure: Untrusted E2B MicroVM */}
          <rect
            x="498"
            y="14"
            width="216"
            height="176"
            fill="var(--background)"
            stroke="var(--border-secondary)"
            strokeWidth="1"
            strokeDasharray="6 3"
          />
          <text
            x="510"
            y="34"
            fill="var(--brand)"
            fontSize="10"
            fontFamily="var(--font-mono)"
            letterSpacing="0.06em"
          >
            Zone B · Untrusted E2B
          </text>

          {/* Air-Gap Boundary Wall & Stamp (painted above Zone A/B borders so badge never clips) */}
          <line
            x1="472"
            y1="10"
            x2="472"
            y2="196"
            stroke="var(--brand)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
          <line
            x1="478"
            y1="10"
            x2="478"
            y2="196"
            stroke="var(--border-secondary)"
            strokeWidth="1"
          />
          <rect
            x="426"
            y="164"
            width="98"
            height="22"
            fill="var(--card)"
            stroke="var(--brand)"
            strokeWidth="1"
          />
          <text
            x="475"
            y="178"
            textAnchor="middle"
            fill="var(--brand)"
            fontSize="9"
            fontFamily="var(--font-mono)"
            fontWeight="600"
          >
            network: &apos;none&apos;
          </text>

          {/* Deterministic Grading Enclosure */}
          <rect
            x="730"
            y="14"
            width="214"
            height="176"
            fill="var(--background)"
            stroke="var(--border)"
            strokeWidth="1"
          />
          <text
            x="742"
            y="34"
            fill="var(--status-ok)"
            fontSize="10"
            fontFamily="var(--font-mono)"
            letterSpacing="0.06em"
          >
            Deterministic Grading
          </text>

          {/* Connecting Signal Bus Wires */}
          <line
            x1="210"
            y1="104"
            x2="254"
            y2="104"
            stroke="var(--border-secondary)"
            strokeWidth="1.5"
          />
          <polygon points="250,100 256,104 250,108" fill="var(--border-secondary)" />

          {/* Approved Spec Crossing Air-Gap via gateSeq */}
          <line
            x1="440"
            y1="104"
            x2="512"
            y2="104"
            stroke="var(--brand)"
            strokeWidth="1.5"
          />
          <polygon points="508,100 514,104 508,108" fill="var(--brand)" />
          <text
            x="475"
            y="94"
            textAnchor="middle"
            fill="var(--foreground)"
            fontSize="9"
            fontFamily="var(--font-mono)"
          >
            gateSeq
          </text>

          {/* Sandbox /output/metrics.json to Grader */}
          <line
            x1="700"
            y1="104"
            x2="742"
            y2="104"
            stroke="var(--status-ok)"
            strokeWidth="1.5"
          />
          <polygon points="738,100 744,104 738,108" fill="var(--status-ok)" />

          {/* Compositor-safe Packet Ticks gated by mount + prefers-reduced-motion */}
          {shouldAnimate && (
            <>
              <motion.circle
                cx={0}
                cy={104}
                r={3}
                fill="var(--foreground)"
                initial={{ x: 212, opacity: 0 }}
                animate={{ x: [212, 250], opacity: [0, 1, 0] }}
                transition={{
                  duration: 1.5,
                  repeat: Number.POSITIVE_INFINITY,
                  repeatDelay: 1.4,
                  ease: 'linear',
                }}
              />
              <motion.circle
                cx={0}
                cy={104}
                r={3}
                fill="var(--brand)"
                initial={{ x: 444, opacity: 0 }}
                animate={{ x: [444, 510], opacity: [0, 1, 0] }}
                transition={{
                  duration: 1.6,
                  delay: 0.7,
                  repeat: Number.POSITIVE_INFINITY,
                  repeatDelay: 1.3,
                  ease: 'linear',
                }}
              />
              <motion.circle
                cx={0}
                cy={104}
                r={3}
                fill="var(--status-ok)"
                initial={{ x: 702, opacity: 0 }}
                animate={{ x: [702, 738], opacity: [0, 1, 0] }}
                transition={{
                  duration: 1.4,
                  delay: 1.4,
                  repeat: Number.POSITIVE_INFINITY,
                  repeatDelay: 1.5,
                  ease: 'linear',
                }}
              />
            </>
          )}

          {/* Stage 01 Node */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={activeStep === '01'}
            aria-label="Stage 01: Verbatim Quote Lock"
            onClick={() => setActiveStep('01')}
            onMouseEnter={() => setActiveStep('01')}
            onFocus={() => setActiveStep('01')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setActiveStep('01');
              }
            }}
            className="cursor-pointer outline-none"
          >
            <rect
              x="28"
              y="56"
              width="182"
              height="96"
              fill="var(--card)"
              stroke={activeStep === '01' ? 'var(--brand)' : 'var(--border-secondary)'}
              strokeWidth={activeStep === '01' ? '1.75' : '1'}
            />
            <text
              x="42"
              y="80"
              fill={activeStep === '01' ? 'var(--brand)' : 'var(--muted-foreground)'}
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              01 · Source Slice
            </text>
            <text
              x="42"
              y="104"
              fill="var(--foreground)"
              fontSize="13"
              fontWeight="600"
              fontFamily="var(--font-sans)"
            >
              Quote Lock
            </text>
            <text
              x="42"
              y="128"
              fill="var(--muted-foreground)"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              chars 20155–20699
            </text>
          </g>

          {/* Stage 02 Node */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={activeStep === '02'}
            aria-label="Stage 02: Human Approval Gate"
            onClick={() => setActiveStep('02')}
            onMouseEnter={() => setActiveStep('02')}
            onFocus={() => setActiveStep('02')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setActiveStep('02');
              }
            }}
            className="cursor-pointer outline-none"
          >
            <rect
              x="256"
              y="56"
              width="184"
              height="96"
              fill="var(--card)"
              stroke={activeStep === '02' ? 'var(--brand)' : 'var(--border-secondary)'}
              strokeWidth={activeStep === '02' ? '1.75' : '1'}
            />
            <text
              x="270"
              y="80"
              fill="var(--brand)"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              02 · HITL Gate
            </text>
            <text
              x="270"
              y="104"
              fill="var(--foreground)"
              fontSize="13"
              fontWeight="600"
              fontFamily="var(--font-sans)"
            >
              Human Approval
            </text>
            <text
              x="270"
              y="128"
              fill="var(--muted-foreground)"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              SHA-256 + code sign-off
            </text>
          </g>

          {/* Stage 03 Node */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={activeStep === '03'}
            aria-label="Stage 03: Offline E2B Sandbox"
            onClick={() => setActiveStep('03')}
            onMouseEnter={() => setActiveStep('03')}
            onFocus={() => setActiveStep('03')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setActiveStep('03');
              }
            }}
            className="cursor-pointer outline-none"
          >
            <rect
              x="514"
              y="56"
              width="186"
              height="96"
              fill="var(--card)"
              stroke={activeStep === '03' ? 'var(--brand)' : 'var(--border-secondary)'}
              strokeWidth={activeStep === '03' ? '1.75' : '1'}
            />
            <text
              x="528"
              y="80"
              fill={activeStep === '03' ? 'var(--brand)' : 'var(--muted-foreground)'}
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              03 · MicroVM
            </text>
            <text
              x="528"
              y="104"
              fill="var(--foreground)"
              fontSize="13"
              fontWeight="600"
              fontFamily="var(--font-sans)"
            >
              Offline Sandbox
            </text>
            <text
              x="528"
              y="128"
              fill="var(--muted-foreground)"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              1 vCPU · 2048MB RAM
            </text>
          </g>

          {/* Stage 04 Node */}
          <g
            role="button"
            tabIndex={0}
            aria-pressed={activeStep === '04'}
            aria-label="Stage 04: Deterministic Metrics Verdict"
            onClick={() => setActiveStep('04')}
            onMouseEnter={() => setActiveStep('04')}
            onFocus={() => setActiveStep('04')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setActiveStep('04');
              }
            }}
            className="cursor-pointer outline-none"
          >
            <rect
              x="744"
              y="56"
              width="186"
              height="96"
              fill="var(--card)"
              stroke={activeStep === '04' ? 'var(--status-ok)' : 'var(--border-secondary)'}
              strokeWidth={activeStep === '04' ? '1.75' : '1'}
            />
            <text
              x="758"
              y="80"
              fill="var(--status-ok)"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              04 · Assertion
            </text>
            <text
              x="758"
              y="104"
              fill="var(--foreground)"
              fontSize="13"
              fontWeight="600"
              fontFamily="var(--font-sans)"
            >
              Metrics Verdict
            </text>
            <text
              x="758"
              y="128"
              fill="var(--muted-foreground)"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              /output/metrics.json
            </text>
          </g>
        </svg>
      </div>

      {/* Compact Mobile Trust-Boundary Summary Strip */}
      <div className="md:hidden grid grid-cols-3 divide-x divide-border border-b border-border bg-background/60 font-mono text-xs">
        <div className="px-3 py-2">
          <div className="text-muted-foreground">Zone A</div>
          <div className="text-foreground font-medium">Trusted Gate</div>
        </div>
        <div className="px-3 py-2">
          <div className="text-brand">Air-Gap</div>
          <div className="text-foreground font-medium">network: &apos;none&apos;</div>
        </div>
        <div className="px-3 py-2">
          <div className="text-status-ok">Zone B</div>
          <div className="text-foreground font-medium">E2B + Grader</div>
        </div>
      </div>

      {/* 4-Column Hairline-Divided Specification Ledger */}
      <div className="grid grid-cols-1 md:grid-cols-4 border-t border-border divide-y md:divide-y-0 md:divide-x divide-border">
        {STAGES.map((stage) => {
          const Icon = stage.icon;
          const isActive = activeStep === stage.step;
          return (
            <button
              key={stage.step}
              type="button"
              onClick={() => setActiveStep(stage.step)}
              onMouseEnter={() => setActiveStep(stage.step)}
              onFocus={() => setActiveStep(stage.step)}
              aria-pressed={isActive}
              className={cn(
                'min-w-0 p-4 sm:p-5 text-left transition-colors duration-150 ease-out cursor-pointer outline-none border-t-2 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                isActive
                  ? 'bg-secondary/45 border-t-brand'
                  : 'bg-transparent border-t-transparent hover:bg-surface-hover',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-muted-foreground">{stage.zone}</span>
                <Icon
                  className={cn(
                    'size-4 shrink-0',
                    isActive ? 'text-brand' : 'text-muted-foreground',
                  )}
                />
              </div>

              <div className="mt-2.5 flex items-baseline gap-2">
                <span className="font-mono text-xs text-brand font-semibold">{stage.step}</span>
                <h3 className="font-sans text-sm font-semibold text-foreground">
                  {stage.title}
                </h3>
              </div>

              <p className="mt-1.5 font-sans text-xs text-muted-foreground leading-relaxed">
                {stage.desc}
              </p>

              <div className="mt-3 font-mono text-xs text-foreground/90 truncate">
                {stage.detail}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
