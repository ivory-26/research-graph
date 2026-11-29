import React, { useState } from 'react';
import { StickyNote, Plus, X } from 'lucide-react';
import type { NodeTag, TagCategory } from '../../shared/types';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { RegistrationCrosshair } from '../ui/registration-crosshair';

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
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create note');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add Auditor Note"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 animate-fade-in"
    >
      <div className="relative w-full max-w-lg rounded-specimen border border-border bg-card p-5 text-card-foreground shadow-2xl space-y-4">
        <RegistrationCrosshair className="absolute -top-1 -left-1 z-10" />
        <RegistrationCrosshair className="absolute -top-1 -right-1 z-10" />
        <RegistrationCrosshair className="absolute -bottom-1 -left-1 z-10" />
        <RegistrationCrosshair className="absolute -bottom-1 -right-1 z-10" />

        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <StickyNote className="size-4 text-status-warn" />
            <h2 className="font-serif text-lg font-semibold tracking-tight text-foreground">
              Add Auditor Note
            </h2>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close modal">
            <X className="size-4" />
          </Button>
        </div>

        {!isDatabaseWorkspace && (
          <div className="rounded-specimen border border-status-warn/40 border-l-4 border-l-status-warn bg-status-warn/10 p-3 flex flex-col gap-0.5">
            <span className="text-xs font-mono uppercase font-bold text-status-warn">
              Offline Fixture Mode
            </span>
            <span className="text-xs text-muted-foreground">
              Database workspace required to persist notes (in-memory only).
            </span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-specimen border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
          >
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <div className="space-y-1">
            <label
              htmlFor="note-composer-title"
              className="block text-xs font-mono uppercase tracking-wider text-muted-foreground"
            >
              Note Title
            </label>
            <input
              id="note-composer-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Replication check note"
              maxLength={256}
              className="w-full rounded-machined border border-input bg-secondary/40 px-3 py-2 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
              autoFocus
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="note-composer-body"
              className="block text-xs font-mono uppercase tracking-wider text-muted-foreground"
            >
              Body / Annotation
            </label>
            <textarea
              id="note-composer-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write observations, discrepancies or notes..."
              rows={4}
              maxLength={10000}
              className="w-full rounded-machined border border-input bg-secondary/40 px-3 py-2 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 resize-y"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Tags &amp; Categories
            </label>
            {tags.length > 0 && (
              <div className="flex gap-1.5 flex-wrap">
                {tags.map((t) => (
                  <Badge
                    key={t.label}
                    variant={
                      t.category === 'importance'
                        ? 'warning'
                        : t.category === 'topic'
                          ? 'brand'
                          : 'success'
                    }
                  >
                    <span className="uppercase opacity-75">{t.category}:</span>
                    <span>{t.label}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(t.label)}
                      className="ml-0.5 hover:opacity-75 cursor-pointer"
                      aria-label={`Remove tag ${t.label}`}
                    >
                      ×
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            <div className="flex gap-1.5">
              <select
                value={newTagCategory}
                onChange={(e) => setNewTagCategory(e.target.value as TagCategory)}
                className="rounded-machined border border-input bg-secondary/40 px-2.5 py-1.5 text-xs text-foreground outline-none"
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
                className="flex-1 rounded-machined border border-input bg-secondary/40 px-3 py-1.5 text-xs font-mono text-foreground outline-none focus:border-ring"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleAddTag()}
                aria-label="Add tag"
              >
                <Plus className="size-3.5" />
              </Button>
            </div>

            {existingTags.length > 0 && (
              <div className="pt-1 text-xs text-muted-foreground">
                <span className="mr-1.5">Suggestions:</span>
                <div className="inline-flex gap-1.5 flex-wrap mt-1">
                  {existingTags
                    .filter((et) => !tags.some((t) => t.label === et.label))
                    .slice(0, 8)
                    .map((et) => (
                      <button
                        key={et.label}
                        type="button"
                        onClick={() => handleAddTag(et.label, et.category)}
                        className="rounded-specimen border border-border bg-secondary/40 px-2 py-0.5 font-mono text-xs hover:border-brand hover:text-brand transition-colors cursor-pointer"
                      >
                        +{et.label}
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Creating…' : 'Create Note'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
