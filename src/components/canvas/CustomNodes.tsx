import React, { useState } from 'react';
import { Handle, Position, NodeToolbar } from '@xyflow/react';
import type { NodeProps } from '@xyflow/react';
import {
  FileText,
  Target,
  Cpu,
  Database,
  Play,
  CheckCircle2,
  Copy,
  ShieldCheck,
  GitBranch,
  Check,
} from 'lucide-react';
import { cn } from '../../lib/utils';

function extractCriteriaThreshold(criteria: string | undefined): string {
  if (!criteria) return 'deterministic';
  const match = criteria.match(/(<=|>=|<|>|=|!=)\s*([0-9.]+)/);
  return match ? `${match[1]} ${match[2]}` : criteria;
}

export const SourceNode: React.FC<NodeProps> = ({ data, selected }) => {
  const isCircle = data?.nodeShape === 'circles';
  const isHero = Boolean(data.isHero);
  const isDimmed = Boolean(data.isDimmed);
  const isHighlighted = Boolean(data.isHighlighted) || selected;
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (data.doi) {
      navigator.clipboard.writeText(String(data.doi));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  if (isCircle) {
    return (
      <div
        className={cn(
          'node-circle-container relative',
          isDimmed && 'node-dimmed',
          isHighlighted && 'node-highlighted',
        )}
      >
        <NodeToolbar
          isVisible={selected}
          position={Position.Top}
          className="mb-1 flex items-center gap-1 rounded-specimen border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
        >
          <span className="mr-1 font-mono text-2xs uppercase tracking-wider text-dim">Source:</span>
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1 rounded-machined bg-surface-hover px-1.5 py-0.5 font-mono text-2xs text-foreground transition-colors hover:text-brand cursor-pointer"
            title="Copy DOI"
          >
            {copied ? <Check className="h-3 w-3 text-brand" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? 'Copied' : 'DOI'}</span>
          </button>
        </NodeToolbar>

        <Handle
          type="target"
          position={Position.Left}
          className="!-left-1 !h-2 !w-2 !rounded-full !bg-brand"
        />
        <Handle
          type="source"
          position={Position.Right}
          className="!-right-1 !h-2 !w-2 !rounded-full !bg-brand"
        />

        <div
          className={cn(
            'flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 bg-card transition-transform',
            isHighlighted
              ? 'scale-110 border-brand text-brand shadow-lg shadow-brand/30 ring-2 ring-brand'
              : isHero
                ? 'border-sky-400 text-sky-400 shadow-md shadow-sky-400/20 hover:scale-105'
                : 'border-border-strong text-muted-foreground hover:scale-105 hover:border-sky-400 hover:text-sky-400',
          )}
        >
          <FileText className="h-5 w-5" />
        </div>

        <div className="pointer-events-none absolute right-13 top-1/2 -translate-y-1/2 select-none whitespace-nowrap text-right">
          <div className="font-serif text-xs font-semibold leading-none text-foreground">
            {data.title as string}
          </div>
          <div className="mt-1 font-mono text-2xs text-dim">
            {data.doi ? String(data.doi) : 'Open Access'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative w-52 transition-opacity',
        isDimmed && 'node-dimmed',
        isHighlighted && 'node-highlighted',
      )}
    >
      <NodeToolbar
        isVisible={selected}
        position={Position.Top}
        className="mb-1 flex items-center gap-1 rounded-specimen border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
      >
        <span className="mr-1 font-mono text-2xs uppercase tracking-wider text-dim">Source:</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 rounded-machined bg-surface-hover px-1.5 py-0.5 font-mono text-2xs text-foreground transition-colors hover:text-brand cursor-pointer"
          title="Copy DOI"
        >
          {copied ? <Check className="h-3 w-3 text-brand" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? 'Copied' : 'DOI'}</span>
        </button>
      </NodeToolbar>

      <Handle
        type="target"
        position={Position.Left}
        className="!-left-1 !h-2 !w-2 !rounded-full !bg-brand"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!-right-1 !h-2.5 !w-2.5 !rounded-full !bg-brand"
      />

      {/* Academic Paper Folio with Top-Right Chamfered Corner */}
      <div
        className={cn(
          'chamfer-plate p-px transition-colors',
          isHighlighted
            ? 'bg-brand shadow-lg shadow-brand/25'
            : isHero
              ? 'bg-border-strong hover:bg-brand'
              : 'bg-border hover:bg-border-strong',
        )}
      >
        <div className="chamfer-plate bg-card p-3">
          <div className="mb-1.5 flex items-center justify-between pr-3">
            <div className="flex items-center gap-1.5 font-mono text-2xs uppercase tracking-wider text-muted-foreground">
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-specimen',
                  isHero ? 'pulse-dot bg-brand' : 'bg-dim',
                )}
              />
              <span className="font-semibold">
                {isHero ? 'SOURCE · PRIMARY' : 'SOURCE · SUPPORT'}
              </span>
            </div>
            <FileText className="h-3 w-3 text-muted-foreground shrink-0" />
          </div>

          <div className="font-serif text-sm font-semibold leading-snug text-foreground line-clamp-2">
            {data.title as string}
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 border-t border-border pt-1.5 font-mono text-2xs text-dim">
            <span className="max-w-28 truncate text-muted-foreground">
              {data.doi ? String(data.doi) : 'Open Access'}
            </span>
            <span className="shrink-0 tabular-nums">{data.pages ? `${data.pages} pp` : ''}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ClaimNode: React.FC<NodeProps> = ({ data, selected }) => {
  const isCircle = data?.nodeShape === 'circles';
  const isDimmed = Boolean(data.isDimmed);
  const isHighlighted = Boolean(data.isHighlighted) || selected;

  if (isCircle) {
    return (
      <div
        className={cn(
          'node-circle-container relative',
          isDimmed && 'node-dimmed',
          isHighlighted && 'node-highlighted',
        )}
      >
        <NodeToolbar
          isVisible={selected}
          position={Position.Top}
          className="mb-1 flex items-center gap-1.5 rounded-specimen border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
        >
          <span className="badge-solid-white chamfer-stamp">AUDITED HYPOTHESIS</span>
        </NodeToolbar>

        <Handle
          type="target"
          position={Position.Left}
          className="!-left-1 !h-2.5 !w-2.5 !rounded-full !bg-brand"
        />
        <Handle
          type="source"
          position={Position.Right}
          className="!-right-1 !h-2.5 !w-2.5 !rounded-full !bg-brand"
        />

        <div
          className={cn(
            'flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border-2 border-brand bg-card text-brand transition-transform',
            isHighlighted
              ? 'scale-110 shadow-xl shadow-brand/35 ring-4 ring-brand/40'
              : 'shadow-lg shadow-brand/20 hover:scale-105',
          )}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-brand/40 bg-brand/15">
            <Target className="pulse-dot h-5 w-5 text-brand" />
          </div>
        </div>

        <div className="pointer-events-none absolute left-1/2 top-16 w-56 -translate-x-1/2 select-none text-center">
          <span className="badge-orange-outline chamfer-stamp mb-1">CLAIM · QUALITATIVE</span>
          <div className="mt-0.5 line-clamp-2 font-sans text-xs font-semibold leading-tight text-foreground">
            {(data.text as string) || (data.title as string)}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative w-60 transition-opacity',
        isDimmed && 'node-dimmed',
        isHighlighted && 'node-highlighted',
      )}
    >
      <NodeToolbar
        isVisible={selected}
        position={Position.Top}
        className="mb-1 flex items-center gap-1.5 rounded-specimen border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
      >
        <span className="badge-solid-white chamfer-stamp">AUDITED HYPOTHESIS</span>
      </NodeToolbar>

      <Handle
        type="target"
        position={Position.Left}
        className="!-left-1 !h-2.5 !w-2.5 !rounded-full !bg-brand"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!-right-1 !h-2.5 !w-2.5 !rounded-full !bg-brand"
      />

      {/* Hypothesis Thesis Plate: Heavy Left Accent + Chamfered Top Stamp */}
      <div
        className={cn(
          'rounded-specimen border border-l-4 border-l-brand bg-card p-3.5 transition-colors',
          isHighlighted
            ? 'border-brand shadow-xl shadow-brand/30'
            : 'border-brand/40 shadow-md shadow-brand/10 hover:border-brand/80',
        )}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="chamfer-stamp inline-flex items-center gap-1.5 bg-brand/15 px-2 py-0.5 font-mono text-2xs font-bold uppercase tracking-wider text-brand">
            <span className="pulse-dot h-1.5 w-1.5 rounded-specimen bg-brand" />
            <span>{(data.sublabel as string) || 'CLAIM · DETERMINISTIC'}</span>
          </span>
          <Target className="h-3.5 w-3.5 text-brand shrink-0" />
        </div>

        <div className="font-sans text-xs font-medium leading-snug text-foreground">
          {(data.text as string) || (data.title as string)}
        </div>

        <div className="mt-2.5 flex items-center justify-between border-t border-border pt-1.5 font-mono text-2xs text-muted-foreground">
          <span className="font-semibold text-brand">Deterministic eval</span>
          <span>Adapted mode</span>
        </div>
      </div>
    </div>
  );
};

export const MethodNode: React.FC<NodeProps> = ({ data, selected }) => {
  const isCircle = data?.nodeShape === 'circles';
  const isDimmed = Boolean(data.isDimmed);
  const isHighlighted = Boolean(data.isHighlighted) || selected;

  if (isCircle) {
    return (
      <div
        className={cn(
          'node-circle-container relative',
          isDimmed && 'node-dimmed',
          isHighlighted && 'node-highlighted',
        )}
      >
        <NodeToolbar
          isVisible={selected}
          position={Position.Top}
          className="mb-1 flex items-center gap-1 rounded-specimen border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
        >
          <span className="font-mono text-2xs text-foreground">
            {(data.library as string) || 'scikit-learn 1.9.1'}
          </span>
        </NodeToolbar>

        <Handle
          type="target"
          position={Position.Left}
          className="!-left-1 !h-2 !w-2 !rounded-full !bg-brand"
        />
        <Handle
          type="source"
          position={Position.Right}
          className="!-right-1 !h-2 !w-2 !rounded-full !bg-brand"
        />

        <div
          className={cn(
            'flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 bg-card transition-transform',
            isHighlighted
              ? 'scale-110 border-brand text-brand shadow-lg shadow-brand/30 ring-2 ring-brand'
              : 'border-purple-400 text-purple-400 shadow-md shadow-purple-500/20 hover:scale-105',
          )}
        >
          <Cpu className="h-5 w-5" />
        </div>

        <div className="pointer-events-none absolute left-13 top-1/2 -translate-y-1/2 select-none whitespace-nowrap">
          <div className="font-mono text-xs font-bold text-foreground">{data.title as string}</div>
          <div className="font-mono text-2xs text-dim">
            {(data.parameters as string) || (data.library as string) || 'RandomForest · 100 trees'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative w-52 transition-opacity',
        isDimmed && 'node-dimmed',
        isHighlighted && 'node-highlighted',
      )}
    >
      <NodeToolbar
        isVisible={selected}
        position={Position.Top}
        className="mb-1 flex items-center gap-1 rounded-specimen border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
      >
        <span className="font-mono text-2xs text-foreground">
          {(data.library as string) || 'scikit-learn 1.9.1'}
        </span>
      </NodeToolbar>

      <Handle
        type="target"
        position={Position.Left}
        className="!-left-1 !h-2.5 !w-2.5 !rounded-full !bg-brand"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!-right-1 !h-2.5 !w-2.5 !rounded-full !bg-brand"
      />

      {/* Precision Spec Sheet Block */}
      <div
        className={cn(
          'rounded-specimen border bg-card overflow-hidden transition-colors',
          isHighlighted
            ? 'border-2 border-brand shadow-lg shadow-brand/25'
            : 'border-border-strong hover:border-foreground',
        )}
      >
        <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-2.5 py-1">
          <div className="flex items-center gap-1.5 font-mono text-2xs uppercase tracking-wider text-dim">
            <span className="h-1.5 w-1.5 rounded-specimen bg-dim" />
            <span>METHOD</span>
          </div>
          <Cpu className="h-3 w-3 text-muted-foreground" />
        </div>

        <div className="px-2.5 py-1.5 text-xs font-semibold text-foreground truncate">
          {data.title as string}
        </div>

        <div className="divide-y divide-border border-t border-border font-mono text-2xs">
          <div className="flex items-center justify-between gap-2 px-2.5 py-0.5">
            <span className="text-dim uppercase">lib</span>
            <span className="text-foreground truncate">
              {(data.library as string) || 'scikit-learn'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 px-2.5 py-0.5">
            <span className="text-dim uppercase">spec</span>
            <span className="text-muted-foreground truncate">
              {(data.parameters as string) || (data.summary as string) || '100 trees'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const DatasetNode: React.FC<NodeProps> = ({ data, selected }) => {
  const isCircle = data?.nodeShape === 'circles';
  const isDimmed = Boolean(data.isDimmed);
  const isHighlighted = Boolean(data.isHighlighted) || selected;

  if (isCircle) {
    return (
      <div
        className={cn(
          'node-circle-container relative',
          isDimmed && 'node-dimmed',
          isHighlighted && 'node-highlighted',
        )}
      >
        <NodeToolbar
          isVisible={selected}
          position={Position.Top}
          className="mb-1 flex items-center gap-1 rounded-specimen border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
        >
          <ShieldCheck className="h-3 w-3 text-brand" />
          <span className="font-mono text-2xs text-foreground">
            {data.sha256 ? 'SHA-256 Pinned' : 'OpenML Benchmark'}
          </span>
        </NodeToolbar>

        <Handle
          type="target"
          position={Position.Left}
          className="!-left-1 !h-2 !w-2 !rounded-full !bg-brand"
        />
        <Handle
          type="source"
          position={Position.Right}
          className="!-right-1 !h-2 !w-2 !rounded-full !bg-brand"
        />

        <div
          className={cn(
            'flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 bg-card transition-transform',
            isHighlighted
              ? 'scale-110 border-brand text-brand shadow-lg shadow-brand/30 ring-2 ring-brand'
              : 'border-pink-400 text-pink-400 shadow-md shadow-pink-500/20 hover:scale-105',
          )}
        >
          <Database className="h-5 w-5" />
        </div>

        <div className="pointer-events-none absolute left-13 top-1/2 -translate-y-1/2 select-none whitespace-nowrap">
          <div className="font-mono text-xs font-bold text-foreground">{data.title as string}</div>
          <div className="font-mono text-2xs text-dim">
            {(data.rows as number) ? `${data.rows} rows` : ''}
            {data.sha256 ? ' · SHA Pinned' : ' · adapted'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative w-58 transition-opacity',
        isDimmed && 'node-dimmed',
        isHighlighted && 'node-highlighted',
      )}
    >
      <NodeToolbar
        isVisible={selected}
        position={Position.Top}
        className="mb-1 flex items-center gap-1.5 rounded-specimen border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
      >
        <ShieldCheck className="h-3.5 w-3.5 text-brand" />
        <span className="font-mono text-2xs text-foreground">
          {data.sha256 ? 'SHA-256 Pinned' : 'OpenML Benchmark'}
        </span>
      </NodeToolbar>

      <Handle
        type="target"
        position={Position.Left}
        className="!-left-1 !h-2.5 !w-2.5 !rounded-full !bg-brand"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!-right-1 !h-2.5 !w-2.5 !rounded-full !bg-brand"
      />

      {/* Precision Spec Sheet Block */}
      <div
        className={cn(
          'rounded-specimen border bg-card overflow-hidden transition-colors',
          isHighlighted
            ? 'border-2 border-brand shadow-lg shadow-brand/25'
            : 'border-border hover:border-border-strong',
        )}
      >
        <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-2.5 py-1.5">
          <div className="flex items-center gap-1.5 font-mono text-2xs uppercase tracking-wider text-dim">
            <span className="h-1.5 w-1.5 rounded-specimen bg-brand" />
            <span>{data.sublabel ? String(data.sublabel) : 'DATASET · ADAPTED'}</span>
          </div>
          <Database className="h-3 w-3 text-muted-foreground" />
        </div>

        <div className="px-2.5 py-2 text-xs font-semibold text-foreground truncate">
          {data.title as string}
        </div>

        <div className="divide-y divide-border border-t border-border font-mono text-2xs">
          <div className="flex items-center justify-between gap-2 px-2.5 py-1">
            <span className="text-dim uppercase">rows</span>
            <span className="text-foreground tabular-nums">
              {(data.rows as number)
                ? `${data.rows}${data.features ? ` × ${data.features}` : ''}`
                : (data.sublabel as string) || 'dataset'}
            </span>
          </div>
          {data.noiseColumns ? (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1">
              <span className="text-dim uppercase">noise</span>
              <span className="text-brand truncate">{String(data.noiseColumns)}</span>
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-2 px-2.5 py-1">
            <span className="text-dim uppercase">sha</span>
            <span className="text-muted-foreground truncate">
              {data.sha256 ? `${String(data.sha256).slice(0, 12)}…` : 'OpenML 52350'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const RunNode: React.FC<NodeProps> = ({ data, selected }) => {
  const isCircle = data?.nodeShape === 'circles';
  const isWhatIf = Boolean(data.parentRunId);
  const isDimmed = Boolean(data.isDimmed);
  const isHighlighted = Boolean(data.isHighlighted) || selected;

  if (isCircle) {
    return (
      <div
        className={cn(
          'node-circle-container relative',
          isDimmed && 'node-dimmed',
          isHighlighted && 'node-highlighted',
        )}
      >
        <NodeToolbar
          isVisible={selected}
          position={Position.Top}
          className="mb-1 flex items-center gap-1 rounded-specimen border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
        >
          <span className="font-mono text-2xs text-foreground">E2B Sandbox · none network</span>
        </NodeToolbar>

        <Handle
          type="target"
          position={Position.Left}
          className="!-left-1 !h-2 !w-2 !rounded-full !bg-brand"
        />
        <Handle
          type="source"
          position={Position.Right}
          className="!-right-1 !h-2 !w-2 !rounded-full !bg-brand"
        />

        <div
          className={cn(
            'flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 bg-card transition-transform',
            isHighlighted
              ? 'scale-110 border-brand text-brand shadow-lg shadow-brand/30 ring-2 ring-brand'
              : isWhatIf
                ? 'border-foreground text-foreground hover:scale-105'
                : 'border-brand text-brand shadow-md shadow-brand/20 hover:scale-105',
          )}
        >
          {isWhatIf ? <GitBranch className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
        </div>

        <div className="pointer-events-none absolute left-13 top-1/2 -translate-y-1/2 select-none whitespace-nowrap">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs font-bold text-foreground">
              {data.title as string}
            </span>
            {data.verdict ? (
              <span className="badge-orange-outline chamfer-stamp uppercase">
                {String(data.verdict)}
              </span>
            ) : null}
          </div>
          <div className="font-mono text-2xs text-dim">
            {isWhatIf ? 'RUN B · WHAT-IF' : 'RUN A · ROOT'}
            {data.durationMs ? ` · ${data.durationMs}ms` : ''}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative w-52 transition-opacity',
        isDimmed && 'node-dimmed',
        isHighlighted && 'node-highlighted',
      )}
    >
      <NodeToolbar
        isVisible={selected}
        position={Position.Top}
        className="mb-1 flex items-center gap-1.5 rounded-specimen border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
      >
        <span className="font-mono text-2xs text-foreground">E2B Sandbox · none network</span>
      </NodeToolbar>

      <Handle
        type="target"
        position={Position.Left}
        className="!-left-1 !h-2.5 !w-2.5 !rounded-full !bg-brand"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!-right-1 !h-2.5 !w-2.5 !rounded-full !bg-brand"
      />

      {/* Dual-Column Instrument Readout */}
      <div
        className={cn(
          'rounded-specimen border bg-card overflow-hidden transition-colors',
          isHighlighted
            ? 'border-2 border-brand shadow-lg shadow-brand/25'
            : 'border-border-strong hover:border-foreground',
        )}
      >
        <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-2.5 py-1.5">
          <div className="flex items-center gap-1.5 font-mono text-2xs uppercase tracking-wider text-dim">
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-specimen',
                isWhatIf ? 'bg-foreground' : 'bg-brand',
              )}
            />
            <span>{isWhatIf ? 'RUN B · WHAT-IF' : 'RUN A · ROOT'}</span>
          </div>
          {isWhatIf ? (
            <GitBranch className="h-3 w-3 text-foreground" />
          ) : (
            <Play className="h-3 w-3 text-brand" />
          )}
        </div>

        <div className="flex items-center justify-between gap-2 px-2.5 py-2">
          <span className="truncate text-xs font-semibold text-foreground">
            {data.title as string}
          </span>
          {data.verdict ? (
            <span className="badge-orange-outline chamfer-stamp uppercase shrink-0">
              {String(data.verdict)}
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-2 divide-x divide-border border-t border-border font-mono text-2xs">
          <div className="px-2.5 py-1.5">
            <div className="text-dim uppercase">mode</div>
            <div className="text-foreground truncate">{String(data.mode ?? 'adapted')}</div>
          </div>
          <div className="px-2.5 py-1.5">
            <div className="text-dim uppercase">runtime</div>
            <div className="text-foreground tabular-nums truncate">
              {data.durationMs ? `${data.durationMs}ms` : 'dry run'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ResultNode: React.FC<NodeProps> = ({ data, selected }) => {
  const isCircle = data?.nodeShape === 'circles';
  const isDimmed = Boolean(data.isDimmed);
  const isHighlighted = Boolean(data.isHighlighted) || selected;
  const criteriaStr = (data.criteria as string) || 'Deterministic arithmetic check';
  const thresholdLabel = extractCriteriaThreshold(data.criteria as string | undefined);

  if (isCircle) {
    return (
      <div
        className={cn(
          'node-circle-container relative',
          isDimmed && 'node-dimmed',
          isHighlighted && 'node-highlighted',
        )}
      >
        <Handle
          type="target"
          position={Position.Left}
          className="!-left-1 !h-2 !w-2 !rounded-full !bg-brand"
        />

        <div
          className={cn(
            'flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 bg-card transition-transform',
            isHighlighted
              ? 'scale-110 border-brand text-brand shadow-lg shadow-brand/30 ring-2 ring-brand'
              : 'border-emerald-400 text-emerald-400 shadow-md shadow-emerald-500/20 hover:scale-105',
          )}
        >
          <CheckCircle2 className="h-5 w-5" />
        </div>

        <div className="pointer-events-none absolute left-13 top-1/2 -translate-y-1/2 select-none whitespace-nowrap">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs font-bold text-foreground">
              {data.title as string}
            </span>
            {data.verdict ? (
              <span className="badge-solid-white chamfer-stamp uppercase">
                {String(data.verdict)}
              </span>
            ) : null}
          </div>
          <div className="font-mono text-2xs text-dim">
            {data.sublabel ? String(data.sublabel) : 'RESULT · PREVIEW'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative w-60 transition-opacity',
        isDimmed && 'node-dimmed',
        isHighlighted && 'node-highlighted',
      )}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!-left-1 !h-2.5 !w-2.5 !rounded-full !bg-brand"
      />

      {/* Dual-Column Instrument Readout */}
      <div
        className={cn(
          'rounded-specimen border bg-card overflow-hidden transition-colors',
          isHighlighted
            ? 'border-2 border-brand shadow-lg shadow-brand/25'
            : 'border-border hover:border-border-strong',
        )}
      >
        <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-2.5 py-1.5">
          <div className="flex items-center gap-1.5 font-mono text-2xs uppercase tracking-wider text-brand">
            <span className="pulse-dot h-1.5 w-1.5 rounded-specimen bg-brand" />
            <span className="font-bold">
              {data.sublabel ? String(data.sublabel) : 'RESULT · PREVIEW'}
            </span>
          </div>
          <CheckCircle2 className="h-3.5 w-3.5 text-brand" />
        </div>

        <div className="flex items-center justify-between gap-2 px-2.5 py-2">
          <span className="truncate text-xs font-semibold text-foreground">
            {data.title as string}
          </span>
          <span className="badge-solid-white chamfer-stamp uppercase shrink-0">
            {data.verdict ? String(data.verdict) : 'SPEC'}
          </span>
        </div>

        <div className="grid grid-cols-2 divide-x divide-border border-t border-border font-mono text-2xs">
          <div className="px-2.5 py-1.5">
            <div className="text-dim uppercase">criteria</div>
            <div className="text-foreground font-semibold tabular-nums">{thresholdLabel}</div>
          </div>
          <div className="px-2.5 py-1.5">
            <div className="text-dim uppercase">verdict</div>
            <div className="text-brand font-semibold uppercase">
              {data.verdict ? String(data.verdict) : 'preview'}
            </div>
          </div>
        </div>

        <div className="border-t border-border bg-secondary/20 px-2.5 py-1 font-mono text-2xs text-muted-foreground break-words">
          {criteriaStr}
        </div>
      </div>
    </div>
  );
};

export const NoteNode: React.FC<NodeProps> = ({ data, selected }) => {
  const isCircle = data?.nodeShape === 'circles';
  const isDimmed = Boolean(data.isDimmed);
  const isHighlighted = Boolean(data.isHighlighted) || selected;
  const tags = (data?.tags as Array<{ label: string; category: string }> | undefined) || [];
  const importanceTag = tags.find((t) => t.category === 'importance');
  const isHighImportance =
    importanceTag && ['p0', 'critical', 'high', 'p1'].includes(importanceTag.label.toLowerCase());

  if (isCircle) {
    return (
      <div
        className={cn(
          'node-circle-container relative',
          isDimmed && 'node-dimmed',
          isHighlighted && 'node-highlighted',
        )}
      >
        <Handle
          type="target"
          position={Position.Left}
          className="!-left-1 !h-2 !w-2 !rounded-full !bg-brand"
        />

        <div
          className={cn(
            'flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 bg-card text-amber-400 shadow-md transition-transform hover:scale-105',
            isHighImportance
              ? 'border-red-500 text-red-500 shadow-md shadow-red-500/25'
              : 'border-amber-400',
          )}
        >
          <FileText className="h-4 w-4" />
        </div>

        <div className="pointer-events-none absolute left-12 top-1/2 max-w-35 -translate-y-1/2 select-none">
          <div className="flex items-center gap-1 font-mono text-2xs uppercase text-dim">
            <span>NOTE</span>
            {importanceTag && (
              <span
                className={cn(
                  'px-1 py-0.5 text-2xs font-bold',
                  isHighImportance ? 'text-red-400' : 'text-amber-400',
                )}
              >
                [{importanceTag.label.toUpperCase()}]
              </span>
            )}
          </div>
          <div className="truncate font-mono text-xs font-bold text-foreground">
            {(data.title as string) || 'Note'}
          </div>
          <div className="truncate text-2xs text-secondary-foreground">
            {(data.body as string) || (data.text as string) || ''}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative w-54 transition-opacity',
        isDimmed && 'node-dimmed',
        isHighlighted && 'node-highlighted',
      )}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!-left-1 !h-2.5 !w-2.5 !rounded-full !bg-brand"
      />

      {/* Auditor Margin Note: Left Amber/Red Importance Stripe */}
      <div
        className={cn(
          'rounded-specimen border border-l-4 bg-card p-3 transition-colors',
          isHighImportance
            ? 'border-destructive/60 border-l-destructive shadow-lg shadow-destructive/15'
            : isHighlighted
              ? 'border-brand border-l-status-warn shadow-lg shadow-brand/25'
              : 'border-border border-l-status-warn hover:border-status-warn/60',
        )}
      >
        <div className="mb-1.5 flex items-center justify-between font-mono text-2xs uppercase tracking-wider text-muted-foreground">
          <span>AUDITOR NOTE</span>
          {importanceTag && (
            <span
              className={cn(
                'rounded-specimen border px-1.5 py-0.5 text-2xs font-bold',
                isHighImportance
                  ? 'border-destructive/40 bg-destructive/10 text-destructive'
                  : 'border-status-warn/40 bg-status-warn/10 text-status-warn',
              )}
            >
              {importanceTag.label.toUpperCase()}
            </span>
          )}
        </div>

        <div className="mb-1 truncate font-sans text-xs font-semibold text-foreground">
          {(data.title as string) || 'Note'}
        </div>

        <div className="mb-2 line-clamp-3 font-sans text-xs leading-snug text-secondary-foreground">
          {(data.body as string) || (data.text as string) || ''}
        </div>

        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1 border-t border-border pt-1.5">
            {tags.slice(0, 3).map((t) => (
              <span
                key={t.label}
                className={cn(
                  'rounded-specimen px-1.5 py-0.5 font-mono text-2xs',
                  t.category === 'topic'
                    ? 'border border-indigo-500/40 bg-indigo-500/10 text-indigo-400'
                    : t.category === 'importance'
                      ? 'border border-amber-500/40 bg-amber-500/10 text-amber-400'
                      : 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-400',
                )}
              >
                #{t.label}
              </span>
            ))}
            {tags.length > 3 && (
              <span className="font-mono text-2xs text-dim">+{tags.length - 3}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
