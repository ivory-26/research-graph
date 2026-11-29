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
      <div className={`node-circle-container relative ${isDimmed ? 'node-dimmed' : ''} ${isHighlighted ? 'node-highlighted' : ''}`}>
        <NodeToolbar
          isVisible={selected}
          position={Position.Top}
          className="mb-1 flex items-center gap-1 rounded-lg border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
        >
          <span className="mr-1 font-mono text-2xs uppercase tracking-wider text-dim">Source:</span>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 rounded-md bg-surface-hover px-1.5 py-0.5 font-mono text-2xs text-foreground transition hover:text-brand"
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
          className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 bg-card transition-all ${
            isHighlighted
              ? 'scale-110 border-brand text-brand shadow-lg shadow-brand/30 ring-2 ring-brand'
              : isHero
              ? 'border-sky-400 text-sky-400 shadow-md shadow-sky-400/20 hover:scale-105'
              : 'border-border-strong text-muted-foreground hover:scale-105 hover:border-sky-400 hover:text-sky-400'
          }`}
        >
          <FileText className="h-5 w-5" />
        </div>

        <div className="pointer-events-none absolute right-13 top-1/2 -translate-y-1/2 select-none whitespace-nowrap text-right">
          <div className="font-mono text-xs font-bold leading-none text-foreground">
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
      className={`node-premium-card w-46.5 rounded-lg p-3 transition-all ${
        isDimmed ? 'node-dimmed' : ''
      } ${
        isHighlighted
          ? 'node-highlighted border-2 border-brand shadow-lg shadow-brand/25'
          : isHero
          ? 'border border-border-strong hover:border-brand'
          : 'border border-border hover:border-border-strong'
      }`}
    >
      <NodeToolbar
        isVisible={selected}
        position={Position.Top}
        className="mb-1 flex items-center gap-1 rounded-lg border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
      >
        <span className="mr-1 font-mono text-2xs uppercase tracking-wider text-dim">Source:</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 rounded-md bg-surface-hover px-1.5 py-0.5 font-mono text-2xs text-foreground transition hover:text-brand"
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
        className="!h-2.5 !w-2.5 !rounded-full !bg-brand"
      />

      <div className="mb-1.5 flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-mono text-2xs uppercase tracking-wider text-muted-foreground">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isHero ? 'pulse-dot bg-brand' : 'bg-dim'
            }`}
          />
          <span className="font-semibold">{isHero ? 'SOURCE · PRIMARY' : 'SOURCE · SUPPORT'}</span>
        </div>
        <FileText className="h-3 w-3 text-muted-foreground" />
      </div>

      <div className="truncate text-xs font-medium text-foreground">
        {data.title as string}
      </div>

      <div className="mt-1 flex items-center justify-between text-2xs text-dim">
        <span className="max-w-27.5 truncate font-mono text-2xs text-muted-foreground">
          {data.doi ? String(data.doi) : 'Open Access'}
        </span>
        <span className="font-mono">{data.pages ? `${data.pages} pp` : ''}</span>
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
      <div className={`node-circle-container relative ${isDimmed ? 'node-dimmed' : ''} ${isHighlighted ? 'node-highlighted' : ''}`}>
        <NodeToolbar
          isVisible={selected}
          position={Position.Top}
          className="mb-1 flex items-center gap-1.5 rounded-lg border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
        >
          <span className="badge-solid-white">AUDITED HYPOTHESIS</span>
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
          className={`flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border-2 border-brand bg-card text-brand transition-all ${
            isHighlighted
              ? 'scale-110 shadow-xl shadow-brand/35 ring-4 ring-brand/40'
              : 'shadow-lg shadow-brand/20 hover:scale-105'
          }`}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-brand/40 bg-brand/15">
            <Target className="pulse-dot h-5 w-5 text-brand" />
          </div>
        </div>

        <div className="pointer-events-none absolute left-1/2 top-16 w-56 -translate-x-1/2 select-none text-center">
          <span className="badge-orange-outline mb-1">CLAIM · QUALITATIVE</span>
          <div className="mt-0.5 line-clamp-2 font-mono text-xs font-bold leading-tight text-foreground">
            {(data.text as string) || (data.title as string)}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`node-premium-card w-57.5 rounded-lg p-3.5 transition-all ${
        isDimmed ? 'node-dimmed' : ''
      } ${
        isHighlighted
          ? 'node-highlighted border-2 border-brand shadow-xl shadow-brand/30'
          : 'border-2 border-brand shadow-md shadow-brand/15'
      }`}
    >
      <NodeToolbar
        isVisible={selected}
        position={Position.Top}
        className="mb-1 flex items-center gap-1.5 rounded-lg border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
      >
        <span className="badge-solid-white">AUDITED HYPOTHESIS</span>
      </NodeToolbar>

      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !rounded-full !bg-brand"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !rounded-full !bg-brand"
      />

      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-mono text-2xs font-bold uppercase tracking-wider text-brand">
          <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-brand" />
          <span>{(data.sublabel as string) || 'CLAIM · DETERMINISTIC'}</span>
        </div>
        <Target className="h-3.5 w-3.5 text-brand" />
      </div>

      <div className="text-xs font-medium leading-snug text-foreground">
        {(data.text as string) || (data.title as string)}
      </div>

      <div className="mt-2.5 flex items-center justify-between border-t border-border pt-1.5 font-mono text-2xs text-muted-foreground">
        <span className="font-semibold text-brand">Deterministic eval</span>
        <span>Adapted mode</span>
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
      <div className={`node-circle-container relative ${isDimmed ? 'node-dimmed' : ''} ${isHighlighted ? 'node-highlighted' : ''}`}>
        <NodeToolbar
          isVisible={selected}
          position={Position.Top}
          className="mb-1 flex items-center gap-1 rounded-lg border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
        >
          <span className="font-mono text-2xs text-foreground">{(data.library as string) || 'scikit-learn 1.9.1'}</span>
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
          className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 bg-card transition-all ${
            isHighlighted
              ? 'scale-110 border-brand text-brand shadow-lg shadow-brand/30 ring-2 ring-brand'
              : 'border-purple-400 text-purple-400 shadow-md shadow-purple-500/20 hover:scale-105'
          }`}
        >
          <Cpu className="h-5 w-5" />
        </div>

        <div className="pointer-events-none absolute left-13 top-1/2 -translate-y-1/2 select-none whitespace-nowrap">
          <div className="font-mono text-xs font-bold text-foreground">
            {data.title as string}
          </div>
          <div className="font-mono text-2xs text-dim">
            {(data.parameters as string) || (data.library as string) || 'RandomForest · 100 trees'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`node-premium-card w-47.5 rounded-lg p-3 transition-all ${
        isDimmed ? 'node-dimmed' : ''
      } ${
        isHighlighted
          ? 'node-highlighted border-2 border-brand shadow-lg shadow-brand/25'
          : 'border border-border-strong hover:border-foreground'
      }`}
    >
      <NodeToolbar
        isVisible={selected}
        position={Position.Top}
        className="mb-1 flex items-center gap-1 rounded-lg border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
      >
        <span className="font-mono text-2xs text-foreground">{(data.library as string) || 'scikit-learn 1.9.1'}</span>
      </NodeToolbar>

      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !rounded-full !bg-brand"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !rounded-full !bg-brand"
      />

      <div className="mb-1 flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-mono text-2xs uppercase tracking-wider text-dim">
          <span className="h-1.5 w-1.5 rounded-full bg-dim" />
          <span>METHOD</span>
        </div>
        <Cpu className="h-3 w-3 text-muted-foreground" />
      </div>

      <div className="text-xs font-medium text-foreground">
        {data.title as string}
      </div>

      <div className="mt-1 font-mono text-2xs text-dim">
        {(data.parameters as string) || (data.library as string) || 'RandomForest · 100 trees'}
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
      <div className={`node-circle-container relative ${isDimmed ? 'node-dimmed' : ''} ${isHighlighted ? 'node-highlighted' : ''}`}>
        <NodeToolbar
          isVisible={selected}
          position={Position.Top}
          className="mb-1 flex items-center gap-1 rounded-lg border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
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
          className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 bg-card transition-all ${
            isHighlighted
              ? 'scale-110 border-brand text-brand shadow-lg shadow-brand/30 ring-2 ring-brand'
              : 'border-pink-400 text-pink-400 shadow-md shadow-pink-500/20 hover:scale-105'
          }`}
        >
          <Database className="h-5 w-5" />
        </div>

        <div className="pointer-events-none absolute left-13 top-1/2 -translate-y-1/2 select-none whitespace-nowrap">
          <div className="font-mono text-xs font-bold text-foreground">
            {data.title as string}
          </div>
          <div className="font-mono text-2xs text-dim">
            {(data.rows as number) ? `${data.rows} rows` : ''}{data.sha256 ? ' · SHA Pinned' : ' · adapted'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`node-premium-card w-56 rounded-lg p-3 transition-all ${
        isDimmed ? 'node-dimmed' : ''
      } ${
        isHighlighted
          ? 'node-highlighted border-2 border-brand shadow-lg shadow-brand/25'
          : 'border border-border hover:border-border-strong'
      }`}
    >
      <NodeToolbar
        isVisible={selected}
        position={Position.Top}
        className="mb-1 flex items-center gap-1.5 rounded-lg border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
      >
        <ShieldCheck className="h-3.5 w-3.5 text-brand" />
        <span className="font-mono text-2xs text-foreground">
          {data.sha256 ? 'SHA-256 Pinned' : 'OpenML Benchmark'}
        </span>
      </NodeToolbar>

      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !rounded-full !bg-brand"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !rounded-full !bg-brand"
      />

      <div className="mb-1 flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-mono text-2xs uppercase tracking-wider text-dim">
          <span className="h-1.5 w-1.5 rounded-full bg-brand" />
          <span>{data.sublabel ? String(data.sublabel) : 'DATASET · ADAPTED'}</span>
        </div>
        <Database className="h-3 w-3 text-muted-foreground" />
      </div>

      <div className="text-xs font-medium text-foreground">
        {data.title as string}
      </div>

      <div className="mt-1 flex items-center justify-between gap-2 font-mono text-2xs text-dim">
        <span className="whitespace-nowrap shrink-0">
          {(data.rows as number) ? `${data.rows} rows` : (data.sublabel as string) || 'dataset'}
        </span>
        <span className="truncate text-muted-foreground">
          {(data.noiseColumns as string) ? `+${data.noiseColumns}` : ''}
        </span>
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
      <div className={`node-circle-container relative ${isDimmed ? 'node-dimmed' : ''} ${isHighlighted ? 'node-highlighted' : ''}`}>
        <NodeToolbar
          isVisible={selected}
          position={Position.Top}
          className="mb-1 flex items-center gap-1 rounded-lg border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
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
          className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 bg-card transition-all ${
            isHighlighted
              ? 'scale-110 border-brand text-brand shadow-lg shadow-brand/30 ring-2 ring-brand'
              : isWhatIf
              ? 'border-foreground text-foreground hover:scale-105'
              : 'border-brand text-brand shadow-md shadow-brand/20 hover:scale-105'
          }`}
        >
          {isWhatIf ? <GitBranch className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
        </div>

        <div className="pointer-events-none absolute left-13 top-1/2 -translate-y-1/2 select-none whitespace-nowrap">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs font-bold text-foreground">
              {data.title as string}
            </span>
            {data.verdict ? (
              <span className="badge-orange-outline uppercase">
                {String(data.verdict)}
              </span>
            ) : null}
          </div>
          <div className="font-mono text-2xs text-dim">
            {isWhatIf ? 'RUN B · WHAT-IF' : 'RUN A · ROOT'}{data.durationMs ? ` · ${data.durationMs}ms` : ''}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`node-premium-card w-47.5 rounded-lg p-3 transition-all ${
        isDimmed ? 'node-dimmed' : ''
      } ${
        isHighlighted
          ? 'node-highlighted border-2 border-brand shadow-lg shadow-brand/25'
          : 'border border-border-strong'
      }`}
    >
      <NodeToolbar
        isVisible={selected}
        position={Position.Top}
        className="mb-1 flex items-center gap-1.5 rounded-lg border border-border bg-card/95 px-2 py-1 shadow-xl backdrop-blur-md"
      >
        <span className="font-mono text-2xs text-foreground">E2B Sandbox · none network</span>
      </NodeToolbar>

      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !rounded-full !bg-brand"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !rounded-full !bg-brand"
      />

      <div className="mb-1 flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-mono text-2xs uppercase tracking-wider text-dim">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isWhatIf ? 'bg-foreground' : 'bg-brand'
            }`}
          />
          <span>{isWhatIf ? 'RUN B · WHAT-IF' : 'RUN A · ROOT'}</span>
        </div>
        {isWhatIf ? (
          <GitBranch className="h-3 w-3 text-foreground" />
        ) : (
          <Play className="h-3 w-3 text-brand" />
        )}
      </div>

      <div className="flex items-center justify-between">
        <span className="mr-1 truncate text-xs font-medium text-foreground">
          {data.title as string}
        </span>
        {data.verdict ? (
          <span className="badge-orange-outline uppercase">
            {String(data.verdict)}
          </span>
        ) : null}
      </div>

      <div className="mt-1 flex items-center justify-between font-mono text-2xs text-dim">
        <span>{String(data.mode ?? 'adapted')}</span>
        <span className="text-foreground">{data.durationMs ? `${data.durationMs}ms` : 'dry run'}</span>
      </div>
    </div>
  );
};

export const ResultNode: React.FC<NodeProps> = ({ data, selected }) => {
  const isCircle = data?.nodeShape === 'circles';
  const isDimmed = Boolean(data.isDimmed);
  const isHighlighted = Boolean(data.isHighlighted) || selected;

  if (isCircle) {
    return (
      <div className={`node-circle-container relative ${isDimmed ? 'node-dimmed' : ''} ${isHighlighted ? 'node-highlighted' : ''}`}>
        <Handle
          type="target"
          position={Position.Left}
          className="!-left-1 !h-2 !w-2 !rounded-full !bg-brand"
        />

        <div
          className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 bg-card transition-all ${
            isHighlighted
              ? 'scale-110 border-brand text-brand shadow-lg shadow-brand/30 ring-2 ring-brand'
              : 'border-emerald-400 text-emerald-400 shadow-md shadow-emerald-500/20 hover:scale-105'
          }`}
        >
          <CheckCircle2 className="h-5 w-5" />
        </div>

        <div className="pointer-events-none absolute left-13 top-1/2 -translate-y-1/2 select-none whitespace-nowrap">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs font-bold text-foreground">
              {data.title as string}
            </span>
            {data.verdict ? (
              <span className="badge-solid-white uppercase">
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
      className={`node-premium-card w-56 rounded-lg p-3 transition-all ${
        isDimmed ? 'node-dimmed' : ''
      } ${
        isHighlighted
          ? 'node-highlighted border-2 border-brand shadow-lg shadow-brand/25'
          : 'border border-border hover:border-border-strong'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !rounded-full !bg-brand"
      />

      <div className="mb-1 flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-mono text-2xs uppercase tracking-wider text-brand">
          <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-brand" />
          <span className="font-bold">{data.sublabel ? String(data.sublabel) : 'RESULT · PREVIEW'}</span>
        </div>
        <CheckCircle2 className="h-3.5 w-3.5 text-brand" />
      </div>

      <div className="flex items-center justify-between">
        <span className="mr-1 truncate text-xs font-medium text-foreground">
          {data.title as string}
        </span>
        {data.verdict ? (
          <span className="badge-solid-white uppercase">
            {String(data.verdict)}
          </span>
        ) : null}
      </div>

      <div className="mt-1 truncate font-mono text-2xs text-dim">
        {(data.criteria as string) || 'Deterministic arithmetic check'}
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
      <div className={`node-circle-container relative ${isDimmed ? 'node-dimmed' : ''} ${isHighlighted ? 'node-highlighted' : ''}`}>
        <Handle
          type="target"
          position={Position.Left}
          className="!-left-1 !h-2 !w-2 !rounded-full !bg-brand"
        />

        <div
          className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 bg-card text-amber-400 shadow-md hover:scale-105 ${
            isHighImportance ? 'border-red-500 text-red-500 shadow-md shadow-red-500/25' : 'border-amber-400'
          }`}
        >
          <FileText className="h-4 w-4" />
        </div>

        <div className="pointer-events-none absolute left-12 top-1/2 max-w-35 -translate-y-1/2 select-none">
          <div className="flex items-center gap-1 font-mono text-2xs uppercase text-dim">
            <span>NOTE</span>
            {importanceTag && (
              <span
                className={`px-1 py-0.5 text-2xs font-bold ${
                  isHighImportance ? 'text-red-400' : 'text-amber-400'
                }`}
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
      className={`node-premium-card w-50 rounded-lg p-3 transition-all ${
        isDimmed ? 'node-dimmed' : ''
      } ${
        isHighImportance
          ? 'border-2 border-red-500/80 shadow-lg shadow-red-500/20'
          : isHighlighted
          ? 'node-highlighted border-2 border-brand shadow-lg shadow-brand/25'
          : 'border border-border hover:border-amber-500/50'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !rounded-full !bg-brand"
      />
      <div className="mb-1 flex items-center justify-between font-mono text-2xs uppercase tracking-wider text-muted-foreground">
        <span>AUDITOR NOTE</span>
        {importanceTag && (
          <span
            className={`rounded-sm border px-1.5 py-0.5 text-2xs font-bold ${
              isHighImportance
                ? 'border-red-500/40 bg-red-500/10 text-red-400'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-400'
            }`}
          >
            {importanceTag.label.toUpperCase()}
          </span>
        )}
      </div>
      <div className="mb-1 truncate font-mono text-xs font-bold text-foreground">
        {(data.title as string) || 'Note'}
      </div>
      <div className="mb-2 line-clamp-3 font-mono text-xs leading-snug text-secondary-foreground">
        {(data.body as string) || (data.text as string) || ''}
      </div>
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1 border-t border-border pt-1.5">
          {tags.slice(0, 3).map((t) => (
            <span
              key={t.label}
              className={`rounded-sm px-1.5 py-0.5 font-mono text-2xs ${
                t.category === 'topic'
                  ? 'border border-indigo-500/40 bg-indigo-500/10 text-indigo-400'
                  : t.category === 'importance'
                  ? 'border border-amber-500/40 bg-amber-500/10 text-amber-400'
                  : 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
              }`}
            >
              #{t.label}
            </span>
          ))}
          {tags.length > 3 && (
            <span className="font-mono text-2xs text-dim">
              +{tags.length - 3}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
