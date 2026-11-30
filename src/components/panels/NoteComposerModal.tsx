import React, { useState } from 'react';
import { StickyNote, X, Plus } from 'lucide-react';
import type { NodeTag, TagCategory } from '../../shared/types';

interface NoteComposerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: { title: string; body: string; tags: NodeTag[] }) => Promise<void>;
  existingTags?: NodeTag[];
  isDatabaseWorkspace?: boolean;
}

export const NoteComposerModal: React.FC<NoteComposerModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  existingTags = [],
  isDatabaseWorkspace = false,
}) => {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tags, setTags] = useState<NodeTag[]>([]);
  const [newTagLabel, setNewTagLabel] = useState('');
  const [newTagCategory, setNewTagCategory] = useState<TagCategory>('topic');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleAddTag = (labelToAdd?: string, catToAdd?: TagCategory) => {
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
    if (tags.some((t) => t.label === normalized)) return;

    setTags([...tags, { label: normalized, category: cat }]);
    setNewTagLabel('');
  };

  const handleRemoveTag = (label: string) => {
    setTags(tags.filter((t) => t.label !== label));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Title is required');
      return;
    }
    if (!body.trim()) {
      setError('Body is required');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await onSubmit({ title: title.trim(), body: body.trim(), tags });
      setTitle('');
      setBody('');
      setTags([]);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to create note');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
      <div className="w-full max-w-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] p-5 shadow-2xl rounded-[10px] text-xs font-sans space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border-primary)] pb-3">
          <div className="flex items-center gap-2">
            <StickyNote className="h-4 w-4 text-amber-500" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Add Auditor Note
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-[var(--text-dim)] hover:text-[var(--text-primary)] text-sm font-bold px-1 transition"
          >
            ×
          </button>
        </div>

        {!isDatabaseWorkspace && (
          <div className="p-2 border border-amber-500/40 bg-amber-500/10 text-amber-500 text-[10px] uppercase font-bold flex flex-col gap-0.5">
            <span>Offline Fixture Mode</span>
            <span className="text-[9px] text-[var(--text-dim)] normal-case font-normal">
              Database workspace required to persist notes (in-memory only).
            </span>
          </div>
        )}

        {error && (
          <div className="p-2 border border-red-500/40 bg-red-500/10 text-red-500 text-[11px]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-[10px] uppercase text-[var(--text-dim)] mb-1">
              Note Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Replication check note"
              maxLength={256}
              className="w-full border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-amber-500"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase text-[var(--text-dim)] mb-1">
              Body / Annotation
            </label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write observations, discrepancies or notes..."
              rows={4}
              maxLength={10000}
              className="w-full border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-amber-500 resize-y"
            />
          </div>

          <div>
            <label className="block text-[10px] uppercase text-[var(--text-dim)] mb-1">
              Tags & Categories
            </label>
            <div className="flex gap-1.5 mb-2 flex-wrap">
              {tags.map((t) => (
                <span
                  key={t.label}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 border text-[10px] font-mono ${
                    t.category === 'topic'
                      ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-400'
                      : t.category === 'importance'
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-400 font-bold'
                      : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                  }`}
                >
                  <span className="text-[8px] opacity-70 uppercase">{t.category}:</span>
                  <span>{t.label}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(t.label)}
                    className="hover:text-red-400 ml-0.5"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>

            <div className="flex gap-1">
              <select
                value={newTagCategory}
                onChange={(e) => setNewTagCategory(e.target.value as TagCategory)}
                className="border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2 py-1 text-[11px] text-[var(--text-primary)] outline-none"
              >
                <option value="topic">Topic</option>
                <option value="source_type">Source Type</option>
                <option value="importance">Importance</option>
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
                className="flex-1 border border-[var(--border-primary)] bg-[var(--bg-primary)] px-2 py-1 text-[11px] text-[var(--text-primary)] outline-none focus:border-amber-500"
              />
              <button
                type="button"
                onClick={() => handleAddTag()}
                className="border border-[var(--border-primary)] bg-[var(--bg-surface-hover)] px-2.5 py-1 text-[11px] uppercase hover:border-amber-500 hover:text-amber-500 transition"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>

            {/* Existing tag suggestions */}
            {existingTags.length > 0 && (
              <div className="mt-2 text-[10px] text-[var(--text-dim)]">
                <span className="mr-1">Suggestions:</span>
                <div className="inline-flex gap-1 flex-wrap mt-1">
                  {existingTags
                    .filter((et) => !tags.some((t) => t.label === et.label))
                    .slice(0, 8)
                    .map((et) => (
                      <button
                        key={et.label}
                        type="button"
                        onClick={() => handleAddTag(et.label, et.category)}
                        className="px-1.5 py-0.5 border border-[var(--border-primary)] bg-[var(--bg-primary)] hover:border-amber-500 transition text-[9px]"
                      >
                        +{et.label}
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-primary)]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-[6px] px-3 py-1.5 border border-[var(--border-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] transition font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-[6px] px-4 py-1.5 bg-amber-500 text-black font-semibold hover:bg-amber-400 transition"
            >
              {isSubmitting ? 'Creating…' : 'Create Note'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
