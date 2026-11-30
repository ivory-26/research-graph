import React, { useEffect, useState, useRef } from 'react';
import type { WorkspaceEdge, WorkspaceNode } from '../../data/demoWorkspace';
import { NODE_CATEGORY_THEMES } from '../canvas/MemoryNode';
import { resolveEdgeEvidence } from './evidence-view';
import type { NodeTag, TagCategory } from '../../shared/types';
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

interface EvidencePanelProps {
  edge?: WorkspaceEdge | null;
  node?: WorkspaceNode | null;
  allNodes?: WorkspaceNode[];
  allEdges?: WorkspaceEdge[];
  onSelectNode?: (nodeId: string) => void;
  onSelectEdge?: (edgeId: string) => void;
  onUpdateStatus?: (edgeId: string, newStatus: 'accepted' | 'rejected') => void;
  onUpdateNote?: (nodeId: string, updates: { title?: string; body?: string; tags?: NodeTag[] }) => Promise<void>;
  workspaceTags?: NodeTag[];
  isDatabaseWorkspace?: boolean;
  onClose?: () => void;
}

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

  // Local state for note editing
  const [noteTitle, setNoteTitle] = useState(node?.title || '');
  const [noteBody, setNoteBody] = useState<string>(
    (node?.data?.body as string) || (node?.data?.text as string) || ''
  );
  const [localTags, setLocalTags] = useState<NodeTag[]>(node?.tags || []);
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const inFlightPromiseRef = useRef<Promise<void> | null>(null);
  const [newTagLabel, setNewTagLabel] = useState('');
  const [newTagCategory, setNewTagCategory] = useState<TagCategory>('topic');

  // Synchronize local note state when active node changes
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

    // Wait for any active in-flight save to resolve first to serialize requests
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
      } catch (err: any) {
        setSaveError(err.message || 'Failed to save note');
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
    // If the blur was caused by clicking a button inside the panel (e.g. Save Note, Add Tag, Remove Tag), skip blur save
    if (e.relatedTarget && (e.relatedTarget as HTMLElement).closest('button')) {
      return;
    }
    // Skip if an in-flight save is running
    if (inFlightPromiseRef.current) return;
    // Skip if text hasn't changed from saved state
    if (
      noteTitle.trim() === (node?.title || '') &&
      noteBody.trim() === ((node?.data?.body as string) || (node?.data?.text as string) || '')
    ) {
      return;
    }
    handleSaveNote();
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

  // If neither node nor edge is provided, render the Workspace & Variables Inspector
  if (!node && !edge) {
    return (
      <aside className="w-[360px] flex-shrink-0 border-l border-[var(--border-primary)] bg-[var(--header-bg)] p-5 flex flex-col gap-4 text-[var(--text-secondary)] font-sans overflow-y-auto animate-fade-in select-text">
        <div className="flex items-center justify-between border-b border-[var(--border-primary)] pb-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#f97316]" />
            <div className="text-[12px] font-semibold tracking-wider text-[var(--text-dim)]">WORKSPACE &amp; VARIABLES</div>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="rounded-[6px] text-base font-medium text-[var(--text-dim)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition px-1.5 py-0.5"
              title="Close inspector"
            >
              ×
            </button>
          )}
        </div>

        {datasetNode && (
          <div className="rounded-[10px] p-3.5 bg-[var(--card-bg)] border border-[var(--border-primary)] space-y-2.5 text-[13px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--text-dim)]">Dataset</span>
              <span className="text-right text-[var(--text-primary)] font-semibold">
                {datasetNode.data.name || datasetNode.title}
              </span>
            </div>
            {datasetNode.data.rows != null && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-dim)]">Dimensions</span>
                <span className="font-mono text-[12px] text-[var(--text-primary)]">
                  {datasetNode.data.rows} rows
                  {datasetNode.data.features != null && ` × ${datasetNode.data.features} features`}
                </span>
              </div>
            )}
            {datasetNode.data.noiseColumns && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-dim)]">Noise variables</span>
                <span className="font-mono text-[12px] text-right text-[var(--text-primary)]">{datasetNode.data.noiseColumns}</span>
              </div>
            )}
          </div>
        )}

        {/* Quick Entity Navigation */}
        {allNodes.length > 0 && (
          <div className="space-y-2">
            <div className="text-[12px] font-semibold text-[var(--text-primary)]">Graph nodes ({allNodes.length})</div>
            <div className="flex flex-col gap-1 max-h-56 overflow-y-auto pr-1">
              {allNodes.map((n) => {
                const nTheme = NODE_CATEGORY_THEMES[n.type] || NODE_CATEGORY_THEMES.source;
                return (
                  <button
                    key={n.id}
                    onClick={() => onSelectNode?.(n.id)}
                    className="rounded-[6px] px-2.5 py-1.5 border border-[var(--border-primary)] bg-[var(--bg-surface)] hover:border-[var(--border-secondary)] hover:bg-[var(--bg-surface-hover)] transition text-left flex items-center justify-between text-[12px]"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: nTheme.color }} />
                      <span className="text-[var(--text-primary)] truncate max-w-[205px]">{n.title}</span>
                    </div>
                    <span className="font-mono text-[10px] uppercase font-medium text-[var(--text-dim)] ml-2">
                      {n.type}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </aside>
    );
  }

  // SCENARIO 1: NODE INSPECTOR (Requirement 6)
  if (node) {
    const nodeType = node.type || 'source';
    const theme = NODE_CATEGORY_THEMES[nodeType] || NODE_CATEGORY_THEMES.source;

    // Incoming & Outgoing edges for this node
    const incomingEdges = allEdges.filter((e) => e.target === node.id);
    const outgoingEdges = allEdges.filter((e) => e.source === node.id);
    const totalConnections = incomingEdges.length + outgoingEdges.length;

    // Resolve neighbor nodes
    const connectedNeighborIds = Array.from(
      new Set([
        ...incomingEdges.map((e) => e.source),
        ...outgoingEdges.map((e) => e.target),
      ])
    );
    const neighborNodes = allNodes.filter((n) => connectedNeighborIds.includes(n.id));

    // Type icon
    const getIcon = () => {
      switch (nodeType) {
        case 'source':
          return <FileText className="h-4 w-4" style={{ color: theme.color }} />;
        case 'claim':
          return <Target className="h-4 w-4" style={{ color: theme.color }} />;
        case 'method':
          return <Cpu className="h-4 w-4" style={{ color: theme.color }} />;
        case 'dataset':
          return <Database className="h-4 w-4" style={{ color: theme.color }} />;
        case 'run':
          return <Play className="h-4 w-4 fill-current" style={{ color: theme.color }} />;
        case 'result':
          return <CheckCircle2 className="h-4 w-4" style={{ color: theme.color }} />;
        case 'note':
          return <StickyNote className="h-4 w-4" style={{ color: theme.color }} />;
        default:
          return <Layers className="h-4 w-4" style={{ color: theme.color }} />;
      }
    };

    const canEditTags = isDatabaseWorkspace && node.type === 'note';
    const displayTags = localTags;
    const topicTags = displayTags.filter((t) => t.category === 'topic');
    const importanceTags = displayTags.filter((t) => t.category === 'importance');
    const sourceTypeTags = displayTags.filter((t) => t.category === 'source_type');
    const availableSuggestions = workspaceTags.filter(
      (wt) => !displayTags.some((dt) => dt.label === wt.label)
    );

    return (
      <aside className="w-[360px] flex-shrink-0 border-l border-[var(--border-primary)] bg-[var(--header-bg)] p-5 flex flex-col gap-4 text-[var(--text-secondary)] font-sans overflow-y-auto animate-fade-in select-text">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-primary)] pb-3">
          <div className="flex items-center gap-2">
            {getIcon()}
            <div className="text-[12px] font-semibold tracking-wider text-[var(--text-dim)]">ENTITY INSPECTOR</div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="rounded-[6px] text-[11px] px-2 py-0.5 border font-medium"
              style={{
                borderColor: theme.color,
                color: theme.color,
                backgroundColor: theme.ring,
              }}
            >
              {theme.name}
            </span>
            {onClose && (
              <button
                onClick={onClose}
                className="rounded-[6px] text-base font-medium text-[var(--text-dim)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition px-1.5 py-0.5"
                title="Close inspector"
              >
                ×
              </button>
            )}
          </div>
        </div>

        {/* Node Title */}
        <div>
          <h3 className="text-[16px] font-semibold text-[var(--text-primary)] leading-snug">
            {node.title}
          </h3>
          <div className="text-[12px] text-[var(--text-dim)] font-mono mt-1 flex items-center gap-2">
            <span>{node.id}</span>
            <span>·</span>
            <span>{totalConnections} edges</span>
          </div>
        </div>

        {/* Description / Summary / Details */}
        <div className="rounded-[10px] p-3.5 bg-[var(--card-bg)] border border-[var(--border-primary)] space-y-2.5">
          {node.data?.text && (
            <div className="text-[13px] leading-relaxed text-[var(--text-primary)]">
              {node.data.text}
            </div>
          )}
          {node.data?.summary && (
            <div className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
              {node.data.summary}
            </div>
          )}
          {node.data?.doi && (
            <div className="flex items-center justify-between text-[10px] font-mono border-t border-[var(--border-primary)] pt-2 mt-2">
              <span className="text-[var(--text-dim)]">DOI:</span>
              <a
                href={node.data.url || `https://doi.org/${node.data.doi}`}
                target="_blank"
                rel="noreferrer"
                className="text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1 font-bold"
              >
                <span>{node.data.doi}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}
          {node.data?.sha256 && (
            <div className="flex items-center justify-between text-[10px] font-mono border-t border-[var(--border-primary)] pt-2">
              <span className="text-[var(--text-dim)] flex items-center gap-1">
                <ShieldCheck className="h-3 w-3 text-[#f97316]" />
                <span>SHA-256:</span>
              </span>
              <span className="text-[var(--text-primary)] truncate max-w-[180px]">
                {String(node.data.sha256).slice(0, 16)}...
              </span>
            </div>
          )}
          {node.data?.library && (
            <div className="flex items-center justify-between text-[10px] font-mono border-t border-[var(--border-primary)] pt-2">
              <span className="text-[var(--text-dim)]">Library:</span>
              <span className="text-violet-600 dark:text-violet-400 font-bold">{node.data.library}</span>
            </div>
          )}
          {(node.data?.verdict || node.data?.isPreview) && (
            <div className="flex items-center justify-between text-[10px] font-mono border-t border-[var(--border-primary)] pt-2">
              <span className="text-[var(--text-dim)]">Status:</span>
              <span className="badge-solid-white rounded-[6px] uppercase">{node.data.verdict || 'PREVIEW'}</span>
            </div>
          )}

          {/* Dataset Variables */}
          {node.data?.rows && (
            <div className="border-t border-[var(--border-primary)] pt-2 space-y-1 font-mono text-[10px]">
              <div className="flex justify-between">
                <span className="text-[var(--text-dim)]">Dataset:</span>
                <span className="text-[var(--text-primary)] font-bold">{node.data.name || node.title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-dim)]">Dimensions:</span>
                <span className="text-pink-600 dark:text-pink-400 font-bold">
                  {node.data.rows} rows
                  {node.data.features != null && ` × ${node.data.features} features`}
                </span>
              </div>
              {node.data.noiseColumns && (
                <div className="flex justify-between">
                  <span className="text-[var(--text-dim)]">Noise Variables:</span>
                  <span className="text-amber-600 dark:text-amber-400 font-mono font-bold">{node.data.noiseColumns}</span>
                </div>
              )}
            </div>
          )}

          {/* Run Variables / Parameters */}
          {node.data?.parameter && (
            <div className="border-t border-[var(--border-primary)] pt-2 space-y-1 font-mono text-[10px]">
              <div className="flex justify-between">
                <span className="text-[var(--text-dim)]">Importance Method:</span>
                <span className="text-amber-600 dark:text-amber-400 font-bold uppercase">{node.data.parameter.importance_method}</span>
              </div>
              {node.data.singleParamDiff && (
                <div className="text-[10px] text-[#f97316] bg-[#f97316]/10 p-1 border border-[#f97316]/30">
                  {node.data.singleParamDiff}
                </div>
              )}
              {node.data.durationMs && node.data.sandboxId && (
                <div className="flex justify-between text-[10px]">
                  <span className="text-[var(--text-dim)]">Sandbox Execution:</span>
                  <span className="text-[var(--text-primary)] font-mono">{node.data.durationMs}ms ({node.data.sandboxId})</span>
                </div>
              )}
            </div>
          )}

          {/* Result Metrics Variables */}
          {node.data?.metrics && (
            <div className="border-t border-[var(--border-primary)] pt-2 space-y-1.5 font-mono text-[10px]">
              <div className="text-[10px] text-[var(--text-primary)] uppercase font-bold">Target Variables (Spec):</div>
              {Object.entries(node.data.metrics).map(([k, v]) => (
                <div key={k} className="flex justify-between bg-[var(--bg-surface-hover)] p-1 border border-[var(--border-primary)]">
                  <span className="text-[var(--text-dim)] font-mono">{k}:</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">{String(v)}</span>
                </div>
              ))}
              {node.data.criteria && (
                <div className="flex justify-between text-[10px] text-[var(--text-secondary)] border-t border-[var(--border-primary)] pt-1">
                  <span>Criteria:</span>
                  <code className="text-emerald-600 dark:text-emerald-400 font-bold">{node.data.criteria}</code>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Note Body & Title Editor for note nodes */}
        {nodeType === 'note' && (
          <div className="c p-3.5 border border-amber-500/40 bg-amber-500/5 rounded-[10px] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase font-semibold text-amber-500 flex items-center gap-1.5">
                <StickyNote className="h-3.5 w-3.5" />
                <span>Auditor Note Editor</span>
              </span>
              {saveSuccess && (
                <span className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1">
                  <Check className="h-3 w-3" /> Saved
                </span>
              )}
              {saveError && (
                <span className="text-[11px] text-red-400 font-semibold">
                  {saveError}
                </span>
              )}
            </div>

            <div>
              <label className="text-[11px] font-medium text-[var(--text-dim)] block mb-1">
                Note Title
              </label>
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                onBlur={handleInputBlur}
                placeholder="Note title..."
                className="w-full rounded-[6px] border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-[13px] text-[var(--text-primary)] outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="text-[11px] font-medium text-[var(--text-dim)] block mb-1">
                Note Body / Annotation
              </label>
              <textarea
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                onBlur={handleInputBlur}
                rows={5}
                placeholder="Write observations..."
                className="w-full rounded-[6px] border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-[13px] text-[var(--text-primary)] outline-none focus:border-amber-500 resize-y"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => handleSaveNote()}
                disabled={isSavingNote}
                className="rounded-[6px] px-3 py-1.5 bg-amber-500 text-black font-semibold text-[12px] hover:bg-amber-400 transition flex items-center gap-1"
              >
                <Save className="h-3 w-3" />
                <span>{isSavingNote ? 'Saving…' : 'Save Note'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Grouped Tags Section */}
        <div className="c p-3.5 bg-[var(--card-bg)] border border-[var(--border-primary)] rounded-[10px] space-y-2.5">
          <div className="flex items-center justify-between border-b border-[var(--border-primary)] pb-1.5">
            <div className="l text-[11px] flex items-center gap-1.5">
              <Tag className="h-3 w-3 text-amber-500" />
              <span>TAGS &amp; CATEGORIES ({displayTags.length})</span>
            </div>
            {!isDatabaseWorkspace && (
              <span className="rounded-[6px] text-[10px] text-[var(--text-dim)] uppercase border border-[var(--border-primary)] px-1.5 py-0.5 font-mono">
                Offline
              </span>
            )}
          </div>

          {/* Grouped Tags Display */}
          {displayTags.length > 0 ? (
            <div className="space-y-2">
              {topicTags.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[9px] uppercase text-indigo-400 font-bold tracking-wider">
                    Topic
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {topicTags.map((t) => (
                      <span
                        key={t.label}
                        className="inline-flex items-center gap-1 px-2 py-0.5 border border-indigo-500/40 bg-indigo-500/10 text-indigo-400 text-[10px]"
                      >
                        <span>#{t.label}</span>
                        {canEditTags && (
                          <button
                            type="button"
                            onClick={() => handleRemoveTag(t.label)}
                            className="hover:text-red-400 ml-0.5 font-bold"
                            title="Remove tag"
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {importanceTags.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[9px] uppercase text-amber-400 font-bold tracking-wider">
                    Importance
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {importanceTags.map((t) => {
                      const isHigh = ['p0', 'critical', 'high', 'p1'].includes(t.label.toLowerCase());
                      return (
                        <span
                          key={t.label}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 border text-[10px] font-bold ${
                            isHigh
                              ? 'border-red-500/60 bg-red-500/20 text-red-400 shadow-[0_0_8px_rgba(239,68,68,0.3)]'
                              : 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                          }`}
                        >
                          <span>{t.label.toUpperCase()}</span>
                          {canEditTags && (
                            <button
                              type="button"
                              onClick={() => handleRemoveTag(t.label)}
                              className="hover:text-red-400 ml-0.5 font-bold"
                              title="Remove tag"
                            >
                              ×
                            </button>
                          )}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {sourceTypeTags.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[9px] uppercase text-emerald-400 font-bold tracking-wider">
                    Source Type
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {sourceTypeTags.map((t) => (
                      <span
                        key={t.label}
                        className="inline-flex items-center gap-1 px-2 py-0.5 border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 text-[10px]"
                      >
                        <span>{t.label}</span>
                        {canEditTags && (
                          <button
                            type="button"
                            onClick={() => handleRemoveTag(t.label)}
                            className="hover:text-red-400 ml-0.5 font-bold"
                            title="Remove tag"
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-[10px] text-[var(--text-dim)] italic">
              {isDatabaseWorkspace ? 'No tags assigned.' : 'No tags in fixture.'}
            </div>
          )}

          {/* Tag Editor Controls */}
          {canEditTags ? (
            <div className="pt-2 border-t border-[var(--border-primary)] space-y-1.5">
              <div className="flex gap-1">
                <select
                  value={newTagCategory}
                  onChange={(e) => setNewTagCategory(e.target.value as TagCategory)}
                  className="border border-[var(--border-primary)] bg-[var(--bg-primary)] px-1.5 py-1 text-[10px] text-[var(--text-primary)] outline-none"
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
                      handleAddTag();
                    }
                  }}
                  placeholder="tag-label"
                  className="flex-1 border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2 py-1 text-[10px] text-[var(--text-primary)] outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={() => handleAddTag()}
                  className="px-2 py-1 border border-[var(--border-primary)] bg-[var(--bg-surface-hover)] text-[10px] uppercase hover:border-amber-500 hover:text-amber-500 transition"
                  title="Add tag"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>

              {availableSuggestions.length > 0 && (
                <div className="text-[9px] text-[var(--text-dim)] flex items-center gap-1 flex-wrap pt-0.5">
                  <span>Suggestions:</span>
                  {availableSuggestions.slice(0, 6).map((st) => (
                    <button
                      key={st.label}
                      type="button"
                      onClick={() => handleAddTag(st.label, st.category)}
                      className="px-1 py-0.2 border border-[var(--border-primary)] hover:border-amber-500 transition"
                    >
                      +{st.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            !isDatabaseWorkspace && (
              <div className="text-[9px] text-[var(--text-dim)] pt-1 border-t border-[var(--border-primary)]">
                Tag creation disabled in fixture mode.
              </div>
            )
          )}
        </div>

        {/* Incoming Relationships */}
        {incomingEdges.length > 0 && (
          <div className="space-y-1.5">
            <div className="l flex items-center gap-1">
              <ArrowLeft className="h-3 w-3 text-sky-600 dark:text-sky-400" />
              <span>INCOMING RELATIONSHIPS ({incomingEdges.length})</span>
            </div>
            <div className="space-y-1">
              {incomingEdges.map((e) => {
                const srcNode = allNodes.find((n) => n.id === e.source);
                return (
                  <div
                    key={e.id}
                    onClick={() => onSelectEdge?.(e.id)}
                    className="p-2 border border-[var(--border-primary)] bg-[var(--bg-surface)] hover:border-[var(--border-secondary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer transition flex items-center justify-between text-xs font-mono"
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="text-[9px] uppercase font-bold text-[#f97316]">
                        {e.relation}
                      </span>
                      <span className="text-[var(--text-dim)]">from</span>
                      <span className="text-[var(--text-primary)] truncate max-w-[140px]">
                        {srcNode?.title || e.source}
                      </span>
                    </div>
                    {e.confidence && (
                      <span className="text-[9px] text-[var(--text-dim)] ml-2">
                        {Math.round(e.confidence * 100)}%
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Outgoing Relationships */}
        {outgoingEdges.length > 0 && (
          <div className="space-y-1.5">
            <div className="l flex items-center gap-1">
              <ArrowRight className="h-3 w-3 text-[#f97316]" />
              <span>OUTGOING RELATIONSHIPS ({outgoingEdges.length})</span>
            </div>
            <div className="space-y-1">
              {outgoingEdges.map((e) => {
                const tgtNode = allNodes.find((n) => n.id === e.target);
                return (
                  <div
                    key={e.id}
                    onClick={() => onSelectEdge?.(e.id)}
                    className="p-2 border border-[var(--border-primary)] bg-[var(--bg-surface)] hover:border-[var(--border-secondary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer transition flex items-center justify-between text-xs font-mono"
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="text-[9px] uppercase font-bold text-emerald-600 dark:text-emerald-400">
                        {e.relation}
                      </span>
                      <span className="text-[var(--text-dim)]">to</span>
                      <span className="text-[var(--text-primary)] truncate max-w-[140px]">
                        {tgtNode?.title || e.target}
                      </span>
                    </div>
                    {e.confidence && (
                      <span className="text-[9px] text-[var(--text-dim)] ml-2">
                        {Math.round(e.confidence * 100)}%
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Connected Knowledge Entities */}
        {neighborNodes.length > 0 && (
          <div className="space-y-1.5">
            <div className="l">CONNECTED NODES ({neighborNodes.length})</div>
            <div className="flex flex-wrap gap-1">
              {neighborNodes.map((nbr) => {
                const nbrTheme = NODE_CATEGORY_THEMES[nbr.type] || NODE_CATEGORY_THEMES.source;
                return (
                  <button
                    key={nbr.id}
                    onClick={() => onSelectNode?.(nbr.id)}
                    className="flex items-center gap-1 px-2 py-1 text-[10px] font-mono border border-[var(--border-primary)] bg-[var(--bg-surface)] hover:border-[var(--border-secondary)] hover:text-[var(--text-primary)] transition"
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: nbrTheme.color }}
                    />
                    <span className="truncate max-w-[120px]">{nbr.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </aside>
    );
  }

  // SCENARIO 2: EDGE EVIDENCE INSPECTOR (Original behavior preserved)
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
    <aside className="w-[360px] flex-shrink-0 border-l border-[var(--border-primary)] bg-[var(--header-bg)] p-5 flex flex-col gap-4 text-[var(--text-secondary)] font-sans overflow-y-auto animate-fade-in select-text">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-primary)] pb-3">
        <div className="text-[12px] font-semibold tracking-wider text-[var(--text-dim)]">
          CITATION &amp; EVIDENCE INSPECTOR
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="rounded-[6px] text-base font-medium text-[var(--text-dim)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition px-1.5 py-0.5"
            title="Close inspector"
          >
            ×
          </button>
        )}
      </div>

      {/* Metadata Pills (single clean status pill, no duplicate) */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="inline-flex h-6 items-center rounded-[6px] border border-[#f97316]/35 bg-[#f97316]/10 px-2.5 text-[12px] font-medium text-[#f97316]">
          {relation}
        </span>
        <span
          className={`inline-flex h-6 items-center gap-1.5 rounded-[6px] border px-2.5 text-[12px] font-medium ${
            isAccepted
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400'
              : isRejected
                ? 'border-red-500/35 bg-red-500/10 text-red-400'
                : 'border-[var(--border-secondary)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isAccepted ? 'bg-emerald-400' : isRejected ? 'bg-red-400' : 'bg-[var(--text-dim)]'
            }`}
          />
          <span>{status}</span>
        </span>
        {confidence && (
          <span className="inline-flex h-6 items-center rounded-[6px] border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 font-mono text-[11px] text-[var(--text-muted)]">
            {confidence}
          </span>
        )}
      </div>

      {/* Persisted Edge Review Information */}
      {(edge?.reviewedBy || edge?.reviewedAt) && (
        <div className="flex items-center gap-2 rounded-[10px] p-2.5 border border-emerald-500/30 bg-emerald-500/5 text-[12px] text-[var(--text-secondary)]">
          <UserCheck className="h-3.5 w-3.5 text-emerald-500 flex-shrink-0" />
          <div className="truncate">
            <span>Reviewed by </span>
            <strong className="text-[var(--text-primary)]">{edge.reviewedBy || 'Authenticated User'}</strong>
            {edge.reviewedAt && (
              <span className="font-mono text-[11px] text-[var(--text-dim)]"> · {new Date(edge.reviewedAt).toLocaleDateString()}</span>
            )}
          </div>
        </div>
      )}

      {/* From → To Relationship Flow */}
      <div className="rounded-[10px] border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3.5 py-2.5 flex items-center gap-2 flex-wrap text-[14px] leading-snug">
        <span className="text-[var(--text-primary)] font-semibold">{sourceName}</span>
        <ArrowRight className="h-4 w-4 text-[#f97316] flex-shrink-0" />
        <span className="text-[var(--text-primary)] font-semibold">{targetName}</span>
      </div>

      {/* Source evidence chunk or run evidence */}
      {evidence.kind === 'quote' ? (
        <div className="rounded-[10px] p-4 border border-[var(--border-primary)] border-l-[3px] border-l-[#f97316] bg-[var(--card-bg)] space-y-3">
          <div className="flex items-start justify-between gap-2">
            {evidence.sourceTitle ? (
              <div className="text-[13px] font-semibold text-[var(--text-secondary)]">
                {evidence.sourceTitle}
              </div>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={async () => {
                try {
                  if (!edge || !navigator.clipboard?.writeText) return;
                  await navigator.clipboard.writeText(evidence.quote);
                  setCopiedQuote({ edgeId: edge.id });
                } catch {
                  // Ignore clipboard rejection
                }
              }}
              className="flex items-center gap-1 rounded-[6px] px-2.5 py-1 border border-[var(--border-primary)] bg-[var(--bg-surface)] hover:border-[#f97316] hover:text-[#f97316] transition text-[12px] font-medium text-[var(--text-muted)] cursor-pointer flex-shrink-0"
              title="Copy evidence text to clipboard"
            >
              {copiedQuote?.edgeId === edge?.id ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedQuote?.edgeId === edge?.id ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <blockquote className="text-[15px] leading-[1.65] text-[var(--text-primary)] font-serif italic">
            &ldquo;{evidence.quote}&rdquo;
          </blockquote>
          <div className="font-mono text-[11px] text-[var(--text-dim)] border-t border-[var(--border-primary)] pt-2.5">
            EVIDENCE CHUNK · PAGE {evidence.page}
            {evidence.chunkNumber !== null && ` · #${evidence.chunkNumber}`}
            {evidence.charStart !== null && evidence.charEnd !== null && ` · CHUNK CHARS ${evidence.charStart}–${evidence.charEnd}`}
          </div>
        </div>
      ) : evidence.kind === 'run' ? (
        <div className="rounded-[10px] p-4 border border-[var(--border-primary)] border-l-[3px] border-l-amber-400 bg-[var(--card-bg)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-amber-500 flex items-center gap-1.5">
              <Play className="h-3 w-3 fill-current" />
              <span>Run-Evidenced Relation</span>
            </span>
            {evidence.status && (
              <span className="rounded-[6px] font-mono text-[10px] px-2 py-0.5 border border-amber-500/40 bg-amber-500/10 text-amber-500">
                {evidence.status}
              </span>
            )}
          </div>
          <div className="space-y-0.5">
            <div className="text-[13px] text-[var(--text-primary)] font-semibold">
              {evidence.label}
            </div>
            {evidence.sublabel && (
              <div className="text-[11px] text-[var(--text-dim)]">
                {evidence.sublabel}
              </div>
            )}
          </div>
          <div className="text-[12px] text-[var(--text-secondary)]">
            {'This relation rests on run '}
            <span className="font-mono text-[var(--text-primary)] font-semibold">{evidence.runId}</span>
            {evidence.attempt !== null ? ` (attempt ${evidence.attempt}).` : '.'}
          </div>
          {evidence.mode && (
            <div className="text-[11px] text-[var(--text-dim)]">
              Mode: <span className="font-mono text-[var(--text-primary)]">{evidence.mode}</span>
            </div>
          )}
          {evidence.nodeId ? (
            <button
              type="button"
              onClick={() => onSelectNode?.(evidence.nodeId as string)}
              className="text-[12px] font-medium text-[#f97316] hover:underline flex items-center gap-1 pt-1"
            >
              <span>Inspect run node</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          ) : (
            <div className="text-[11px] text-[var(--text-dim)]">
              The run row is evidence, but its node is not in the loaded graph.
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-[10px] p-4 bg-red-500/5 border border-red-500/40 text-xs space-y-1.5">
          <div className="text-[11px] font-semibold text-red-500 flex items-center gap-1.5">
            <XIcon className="h-3.5 w-3.5" />
            <span>Evidence unavailable</span>
          </div>
          <div className="text-[var(--text-secondary)] leading-relaxed">
            {evidence.reason === 'quote_without_page'
              ? 'The cited passage has no page number, so it is not presented as verified evidence.'
              : evidence.reason === 'run_not_in_graph'
                ? 'The cited run is not in the loaded graph, so its identity cannot be shown.'
                : 'No quote, page or run is recorded for this edge.'}
          </div>
          {evidence.reference && (
            <div className="font-mono text-[11px] text-[var(--text-dim)]">
              Reference: <span className="text-[var(--text-primary)]">{evidence.reference}</span>
            </div>
          )}
          {isAccepted && (
            <div className="text-[11px] text-red-500">
              An accepted edge must open to a quote with a page, or to a named run.
            </div>
          )}
        </div>
      )}

      {/* Rationale */}
      <div className="space-y-1.5">
        <div className="text-[13px] font-semibold text-[var(--text-primary)]">Audit rationale</div>
        <div className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
          {rationale}
        </div>
      </div>

      {/* Accept / Reject actions */}
      {edge && (
        <div className="flex gap-2 mt-auto pt-4">
          <button
            onClick={() => onUpdateStatus?.(edge.id, 'accepted')}
            className={`flex-1 h-10 rounded-[6px] text-[13px] font-semibold transition flex items-center justify-center gap-1.5 ${isAccepted
              ? 'bg-[#f97316] text-black hover:bg-[#ea580c]'
              : 'bg-[var(--text-primary)] text-[var(--bg-primary)] hover:opacity-90'
              }`}
          >
            <Check className="h-4 w-4" />
            <span>Accept</span>
          </button>
          <button
            onClick={() => onUpdateStatus?.(edge.id, 'rejected')}
            className={`flex-1 h-10 rounded-[6px] text-[13px] font-medium transition border flex items-center justify-center gap-1.5 ${isRejected
              ? 'bg-red-500/10 text-red-400 border-red-500/50'
              : 'bg-[var(--bg-surface)] text-[var(--text-dim)] border-[var(--border-primary)] hover:text-[var(--text-primary)] hover:border-[var(--border-secondary)]'
              }`}
          >
            <XIcon className="h-4 w-4" />
            <span>Reject</span>
          </button>
        </div>
      )}
    </aside>
  );
};
