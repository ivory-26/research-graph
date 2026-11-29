import React, { useState } from 'react';
import { HERO_EXPERIMENT_SPEC_RUN_A } from '../../../fixtures/hero-spec';
import type { ExperimentSpec } from '../../shared/types';
import {
  ShieldCheck,
  Cpu,
  HardDrive,
  WifiOff,
  X,
  AlertCircle,
  Play,
  CornerDownLeft,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { RegistrationCrosshair } from '../ui/registration-crosshair';
import HoldButton from '../react-bits/HoldButton';

interface ApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApprove: (experimentId: string, gateSeq: number) => void;
  onReject: (experimentId: string, gateSeq: number) => void;
  onStartStream?: (experimentId: string) => void;
  experimentId?: string | null;
  gateSeq?: number | null;
  spec?: ExperimentSpec | null;
  /**
   * Set when this gate is a repaired-script candidate rather than the initial
   * plan. The parent run is the failed attempt the candidate was chained from.
   */
  repair?: { parentRunId: string; attempt?: number | null } | null;
  errorMessage?: string | null;
  isSubmitting?: boolean;
  isStreaming?: boolean;
}

export const ApprovalModal: React.FC<ApprovalModalProps> = ({
  isOpen,
  onClose,
  onApprove,
  onReject,
  onStartStream,
  experimentId,
  gateSeq,
  spec: liveSpec,
  repair = null,
  errorMessage,
  isSubmitting = false,
  isStreaming = false,
}) => {
  const [inputExperimentId, setInputExperimentId] = useState('');
  const [uuidError, setUuidError] = useState<string | null>(null);
  const [tapHint, setTapHint] = useState<string | null>(null);

  if (!isOpen) return null;

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const hasLiveGate = Boolean(experimentId && gateSeq != null && gateSeq > 0 && liveSpec);
  const spec = liveSpec ?? HERO_EXPERIMENT_SPEC_RUN_A;
  const primaryDataset = spec.datasets[0];
  const datasetSourceLabel = (() => {
    const url = primaryDataset?.url;
    if (!url) return null;
    if (/openml/i.test(url)) return 'OpenML';
    try {
      return new URL(url).hostname;
    } catch {
      return 'remote';
    }
  })();
  const criteriaText = spec.criteria.checks
    .map((c) => `${c.metric} ${c.op === 'lte' ? '≤' : c.op === 'gt' ? '>' : c.op} ${c.value}`)
    .join(' & ');

  const entrypointScript = (() => {
    const pyToken = spec.entrypoint.trim().split(/\s+/).find((t) => t.endsWith('.py'));
    if (pyToken && spec.files[pyToken] !== undefined) return spec.files[pyToken];
    if (spec.files['main.py'] !== undefined) return spec.files['main.py'];
    const firstPy = Object.keys(spec.files).find((k) => k.endsWith('.py'));
    return firstPy ? spec.files[firstPy] : '';
  })();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Human Approval Gate"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-md animate-fade-in"
    >
      <div className="relative flex max-h-screen w-full max-w-3xl flex-col rounded-specimen border border-border bg-card text-card-foreground shadow-2xl">
        <RegistrationCrosshair className="absolute -top-1 -left-1 z-10" />
        <RegistrationCrosshair className="absolute -top-1 -right-1 z-10" />
        <RegistrationCrosshair className="absolute -bottom-1 -left-1 z-10" />
        <RegistrationCrosshair className="absolute -bottom-1 -right-1 z-10" />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border p-5">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-specimen border border-brand/35 bg-brand-muted text-brand">
              <ShieldCheck className="size-5" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-xl font-semibold tracking-tight text-foreground">
                  Human Approval Gate: Experiment Plan
                </h2>
                <Badge variant={hasLiveGate ? (repair ? 'warning' : 'brand') : 'outline'}>
                  {hasLiveGate
                    ? repair
                      ? 'REPAIR APPROVAL'
                      : 'AWAIT_APPROVAL'
                    : 'FIXTURE PREVIEW · NO LIVE GATE'}
                </Badge>
              </div>
              <p className="text-xs font-mono text-muted-foreground tabular-nums">
                {hasLiveGate ? (
                  <>
                    Experiment: <span className="text-brand font-semibold">{experimentId}</span> ·
                    Gate #{gateSeq} · Python sandbox specification
                  </>
                ) : (
                  'Showing HERO_EXPERIMENT_SPEC_RUN_A fixture preview. Open a pipeline stream for a live gate.'
                )}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close modal">
            <X className="size-4" />
          </Button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-specimen border border-destructive/40 bg-destructive/10 p-3 text-xs font-mono text-destructive"
            >
              <AlertCircle className="size-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {hasLiveGate && repair && (
            <div className="flex items-start gap-2.5 rounded-specimen border border-status-warn/40 border-l-4 border-l-status-warn bg-status-warn/10 p-3.5 text-xs font-mono text-foreground">
              <AlertCircle className="size-4 text-status-warn shrink-0 mt-0.5" />
              <span>
                Repair candidate for failed run{' '}
                <span className="font-semibold text-status-warn">{repair.parentRunId}</span>
                {typeof repair.attempt === 'number' ? ` · next attempt ${repair.attempt}` : ''}.
                {' '}Only import, column-name and dataset-path edits auto-approve; script changes
                require human authorization.
              </span>
            </div>
          )}

          {!hasLiveGate && onStartStream && (
            <div className="rounded-specimen border border-border bg-secondary/30 p-3.5 space-y-2 text-xs font-mono">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="approval-experiment-uuid"
                  name="experimentUuid"
                  aria-label="Experiment UUID"
                  type="text"
                  value={inputExperimentId}
                  onChange={(e) => {
                    setInputExperimentId(e.target.value);
                    setUuidError(null);
                  }}
                  placeholder="Enter experiment UUID to stream..."
                  className="flex-1 min-w-52 rounded-machined border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20 focus:outline-none"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={!inputExperimentId.trim() || isStreaming}
                  onClick={() => {
                    const trimmed = inputExperimentId.trim();
                    if (!UUID_RE.test(trimmed)) {
                      setUuidError('Experiment ID must be a valid UUID.');
                      return;
                    }
                    setUuidError(null);
                    onStartStream(trimmed);
                  }}
                >
                  <Play className="size-3 fill-current" />
                  <span>{isStreaming ? 'Streaming...' : 'Open Pipeline Stream'}</span>
                </Button>
              </div>
              {uuidError && <div className="text-xs text-destructive">{uuidError}</div>}
            </div>
          )}

          {/* Hairline Isolation & Compute Boundary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 border border-border rounded-specimen divide-y sm:divide-y-0 sm:divide-x divide-border bg-secondary/25">
            <div className="p-3.5 flex items-center gap-3">
              <WifiOff className="size-5 text-brand shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-mono uppercase tracking-wider text-brand">
                  Network Policy
                </div>
                <div className="font-mono text-xs font-semibold text-foreground truncate">
                  {spec.network} (isolated)
                </div>
              </div>
            </div>

            <div className="p-3.5 flex items-center gap-3">
              <Cpu className="size-5 text-foreground shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Compute Limit
                </div>
                <div className="font-mono text-xs font-semibold text-foreground truncate tabular-nums">
                  {spec.cpuCount} vCPU · {spec.memoryMb}MB RAM
                </div>
              </div>
            </div>

            <div className="p-3.5 flex items-center gap-3">
              <HardDrive className="size-5 text-foreground shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Dataset Mode
                </div>
                <div className="font-mono text-xs font-semibold text-foreground truncate">
                  {spec.mode}
                  {datasetSourceLabel ? ` (${datasetSourceLabel})` : ''}
                </div>
              </div>
            </div>
          </div>

          {/* Dataset Lock & Spec Table */}
          <div className="border border-border rounded-specimen divide-y divide-border bg-secondary/20 text-xs font-mono">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <span className="uppercase tracking-wider text-muted-foreground">
                Dataset Reference
              </span>
              <span className="font-semibold text-foreground">
                {primaryDataset?.name} ({primaryDataset?.path})
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <span className="uppercase tracking-wider text-muted-foreground">
                Dataset Source
              </span>
              <span className="text-brand truncate max-w-md">{primaryDataset?.url}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <span className="uppercase tracking-wider text-muted-foreground">Dataset Size</span>
              <span className="text-foreground tabular-nums">
                {primaryDataset?.bytes != null ? `${primaryDataset.bytes} bytes` : 'unknown until fetched'}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <span className="uppercase tracking-wider text-muted-foreground">
                Target Assertions
              </span>
              <span className="text-foreground">{criteriaText}</span>
            </div>
          </div>

          {/* Generated Code Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Entrypoint: {spec.entrypoint}
              </span>
              <Badge variant="outline">Timeout = {spec.timeoutSeconds}s</Badge>
            </div>
            <pre className="max-h-60 overflow-y-auto rounded-specimen border border-border bg-background p-4 font-mono text-xs text-foreground leading-relaxed">
              <code>{entrypointScript}</code>
            </pre>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-secondary/30 p-4">
          <div className="text-xs font-mono text-muted-foreground">
            {tapHint ? (
              <span className="text-brand">{tapHint}</span>
            ) : hasLiveGate ? (
              <span>Hold 0.8s to authorize offline sandbox execution.</span>
            ) : (
              <span>Open a live pipeline stream to decide gates.</span>
            )}
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            {hasLiveGate ? (
              <>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() =>
                    experimentId && gateSeq != null && onReject(experimentId, gateSeq)
                  }
                  disabled={isSubmitting}
                >
                  Reject &amp; Cancel Pipeline
                </Button>
                <HoldButton
                  size="sm"
                  holdTime={850}
                  releaseTime={200}
                  radius={3}
                  backgroundColor="var(--secondary)"
                  fillColor="var(--primary)"
                  textColor="var(--foreground)"
                  fillTextColor="var(--primary-foreground)"
                  disabled={isSubmitting}
                  doneLabel="Authorized"
                  onHold={() => {
                    setTapHint(null);
                    if (experimentId && gateSeq != null) onApprove(experimentId, gateSeq);
                  }}
                  onTap={() =>
                    setTapHint('Press & hold 0.8s to authorize offline sandbox execution')
                  }
                >
                  {isSubmitting
                    ? 'Posting Approval...'
                    : repair
                      ? 'Approve Repair & Execute'
                      : 'Approve & Execute'}
                </HoldButton>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled
                  title="Open a live pipeline stream to receive an approval gate"
                >
                  Reject Plan
                </Button>
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  disabled
                  title="Open a live pipeline stream to receive an approval gate"
                >
                  <span>Confirm Plan Specification</span>
                  <CornerDownLeft className="size-3.5 opacity-80" />
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
