import React, { useEffect, useState, useRef } from 'react';
import type { WorkspaceEdge, WorkspaceNode } from '../../data/demoWorkspace';
import { NODE_CATEGORY_THEMES } from '../canvas/MemoryNode';
import { resolveEdgeEvidence } from './evidence-view';
import type { NodeTag, NodeType, TagCategory } from '../../shared/types';
import {
  Check,
  Copy,
  X as XIcon,
  ArrowRight,
  ArrowLeft,
  FileText,
  Target,
  Cpu,
  Database,
  Play,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Layers,
  StickyNote,
  Tag,
  Plus,
  Save,
  UserCheck,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { cn } from '../../lib/utils';

interface EvidencePanelProps {
  edge?: WorkspaceEdge | null;
  node?: WorkspaceNode | null;
  allNodes?: WorkspaceNode[];
  allEdges?: WorkspaceEdge[];
  onSelectNode?: (nodeId: string) => void;
  onSelectEdge?: (edgeId: string) => void;
  onUpdateStatus?: (edgeId: string, newStatus: 'accepted' | 'rejected') => void;
  onUpdateNote?: (
    nodeId: string,
    updates: { title?: string; body?: string; tags?: NodeTag[] },
  ) => Promise<void>;
  workspaceTags?: NodeTag[];
  isDatabaseWorkspace?: boolean;
  onClose?: () => void;
}

const NODE_DOT_CLASS: Record<NodeType, string> = {
  source: 'bg-sky-400',
  claim: 'bg-brand',
  method: 'bg-violet-400',
  dataset: 'bg-pink-400',
  run: 'bg-status-warn',
  result: 'bg-status-ok',
  note: 'bg-amber-400',
};

const NODE_ICON_CLASS: Record<NodeType, string> = {
  source: 'text-sky-400',
  claim: 'text-brand',
  method: 'text-violet-400',
  dataset: 'text-pink-400',
  run: 'text-status-warn',
  result: 'text-status-ok',
  note: 'text-amber-400',
};

const NODE_BADGE_VARIANT: Record<NodeType, 'brand' | 'success' | 'warning' | 'secondary' | 'outline'> = {
  source: 'outline',
  claim: 'brand',
  method: 'secondary',
  dataset: 'outline',
  run: 'warning',
  result: 'success',
  note: 'warning',
};

export const EvidencePanel: React.FC<EvidencePanelProps> = ({
  edge,
  node,
  allNodes = [],
  allEdges = [],
  onSelectNode,
  onSelectEdge,
  onUpdateStatus,
  onUpdateNote,
  workspaceTags = [],
  isDatabaseWorkspace = false,
  onClose,
}) => {
  const [copiedQuote, setCopiedQuote] = useState<{ edgeId: string } | null>(null);
  const datasetNode = allNodes.find((n) => n.type === 'dataset');

  const [noteTitle, setNoteTitle] = useState(node?.title || '');
  const [noteBody, setNoteBody] = useState<string>(
    (node?.data?.body as string) || (node?.data?.text as string) || '',
  );
  const [localTags, setLocalTags] = useState<NodeTag[]>(node?.tags || []);
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const inFlightPromiseRef = useRef<Promise<void> | null>(null);
  const [newTagLabel, setNewTagLabel] = useState('');
  const [newTagCategory, setNewTagCategory] = useState<TagCategory>('topic');

  useEffect(() => {
    if (node) {
      setNoteTitle(node.title || '');
      setNoteBody((node.data?.body as string) || (node.data?.text as string) || '');
      setLocalTags(node.tags || []);
      setSaveSuccess(false);
      setNewTagLabel('');
    }
  }, [node?.id, node?.title, node?.data?.body, node?.data?.text, node?.tags]);

  const handleSaveNote = async (tagsOverride?: NodeTag[]) => {
    if (!node || node.type !== 'note' || !onUpdateNote) return;
    const trimmedBody = noteBody.trim();
    if (!trimmedBody) {
      setSaveError('Note body cannot be empty');
      setTimeout(() => setSaveError(null), 3000);
      return;
    }

    if (inFlightPromiseRef.current) {
      try {
        await inFlightPromiseRef.current;
      } catch {
        // continue with latest state
      }
    }

    setIsSavingNote(true);
    setSaveSuccess(false);
    setSaveError(null);

    const executeSave = async () => {
      try {
        const tagsToSave = tagsOverride ?? localTags;
        await onUpdateNote(node.id, {
          title: noteTitle.trim() || node.title,
          body: trimmedBody,
          tags: tagsToSave,
        });
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2200);
      } catch (err: unknown) {
        setSaveError(err instanceof Error ? err.message : 'Failed to save note');
        setTimeout(() => setSaveError(null), 3000);
      } finally {
        setIsSavingNote(false);
        inFlightPromiseRef.current = null;
      }
    };

    const promise = executeSave();
    inFlightPromiseRef.current = promise;
    await promise;
  };

  const handleInputBlur = (e: React.FocusEvent) => {
    if (e.relatedTarget && (e.relatedTarget as HTMLElement).closest('button')) {
      return;
    }
    if (inFlightPromiseRef.current) return;
    if (
      noteTitle.trim() === (node?.title || '') &&
      noteBody.trim() === ((node?.data?.body as string) || (node?.data?.text as string) || '')
    ) {
      return;
    }
    void handleSaveNote();
  };

  const handleAddTag = async (labelToAdd?: string, catToAdd?: TagCategory) => {
    const raw = (labelToAdd ?? newTagLabel).trim();
    if (!raw) return;
    const cat = catToAdd ?? newTagCategory;
    const normalized = raw
      .toLowerCase()
      .replace(/[\s_]+/g, '-')
      .replace(/[^a-z0-9-]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');

    if (!normalized) return;
    if (localTags.some((t) => t.label === normalized)) return;

    const nextTags = [...localTags, { label: normalized, category: cat }];
    setLocalTags(nextTags);
    setNewTagLabel('');

    if (node?.type === 'note' && onUpdateNote) {
      await handleSaveNote(nextTags);
    }
  };

  const handleRemoveTag = async (label: string) => {
    const nextTags = localTags.filter((t) => t.label !== label);
    setLocalTags(nextTags);
    if (node?.type === 'note' && onUpdateNote) {
      await handleSaveNote(nextTags);
    }
  };

  useEffect(() => {
    if (!copiedQuote) return;
    const timer = setTimeout(() => setCopiedQuote(null), 1800);
    return () => clearTimeout(timer);
  }, [copiedQuote]);

  // Empty selection -> Workspace & Variables Inspector
  if (!node && !edge) {
    return (
      <aside className="w-full lg:w-90 shrink-0 max-lg:absolute max-lg:inset-0 max-lg:z-40 border-l border-border bg-card p-5 flex flex-col gap-4 text-card-foreground overflow-y-auto animate-fade-in select-text">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Layers className="size-4 text-brand" />
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              WORKSPACE &amp; VARIABLES
            </div>
          </div>
          {onClose && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={onClose}
              title="Close inspector"
              aria-label="Close inspector"
            >
              <XIcon className="size-3.5" />
            </Button>
          )}
        </div>

        <p className="text-sm text-muted-foreground leading-relaxed">
          Select any node or edge to inspect source chunks, variables, or review lineage.
        </p>

        {datasetNode && (
          <div className="rounded-specimen border border-border bg-secondary/30 divide-y divide-border font-mono text-xs tabular-nums">
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
              <span className="text-muted-foreground">Dataset</span>
              <span className="text-right text-foreground font-semibold">
                {datasetNode.data.name || datasetNode.title}
              </span>
            </div>
            {datasetNode.data.rows != null && (
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <span className="text-muted-foreground">Dimensions</span>
                <span className="text-foreground">
                  {datasetNode.data.rows} rows
                  {datasetNode.data.features != null && ` × ${datasetNode.data.features} features`}
                </span>
              </div>
            )}
            {datasetNode.data.noiseColumns && (
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <span className="text-muted-foreground">Noise variables</span>
                <span className="text-right text-foreground">{datasetNode.data.noiseColumns}</span>
              </div>
            )}
          </div>
        )}

        {allNodes.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              GRAPH NODES ({allNodes.length})
            </div>
            <div className="border border-border rounded-specimen divide-y divide-border max-h-60 overflow-y-auto bg-background">
              {allNodes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onSelectNode?.(n.id)}
                  className="w-full hover:bg-surface-hover transition-colors px-3 py-2 text-left flex items-center justify-between text-xs cursor-pointer"
                >
                  <div className="flex items-center gap-2 truncate">
                    <span
                      className={cn(
                        'size-2 rounded-specimen shrink-0',
                        NODE_DOT_CLASS[n.type] ?? 'bg-brand',
                      )}
                    />
                    <span className="text-foreground truncate max-w-52">{n.title}</span>
                  </div>
                  <span className="text-xs font-mono uppercase text-muted-foreground ml-2 shrink-0">
                    {n.type}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>
    );
  }

  // SCENARIO 1: NODE INSPECTOR
  if (node) {
    const nodeType: NodeType = node.type || 'source';
    const theme = NODE_CATEGORY_THEMES[nodeType] || NODE_CATEGORY_THEMES.source;
    const iconColor = NODE_ICON_CLASS[nodeType] ?? 'text-brand';

    const incomingEdges = allEdges.filter((e) => e.target === node.id);
    const outgoingEdges = allEdges.filter((e) => e.source === node.id);
    const totalConnections = incomingEdges.length + outgoingEdges.length;

    const connectedNeighborIds = Array.from(
      new Set([...incomingEdges.map((e) => e.source), ...outgoingEdges.map((e) => e.target)]),
    );
    const neighborNodes = allNodes.filter((n) => connectedNeighborIds.includes(n.id));

    const getIcon = () => {
      switch (nodeType) {
        case 'source':
          return <FileText className={cn('size-4', iconColor)} />;
        case 'claim':
          return <Target className={cn('size-4', iconColor)} />;
        case 'method':
          return <Cpu className={cn('size-4', iconColor)} />;
        case 'dataset':
          return <Database className={cn('size-4', iconColor)} />;
        case 'run':
          return <Play className={cn('size-4 fill-current', iconColor)} />;
        case 'result':
          return <CheckCircle2 className={cn('size-4', iconColor)} />;
        case 'note':
          return <StickyNote className={cn('size-4', iconColor)} />;
        default:
          return <Layers className={cn('size-4', iconColor)} />;
      }
    };

    const canEditTags = isDatabaseWorkspace && node.type === 'note';
    const displayTags = localTags;
    const topicTags = displayTags.filter((t) => t.category === 'topic');
    const importanceTags = displayTags.filter((t) => t.category === 'importance');
    const sourceTypeTags = displayTags.filter((t) => t.category === 'source_type');
    const availableSuggestions = workspaceTags.filter(
      (wt) => !displayTags.some((dt) => dt.label === wt.label),
    );

    return (
      <aside className="w-full lg:w-90 shrink-0 max-lg:absolute max-lg:inset-0 max-lg:z-40 border-l border-border bg-card p-5 flex flex-col gap-4 text-card-foreground overflow-y-auto animate-fade-in select-text">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            {getIcon()}
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              ENTITY INSPECTOR
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={NODE_BADGE_VARIANT[nodeType] ?? 'outline'}>{theme.name}</Badge>
            {onClose && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={onClose}
                title="Close inspector"
                aria-label="Close inspector"
              >
                <XIcon className="size-3.5" />
              </Button>
            )}
          </div>
        </div>

        <div>
          <h3
            className={cn(
              'text-base font-semibold text-foreground leading-snug',
              nodeType === 'source' && 'font-serif',
            )}
          >
            {node.title}
          </h3>
          <div className="text-xs text-muted-foreground font-mono mt-1 flex items-center gap-2 tabular-nums">
            <span className="truncate">ID: {node.id}</span>
            <span>·</span>
            <span>{totalConnections} edges</span>
          </div>
        </div>

        {/* Details Spec Plate */}
        <div className="rounded-specimen border border-border bg-secondary/25 p-3.5 space-y-2.5">
          {node.data?.text && (
            <div className="text-sm leading-relaxed text-foreground">{node.data.text}</div>
          )}
          {node.data?.summary && (
            <div className="text-xs leading-relaxed text-muted-foreground">{node.data.summary}</div>
          )}
          {node.data?.doi && (
            <div className="flex items-center justify-between text-xs font-mono border-t border-border pt-2">
              <span className="text-muted-foreground">DOI</span>
              <a
                href={node.data.url || `https://doi.org/${node.data.doi}`}
                target="_blank"
                rel="noreferrer"
                className="text-brand hover:underline flex items-center gap-1 font-semibold"
              >
                <span>{node.data.doi}</span>
                <ExternalLink className="size-3" />
              </a>
            </div>
          )}
          {node.data?.sha256 && (
            <details className="border-t border-border pt-2 text-xs font-mono">
              <summary className="cursor-pointer flex items-center justify-between text-muted-foreground hover:text-foreground">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="size-3.5 text-brand" />
                  <span>SHA-256 Digest</span>
                </span>
                <span className="text-foreground">{String(node.data.sha256).slice(0, 10)}…</span>
              </summary>
              <div className="mt-1 break-all text-xs text-muted-foreground">
                {String(node.data.sha256)}
              </div>
            </details>
          )}
          {node.data?.library && (
            <div className="flex items-center justify-between text-xs font-mono border-t border-border pt-2">
              <span className="text-muted-foreground">Library</span>
              <span className="text-foreground font-semibold">{node.data.library}</span>
            </div>
          )}
          {(node.data?.verdict || node.data?.isPreview) && (
            <div className="flex items-center justify-between text-xs font-mono border-t border-border pt-2">
              <span className="text-muted-foreground">Status</span>
              <Badge variant="secondary">
                {String(node.data.verdict || 'PREVIEW').toUpperCase()}
              </Badge>
            </div>
          )}

          {node.data?.rows && (
            <div className="border-t border-border pt-2 space-y-1 font-mono text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Dataset</span>
                <span className="text-foreground font-semibold">
                  {node.data.name || node.title}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Dimensions</span>
                <span className="text-foreground font-semibold">
                  {node.data.rows} rows
                  {node.data.features != null && ` × ${node.data.features} features`}
                </span>
              </div>
              {node.data.noiseColumns && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Noise Variables</span>
                  <span className="text-brand font-semibold">{node.data.noiseColumns}</span>
                </div>
              )}
            </div>
          )}

          {node.data?.parameter && (
            <div className="border-t border-border pt-2 space-y-1.5 font-mono text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Importance Method</span>
                <span className="text-brand font-bold uppercase">
                  {node.data.parameter.importance_method}
                </span>
              </div>
              {node.data.singleParamDiff && (
                <div className="rounded-specimen text-xs text-brand bg-brand-muted p-2 border border-brand/30">
                  {node.data.singleParamDiff}
                </div>
              )}
              {node.data.durationMs && node.data.sandboxId && (
                <div className="flex justify-between text-xs tabular-nums">
                  <span className="text-muted-foreground">Sandbox Execution</span>
                  <span className="text-foreground">
                    {node.data.durationMs}ms ({node.data.sandboxId})
                  </span>
                </div>
              )}
            </div>
          )}

          {node.data?.metrics && (
            <div className="border-t border-border pt-2 space-y-1.5 font-mono text-xs tabular-nums">
              <div className="text-foreground uppercase font-bold">Target Variables (Spec)</div>
              <div className="border border-border rounded-specimen divide-y divide-border bg-background">
                {Object.entries(node.data.metrics).map(([k, v]) => (
                  <div key={k} className="flex justify-between px-2.5 py-1.5">
                    <span className="text-muted-foreground">{k}</span>
                    <span className="text-status-ok font-bold">{String(v)}</span>
                  </div>
                ))}
              </div>
              {node.data.criteria && (
                <div className="flex justify-between text-xs text-muted-foreground border-t border-border pt-1.5">
                  <span>Criteria</span>
                  <code className="text-status-ok font-bold">{node.data.criteria}</code>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Auditor Note Editor */}
        {nodeType === 'note' && (
          <div className="rounded-specimen border border-status-warn/40 border-l-4 border-l-status-warn bg-status-warn/5 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase font-bold text-status-warn flex items-center gap-1.5">
                <StickyNote className="size-3.5" />
                <span>Auditor Note Editor</span>
              </span>
              {saveSuccess && (
                <span className="text-xs text-status-ok font-bold flex items-center gap-1">
                  <Check className="size-3" /> Saved
                </span>
              )}
              {saveError && <span className="text-xs text-destructive font-bold">{saveError}</span>}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-mono uppercase text-muted-foreground block">
                Note Title
              </label>
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                onBlur={handleInputBlur}
                placeholder="Note title..."
                className="w-full rounded-machined border border-input bg-background px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-ring"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-mono uppercase text-muted-foreground block">
                Note Body / Annotation
              </label>
              <textarea
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                onBlur={handleInputBlur}
                rows={4}
                placeholder="Write observations..."
                className="w-full rounded-machined border border-input bg-background px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-ring resize-y"
              />
            </div>

            <div className="flex justify-end pt-1">
              <Button
                type="button"
                size="xs"
                onClick={() => void handleSaveNote()}
                disabled={isSavingNote}
              >
                <Save className="size-3" />
                <span>{isSavingNote ? 'Saving…' : 'Save Note'}</span>
              </Button>
            </div>
          </div>
        )}

        {/* Tags */}
        <div className="rounded-specimen border border-border bg-secondary/25 p-3.5 space-y-2.5 font-mono">
          <div className="flex items-center justify-between border-b border-border pb-1.5">
            <div className="text-xs uppercase text-muted-foreground flex items-center gap-1.5">
              <Tag className="size-3.5 text-status-warn" />
              <span>TAGS &amp; CATEGORIES ({displayTags.length})</span>
            </div>
            {!isDatabaseWorkspace && <Badge variant="outline">Offline</Badge>}
          </div>

          {displayTags.length > 0 ? (
            <div className="space-y-2">
              {topicTags.length > 0 && (
                <div className="space-y-1">
                  <div className="text-xs uppercase text-brand font-bold">Topic</div>
                  <div className="flex flex-wrap gap-1.5">
                    {topicTags.map((t) => (
                      <Badge key={t.label} variant="brand">
                        <span>#{t.label}</span>
                        {canEditTags && (
                          <button
                            type="button"
                            onClick={() => void handleRemoveTag(t.label)}
                            className="ml-0.5 hover:opacity-75 cursor-pointer"
                            title="Remove tag"
                          >
                            ×
                          </button>
                        )}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {importanceTags.length > 0 && (
                <div className="space-y-1">
                  <div className="text-xs uppercase text-status-warn font-bold">Importance</div>
                  <div className="flex flex-wrap gap-1.5">
                    {importanceTags.map((t) => {
                      const isHigh = ['p0', 'critical', 'high', 'p1'].includes(
                        t.label.toLowerCase(),
                      );
                      return (
                        <Badge key={t.label} variant={isHigh ? 'destructive' : 'warning'}>
                          <span>{t.label.toUpperCase()}</span>
                          {canEditTags && (
                            <button
                              type="button"
                              onClick={() => void handleRemoveTag(t.label)}
                              className="ml-0.5 hover:opacity-75 cursor-pointer"
                              title="Remove tag"
                            >
                              ×
                            </button>
                          )}
                        </Badge>
                      );
                    })}
                  </div>
                </div>
              )}

              {sourceTypeTags.length > 0 && (
                <div className="space-y-1">
                  <div className="text-xs uppercase text-status-ok font-bold">Source Type</div>
                  <div className="flex flex-wrap gap-1.5">
                    {sourceTypeTags.map((t) => (
                      <Badge key={t.label} variant="success">
                        <span>{t.label}</span>
                        {canEditTags && (
                          <button
                            type="button"
                            onClick={() => void handleRemoveTag(t.label)}
                            className="ml-0.5 hover:opacity-75 cursor-pointer"
                            title="Remove tag"
                          >
                            ×
                          </button>
                        )}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs text-muted-foreground italic">
              {isDatabaseWorkspace ? 'No tags assigned.' : 'No tags in fixture.'}
            </div>
          )}

          {canEditTags ? (
            <div className="pt-2 border-t border-border space-y-2">
              <div className="flex gap-1.5">
                <select
                  value={newTagCategory}
                  onChange={(e) => setNewTagCategory(e.target.value as TagCategory)}
                  className="rounded-machined border border-input bg-background px-2 py-1 text-xs text-foreground outline-none"
                >
                  <option value="topic">Topic</option>
                  <option value="importance">Importance</option>
                  <option value="source_type">Source Type</option>
                </select>
                <input
                  type="text"
                  value={newTagLabel}
                  onChange={(e) => setNewTagLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAddTag();
                    }
                  }}
                  placeholder="tag-label"
                  className="flex-1 rounded-machined border border-input bg-background px-2 py-1 text-xs text-foreground outline-none focus:border-ring"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon-xs"
                  onClick={() => void handleAddTag()}
                  title="Add tag"
                >
                  <Plus className="size-3" />
                </Button>
              </div>

              {availableSuggestions.length > 0 && (
                <div className="text-xs text-muted-foreground flex items-center gap-1 flex-wrap pt-0.5">
                  <span>Suggestions:</span>
                  {availableSuggestions.slice(0, 6).map((st) => (
                    <button
                      key={st.label}
                      type="button"
                      onClick={() => void handleAddTag(st.label, st.category)}
                      className="rounded-specimen border border-border bg-background px-1.5 py-0.5 hover:border-brand hover:text-brand transition-colors cursor-pointer"
                    >
                      +{st.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            !isDatabaseWorkspace && (
              <div className="text-xs text-muted-foreground pt-1 border-t border-border">
                Tag creation disabled in fixture mode.
              </div>
            )
          )}
        </div>

        {/* Incoming & Outgoing Relationships */}
        {incomingEdges.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-mono uppercase text-muted-foreground flex items-center gap-1">
              <ArrowLeft className="size-3.5 text-brand" />
              <span>INCOMING RELATIONSHIPS ({incomingEdges.length})</span>
            </div>
            <div className="border border-border rounded-specimen divide-y divide-border bg-background">
              {incomingEdges.map((e) => {
                const srcNode = allNodes.find((n) => n.id === e.source);
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => onSelectEdge?.(e.id)}
                    className="w-full hover:bg-surface-hover cursor-pointer transition-colors px-3 py-2 flex items-center justify-between text-xs font-mono text-left tabular-nums"
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="uppercase font-bold text-brand">{e.relation}</span>
                      <span className="text-muted-foreground">from</span>
                      <span className="text-foreground truncate max-w-36">
                        {srcNode?.title || e.source}
                      </span>
                    </div>
                    {e.confidence && (
                      <span className="text-muted-foreground ml-2 shrink-0">
                        {Math.round(e.confidence * 100)}%
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {outgoingEdges.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-mono uppercase text-muted-foreground flex items-center gap-1">
              <ArrowRight className="size-3.5 text-brand" />
              <span>OUTGOING RELATIONSHIPS ({outgoingEdges.length})</span>
            </div>
            <div className="border border-border rounded-specimen divide-y divide-border bg-background">
              {outgoingEdges.map((e) => {
                const tgtNode = allNodes.find((n) => n.id === e.target);
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => onSelectEdge?.(e.id)}
                    className="w-full hover:bg-surface-hover cursor-pointer transition-colors px-3 py-2 flex items-center justify-between text-xs font-mono text-left tabular-nums"
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="uppercase font-bold text-status-ok">{e.relation}</span>
                      <span className="text-muted-foreground">to</span>
                      <span className="text-foreground truncate max-w-36">
                        {tgtNode?.title || e.target}
                      </span>
                    </div>
                    {e.confidence && (
                      <span className="text-muted-foreground ml-2 shrink-0">
                        {Math.round(e.confidence * 100)}%
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {neighborNodes.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-mono uppercase text-muted-foreground">
              CONNECTED NODES ({neighborNodes.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {neighborNodes.map((nbr) => (
                <button
                  key={nbr.id}
                  type="button"
                  onClick={() => onSelectNode?.(nbr.id)}
                  className="flex items-center gap-1.5 rounded-machined px-2 py-1 text-xs font-mono border border-border bg-background hover:border-border-strong hover:text-foreground transition-colors cursor-pointer"
                >
                  <span
                    className={cn(
                      'size-2 rounded-specimen shrink-0',
                      NODE_DOT_CLASS[nbr.type] ?? 'bg-brand',
                    )}
                  />
                  <span className="truncate max-w-32">{nbr.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>
    );
  }

  // SCENARIO 2: EDGE EVIDENCE INSPECTOR
  const relation = edge?.relation || 'supports';
  const status = edge?.status ?? 'unknown';
  const confidence = edge?.confidence ? `conf ${edge.confidence.toFixed(2)}` : null;
  const evidence = resolveEdgeEvidence(edge, allNodes);
  const sourceName = edge?.sourceTitle || 'Source';
  const targetName = edge?.targetTitle || 'Target';
  const rationale = edge?.rationale || 'Graph edge relationship.';

  const isAccepted = status === 'accepted';
  const isRejected = status === 'rejected';

  return (
    <aside className="w-full lg:w-90 shrink-0 max-lg:absolute max-lg:inset-0 max-lg:z-40 border-l border-border bg-card p-5 flex flex-col gap-4 text-card-foreground overflow-y-auto animate-fade-in select-text">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
          CITATION &amp; EVIDENCE INSPECTOR
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={isAccepted ? 'success' : isRejected ? 'destructive' : 'secondary'}>
            {status.toUpperCase()}
          </Badge>
          {onClose && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={onClose}
              title="Close inspector"
              aria-label="Close inspector"
            >
              <XIcon className="size-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Relation & Confidence Badges */}
      <div className="flex gap-2 flex-wrap">
        <Badge variant="brand">{relation}</Badge>
        <Badge variant={isAccepted ? 'default' : isRejected ? 'destructive' : 'outline'}>
          {status}
        </Badge>
        {confidence && <Badge variant="outline">{confidence}</Badge>}
      </div>

      {/* Persisted Edge Review Information */}
      {(edge?.reviewedBy || edge?.reviewedAt) && (
        <div className="flex items-center gap-2 rounded-specimen border border-status-ok/35 bg-status-ok/10 p-2.5 text-xs font-mono text-foreground">
          <UserCheck className="size-3.5 text-status-ok shrink-0" />
          <div className="truncate">
            <span>Reviewed by </span>
            <strong className="font-semibold">{edge.reviewedBy || 'Authenticated User'}</strong>
            {edge.reviewedAt && (
              <span className="text-muted-foreground">
                {' '}
                · {new Date(edge.reviewedAt).toLocaleDateString()}
              </span>
            )}
          </div>
        </div>
      )}

      {/* From -> To */}
      <div className="text-sm leading-snug font-mono">
        <span className="text-foreground font-semibold">{sourceName}</span>{' '}
        <span className="text-muted-foreground">→</span>{' '}
        <span className="text-foreground font-semibold">{targetName}</span>
      </div>

      {/* Source evidence chunk or run evidence */}
      {evidence.kind === 'quote' ? (
        <div className="rounded-specimen border border-border border-l-4 border-l-brand bg-secondary/25 p-4 space-y-3">
          {evidence.sourceTitle && (
            <div className="text-xs font-semibold text-muted-foreground">{evidence.sourceTitle}</div>
          )}
          <div className="text-sm leading-relaxed text-foreground font-serif italic">
            &ldquo;{evidence.quote}&rdquo;
          </div>
          <div className="font-mono text-xs text-muted-foreground border-t border-border pt-2.5 flex items-center justify-between gap-2 tabular-nums">
            <span>
              EVIDENCE CHUNK · PAGE {evidence.page}
              {evidence.chunkNumber !== null && ` · #${evidence.chunkNumber}`}
              {evidence.charStart !== null &&
                evidence.charEnd !== null &&
                ` · CHUNK CHARS ${evidence.charStart}–${evidence.charEnd}`}
            </span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={async () => {
                try {
                  if (!edge || !navigator.clipboard?.writeText) return;
                  await navigator.clipboard.writeText(evidence.quote);
                  setCopiedQuote({ edgeId: edge.id });
                } catch {
                  // Ignore clipboard rejection
                }
              }}
              title="Copy evidence text to clipboard"
            >
              <Copy className="size-3" />
              <span>{copiedQuote?.edgeId === edge?.id ? 'Copied' : 'Copy'}</span>
            </Button>
          </div>
        </div>
      ) : evidence.kind === 'run' ? (
        <div className="rounded-specimen border border-border border-l-4 border-l-status-warn bg-secondary/25 p-4 space-y-2 font-mono">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase text-status-warn flex items-center gap-1.5">
              <Play className="size-3 fill-current" />
              <span>Run-Evidenced Relation</span>
            </span>
            {evidence.status && <Badge variant="warning">{evidence.status}</Badge>}
          </div>
          <div className="space-y-0.5">
            <div className="text-xs text-foreground font-semibold">{evidence.label}</div>
            {evidence.sublabel && (
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                {evidence.sublabel}
              </div>
            )}
          </div>
          <div className="text-xs text-muted-foreground">
            {'This relation rests on run '}
            <span className="text-foreground font-semibold">{evidence.runId}</span>
            {evidence.attempt !== null ? ` (attempt ${evidence.attempt}).` : '.'}
          </div>
          {evidence.mode && (
            <div className="text-xs text-muted-foreground">
              Mode: <span className="text-foreground uppercase">{evidence.mode}</span>
            </div>
          )}
          {evidence.nodeId ? (
            <button
              type="button"
              onClick={() => onSelectNode?.(evidence.nodeId as string)}
              className="text-xs text-brand hover:underline flex items-center gap-1 pt-1 cursor-pointer"
            >
              <span>Inspect run node</span>
              <ArrowRight className="size-3" />
            </button>
          ) : (
            <div className="text-xs text-muted-foreground">
              The run row is evidence, but its node is not in the loaded graph.
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-specimen bg-destructive/10 border border-destructive/40 p-4 text-xs font-mono space-y-1.5">
          <div className="font-bold uppercase text-destructive flex items-center gap-1.5">
            <XIcon className="size-3.5" />
            <span>Evidence unavailable</span>
          </div>
          <div className="text-foreground">
            {evidence.reason === 'quote_without_page'
              ? 'The cited passage has no page number, so it is not presented as verified evidence.'
              : evidence.reason === 'run_not_in_graph'
                ? 'The cited run is not in the loaded graph, so its identity cannot be shown.'
                : 'No quote, page or run is recorded for this edge.'}
          </div>
          {evidence.reference && (
            <div className="text-muted-foreground">
              Reference: <span className="text-foreground">{evidence.reference}</span>
            </div>
          )}
          {isAccepted && (
            <div className="text-destructive">
              An accepted edge must open to a quote with a page, or to a named run.
            </div>
          )}
        </div>
      )}

      {/* Rationale */}
      <div className="space-y-1">
        <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
          AUDIT RATIONALE
        </div>
        <div className="text-xs leading-relaxed text-muted-foreground">{rationale}</div>
      </div>

      {/* Accept / Reject Actions */}
      {edge && (
        <div className="flex gap-2 mt-auto pt-4 border-t border-border">
          <Button
            type="button"
            variant={isAccepted ? 'default' : 'secondary'}
            className="flex-1"
            onClick={() => onUpdateStatus?.(edge.id, 'accepted')}
          >
            <Check className="size-3.5" />
            <span>Accept</span>
          </Button>
          <Button
            type="button"
            variant={isRejected ? 'destructive' : 'outline'}
            className="flex-1"
            onClick={() => onUpdateStatus?.(edge.id, 'rejected')}
          >
            <XIcon className="size-3.5" />
            <span>Reject</span>
          </Button>
        </div>
      )}
    </aside>
  );
};
