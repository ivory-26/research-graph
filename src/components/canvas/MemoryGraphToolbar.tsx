import React, { useState } from 'react';
import {
  SlidersHorizontal,
  RotateCcw,
  Sparkles,
  Eye,
  Maximize2,
  Lock,
  Unlock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { cn } from '../../lib/utils';

export interface MemoryGraphSettings {
  repulsion: number;
  linkDistance: number;
  nodeSize: number;
  linkThickness: number;
  labelVisibility: 'selective' | 'always' | 'off';
  clusterHighlighting: boolean;
}

interface MemoryGraphToolbarProps {
  activeFilter: string;
  onFilterChange: (filter: string) => void;
  settings: MemoryGraphSettings;
  onSettingsChange: (settings: MemoryGraphSettings) => void;
  onResetLayout: () => void;
  onFitView: () => void;
  isLocked: boolean;
  onToggleLock: () => void;
  onAnimateLayout: () => void;
  nodeCounts: {
    all: number;
    source: number;
    claim: number;
    method: number;
    dataset: number;
    run: number;
    result: number;
  };
}

export const MemoryGraphToolbar: React.FC<MemoryGraphToolbarProps> = ({
  activeFilter,
  onFilterChange,
  settings,
  onSettingsChange,
  onResetLayout,
  onFitView,
  isLocked,
  onToggleLock,
  onAnimateLayout,
  nodeCounts,
}) => {
  const [isPhysicsOpen, setIsPhysicsOpen] = useState(false);

  const filters = [
    { id: 'all', label: 'All', dotClass: '', count: nodeCounts.all },
    { id: 'sources', label: 'Sources', dotClass: 'bg-sky-400', count: nodeCounts.source },
    { id: 'claims', label: 'Claims', dotClass: 'bg-brand', count: nodeCounts.claim },
    { id: 'methods', label: 'Methods', dotClass: 'bg-violet-400', count: nodeCounts.method },
    { id: 'datasets', label: 'Datasets', dotClass: 'bg-pink-400', count: nodeCounts.dataset },
    { id: 'runs', label: 'Runs', dotClass: 'bg-status-warn', count: nodeCounts.run },
    { id: 'results', label: 'Results', dotClass: 'bg-status-ok', count: nodeCounts.result },
  ];

  return (
    <div className="relative flex max-w-full flex-col gap-1.5 pointer-events-auto select-none">
      {/* Hairline-Divided Segmented Toolbar */}
      <div className="flex max-w-full flex-wrap items-stretch rounded-machined border border-border bg-card/95 divide-x divide-border shadow-xl backdrop-blur-xl overflow-hidden">
        <div className="flex flex-wrap items-center divide-x divide-border">
          {filters.map((f) => {
            const isActive = activeFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onFilterChange(f.id)}
                className={cn(
                  'flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono tabular-nums transition-colors cursor-pointer',
                  isActive
                    ? 'bg-foreground text-background font-bold'
                    : 'text-muted-foreground hover:text-foreground hover:bg-surface-hover',
                )}
              >
                {f.id !== 'all' && <span className={cn('size-1.5 rounded-specimen', f.dotClass)} />}
                <span>{f.label}</span>
                <span className="opacity-70">({f.count})</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setIsPhysicsOpen(!isPhysicsOpen)}
          className={cn(
            'flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono transition-colors cursor-pointer',
            isPhysicsOpen
              ? 'bg-brand-muted text-brand font-semibold'
              : 'text-muted-foreground hover:text-foreground hover:bg-surface-hover',
          )}
          title="Adjust Force Simulation Physics"
        >
          <SlidersHorizontal className="size-3.5" />
          <span className="hidden sm:inline">Physics</span>
          {isPhysicsOpen ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
        </button>

        <button
          type="button"
          onClick={onAnimateLayout}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono text-muted-foreground hover:text-brand hover:bg-surface-hover transition-colors cursor-pointer"
          title="Animate Force Relaxation"
        >
          <Sparkles className="size-3.5 text-brand" />
          <span className="hidden sm:inline">Relax</span>
        </button>

        <button
          type="button"
          onClick={onResetLayout}
          className="px-2 py-1.5 text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
          title="Reset to Force-Directed Layout"
          aria-label="Reset Layout"
        >
          <RotateCcw className="size-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleLock}
          className={cn(
            'px-2 py-1.5 transition-colors cursor-pointer hover:bg-surface-hover',
            isLocked ? 'text-brand' : 'text-muted-foreground hover:text-foreground',
          )}
          title={isLocked ? 'Unlock canvas navigation' : 'Lock canvas navigation'}
          aria-label={isLocked ? 'Unlock canvas navigation' : 'Lock canvas navigation'}
        >
          {isLocked ? <Lock className="size-3.5" /> : <Unlock className="size-3.5" />}
        </button>

        <button
          type="button"
          onClick={onFitView}
          className="px-2 py-1.5 text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
          title="Fit view to graph"
          aria-label="Fit view to graph"
        >
          <Maximize2 className="size-3.5" />
        </button>
      </div>

      {/* Expandable Physics & Exploration Drawer */}
      {isPhysicsOpen && (
        <div className="rounded-specimen border border-border bg-card/95 p-3.5 shadow-2xl backdrop-blur-2xl animate-fade-in w-72 space-y-3 font-mono text-xs">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="font-bold text-foreground uppercase tracking-wider">
              Force Engine Tuning
            </span>
            <span className="text-xs text-muted-foreground">Dynamics</span>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-muted-foreground tabular-nums">
              <span>Node Repulsion</span>
              <span className="text-foreground">{settings.repulsion}</span>
            </div>
            <input
              type="range"
              min="800"
              max="4500"
              step="100"
              value={settings.repulsion}
              onChange={(e) =>
                onSettingsChange({ ...settings, repulsion: Number(e.target.value) })
              }
              className="w-full h-1.5 rounded-specimen bg-secondary appearance-none cursor-pointer accent-brand"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-muted-foreground tabular-nums">
              <span>Link Distance</span>
              <span className="text-foreground">{settings.linkDistance}px</span>
            </div>
            <input
              type="range"
              min="80"
              max="280"
              step="10"
              value={settings.linkDistance}
              onChange={(e) =>
                onSettingsChange({ ...settings, linkDistance: Number(e.target.value) })
              }
              className="w-full h-1.5 rounded-specimen bg-secondary appearance-none cursor-pointer accent-brand"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-muted-foreground tabular-nums">
              <span>Node Scale</span>
              <span className="text-foreground">{settings.nodeSize.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min="0.7"
              max="1.6"
              step="0.1"
              value={settings.nodeSize}
              onChange={(e) =>
                onSettingsChange({ ...settings, nodeSize: Number(e.target.value) })
              }
              className="w-full h-1.5 rounded-specimen bg-secondary appearance-none cursor-pointer accent-brand"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-muted-foreground tabular-nums">
              <span>Link Thickness</span>
              <span className="text-foreground">{settings.linkThickness}px</span>
            </div>
            <input
              type="range"
              min="1"
              max="4"
              step="0.5"
              value={settings.linkThickness}
              onChange={(e) =>
                onSettingsChange({ ...settings, linkThickness: Number(e.target.value) })
              }
              className="w-full h-1.5 rounded-specimen bg-secondary appearance-none cursor-pointer accent-brand"
            />
          </div>

          <div className="space-y-1.5 pt-2 border-t border-border">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Eye className="size-3.5" />
              <span>Labels</span>
            </div>
            <div className="grid grid-cols-3 rounded-machined border border-border divide-x divide-border overflow-hidden">
              {(['selective', 'always', 'off'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onSettingsChange({ ...settings, labelVisibility: mode })}
                  className={cn(
                    'py-1.5 text-center capitalize transition-colors cursor-pointer',
                    settings.labelVisibility === mode
                      ? 'bg-brand-muted text-brand font-bold'
                      : 'text-muted-foreground hover:text-foreground hover:bg-surface-hover',
                  )}
                >
                  {mode === 'selective' ? 'Hubs/Hover' : mode}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-border">
            <span className="text-muted-foreground">Cluster Glow</span>
            <button
              type="button"
              onClick={() =>
                onSettingsChange({
                  ...settings,
                  clusterHighlighting: !settings.clusterHighlighting,
                })
              }
              className={cn(
                'rounded-specimen px-2 py-0.5 border text-xs transition-colors cursor-pointer',
                settings.clusterHighlighting
                  ? 'border-status-ok/50 bg-status-ok/15 text-status-ok font-bold'
                  : 'border-border text-muted-foreground',
              )}
            >
              {settings.clusterHighlighting ? 'ENABLED' : 'DISABLED'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
