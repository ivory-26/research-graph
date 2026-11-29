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
      <div className="flex max-h-screen w-full max-w-3xl flex-col rounded-xl border border-border bg-card text-card-foreground shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border p-5">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-brand/35 bg-brand-muted text-brand">
              <ShieldCheck className="size-5" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold tracking-tight text-foreground">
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
              <p className="text-xs font-mono text-muted-foreground">
                {hasLiveGate ? (
                  <>
                    Experiment: <span className="text-brand font-semibold">{experimentId}</span> ·
                    Gate Seq: #{gateSeq} · Python sandbox specification
                  </>
                ) : (
                  'Showing HERO_EXPERIMENT_SPEC_RUN_A fixture preview. Open a pipeline stream for a live experiment ID to approve or reject.'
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
              className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs font-mono text-destructive"
            >
              <AlertCircle className="size-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {hasLiveGate && repair && (
            <div className="flex items-start gap-2.5 rounded-lg border border-status-warn/40 bg-status-warn/10 p-3.5 text-xs font-mono text-foreground">
              <AlertCircle className="size-4 text-status-warn shrink-0 mt-0.5" />
              <span>
                Repair candidate for failed run{' '}
                <span className="font-semibold text-status-warn">{repair.parentRunId}</span>
                {typeof repair.attempt === 'number' ? ` · next attempt ${repair.attempt}` : ''}.
                {' '}Only import, column-name and dataset-path edits are auto-approved; any other
                script change needs this decision.
              </span>
            </div>
          )}

          {!hasLiveGate && onStartStream && (
            <div className="rounded-xl border border-border bg-secondary/40 p-3.5 space-y-2 text-xs font-mono">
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
                  className="flex-1 min-w-52 rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20 focus:outline-none"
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

          {/* Resource & Isolation Boundary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-border bg-secondary/40 p-3.5 flex items-center gap-3">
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

            <div className="rounded-xl border border-border bg-secondary/40 p-3.5 flex items-center gap-3">
              <Cpu className="size-5 text-foreground shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Compute Limit
                </div>
                <div className="font-mono text-xs font-semibold text-foreground truncate">
                  {spec.cpuCount} vCPU · {spec.memoryMb}MB RAM
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-secondary/40 p-3.5 flex items-center gap-3">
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

          {/* Dataset Lock & Spec */}
          <div className="rounded-xl border border-border bg-secondary/30 p-4 text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono uppercase tracking-wider text-muted-foreground">
                Dataset Reference
              </span>
              <span className="font-mono font-semibold text-foreground">
                {primaryDataset?.name} ({primaryDataset?.path})
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono uppercase tracking-wider text-muted-foreground">
                Dataset Source
              </span>
              <span className="font-mono text-brand truncate max-w-md">
                {primaryDataset?.url}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono uppercase tracking-wider text-muted-foreground">
                Dataset Size
              </span>
              <span className="font-mono text-foreground">
                {primaryDataset?.bytes != null ? `${primaryDataset.bytes} bytes` : 'unknown until fetched'}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono uppercase tracking-wider text-muted-foreground">
                Target Assertions
              </span>
              <span className="font-mono text-foreground">{criteriaText}</span>
            </div>
          </div>

          {/* Generated Code Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Generated Entrypoint: {spec.entrypoint}
              </span>
              <Badge variant="outline">Timeout = {spec.timeoutSeconds}s</Badge>
            </div>
            <pre className="max-h-60 overflow-y-auto rounded-xl border border-border bg-background p-4 font-mono text-xs text-foreground leading-relaxed">
              <code>{entrypointScript}</code>
            </pre>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 border-t border-border bg-secondary/30 p-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => hasLiveGate && experimentId && gateSeq != null && onReject(experimentId, gateSeq)}
            disabled={!hasLiveGate || isSubmitting}
            title={
              !hasLiveGate ? 'Open a live pipeline stream to receive an approval gate' : undefined
            }
          >
            Reject Plan
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={() => hasLiveGate && experimentId && gateSeq != null && onApprove(experimentId, gateSeq)}
            disabled={!hasLiveGate || isSubmitting}
            title={
              !hasLiveGate ? 'Open a live pipeline stream to receive an approval gate' : undefined
            }
          >
            <span>{isSubmitting ? 'Posting Approval...' : 'Confirm Plan Specification'}</span>
            {!isSubmitting && <CornerDownLeft className="size-3.5 opacity-80" />}
          </Button>
        </div>
      </div>
    </div>
  );
};
