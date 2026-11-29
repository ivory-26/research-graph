import React, { useState, useEffect, useRef } from 'react';
import { DEMO_SOURCES, DEMO_CHUNKS } from '../../data/demoWorkspace';
import {
  UploadCloud,
  Globe,
  CheckCircle2,
  X,
  FileText,
  Copy,
  Check,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { cn } from '../../lib/utils';

/** A chunk row as persisted for a database workspace. */
export interface LiveSourceChunk {
  id: string;
  sourceId: string;
  sourceTitle: string;
  ordinal: number;
  page: number | null;
  text: string;
  charStart: number;
  charEnd: number;
}

export interface IngestionPanelProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'upload' | 'firecrawl' | 'chunks';
  selectedSourceId?: string | null;
  sources?: Array<{
    id: string;
    title: string;
    venue: string;
    pages: number;
    size: string;
    status: string;
    doi: string;
  }>;
  /** Persisted chunks for a database workspace; omitted for the demo fixture. */
  chunks?: LiveSourceChunk[];
  isLoadingChunks?: boolean;
  chunksError?: string | null;
  /** Hide the simulated upload/scrape tabs when reading a live workspace. */
  live?: boolean;
}

interface DisplayChunk {
  id: string;
  sourceId: string;
  sourceTitle: string;
  /** Web chunks persist no page, so a missing page must stay missing. */
  page: number | null;
  charStart: number;
  charEnd: number;
  text: string;
  ordinal?: number;
}

export const IngestionPanel: React.FC<IngestionPanelProps> = ({
  isOpen,
  onClose,
  initialTab = 'upload',
  selectedSourceId = null,
  sources,
  chunks,
  isLoadingChunks = false,
  chunksError = null,
  live = false,
}) => {
  const [activeTab, setActiveTab] = useState<'upload' | 'firecrawl' | 'chunks'>(initialTab);
  const [activeSourceFilter, setActiveSourceFilter] = useState<string | null>(selectedSourceId);
  const [firecrawlUrl, setFirecrawlUrl] = useState(
    'https://bmcbioinformatics.biomedcentral.com/articles/10.1186/1471-2105-8-25',
  );
  const [crawlStatus, setCrawlStatus] = useState<string | null>(null);
  const [copiedChunkId, setCopiedChunkId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      if (initialTab) setActiveTab(live ? 'chunks' : initialTab);
      if (selectedSourceId !== undefined) setActiveSourceFilter(selectedSourceId);
    }
  }, [isOpen, initialTab, selectedSourceId, live]);

  const handleCrawl = () => {
    setCrawlStatus('Adding paper project page to local sources...');
    setTimeout(() => {
      setCrawlStatus('Source URL queued for workspace ingestion.');
    }, 800);
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedChunkId(id);
    setTimeout(() => {
      setCopiedChunkId((curr) => (curr === id ? null : curr));
    }, 1800);
  };

  if (!isOpen) return null;

  const allChunks: DisplayChunk[] = chunks
    ? chunks.map((chunk) => ({
        id: chunk.id,
        sourceId: chunk.sourceId,
        sourceTitle: chunk.sourceTitle,
        page: chunk.page,
        charStart: chunk.charStart,
        charEnd: chunk.charEnd,
        text: chunk.text,
        ordinal: chunk.ordinal,
      }))
    : Object.values(DEMO_CHUNKS);
  const displayedChunks = activeSourceFilter
    ? allChunks.filter((c) => c.sourceId === activeSourceFilter)
    : allChunks;

  const availableSources = sources || DEMO_SOURCES;
  const currentFilteredSource = availableSources.find((s) => s.id === activeSourceFilter);

  return (
    <>
      <div
        className="fixed inset-0 bg-background/80 backdrop-blur-xs z-40 transition-opacity animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-xl border-l border-border bg-card p-6 text-card-foreground shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border pb-4 flex-none">
          <div className="flex items-center gap-3">
            <div className="rounded-specimen bg-brand-muted p-2 text-brand border border-brand/35">
              <UploadCloud className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif text-lg font-semibold text-foreground tracking-tight">
                  Ingestion &amp; Chunk Viewer
                </h3>
                <Badge variant="secondary">COLLECT</Badge>
              </div>
              <p className="text-xs font-mono text-muted-foreground mt-0.5">
                PDF coordinate extraction &amp; Firecrawl passage anchors
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={onClose}
            title="Close Drawer"
            aria-label="Close Drawer"
          >
            <X className="size-4" />
          </Button>
        </div>

        {/* Underline Tabs */}
        <div className="mt-4 flex gap-6 border-b border-border flex-none">
          {!live && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('upload')}
                className={cn(
                  'border-b-2 pb-2.5 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer -mb-px',
                  activeTab === 'upload'
                    ? 'border-brand text-foreground font-bold'
                    : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                PDF Upload
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('firecrawl')}
                className={cn(
                  'border-b-2 pb-2.5 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer -mb-px',
                  activeTab === 'firecrawl'
                    ? 'border-brand text-foreground font-bold'
                    : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                Firecrawl Scraper
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('chunks')}
            className={cn(
              'border-b-2 pb-2.5 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer -mb-px',
              activeTab === 'chunks'
                ? 'border-brand text-foreground font-bold'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            Extracted Chunks ({allChunks.length})
          </button>
        </div>

        <div className="mt-5 flex-1 overflow-y-auto space-y-4 pr-1">
          {/* Upload Tab */}
          {activeTab === 'upload' && (
            <div className="space-y-4">
              <div className="flex flex-col items-center justify-center rounded-specimen border-2 border-dashed border-border p-8 text-center bg-secondary/25">
                <UploadCloud className="size-10 text-brand mb-2" />
                <div className="text-xs font-bold text-foreground uppercase">
                  Drop Research Papers (.pdf) here
                </div>
                <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                  Extracts text in coordinate order, computes SHA-256 hash, and indexes offsets.
                </p>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setCrawlStatus(`Source ${file.name} queued for workspace extraction.`);
                    }
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Select File
                </Button>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-mono uppercase text-muted-foreground font-semibold">
                  Active Papers in Workspace
                </div>
                <div className="border border-border rounded-specimen divide-y divide-border bg-secondary/20">
                  {availableSources.map((src) => (
                    <div
                      key={src.id}
                      className="p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground truncate">
                          {src.title}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                          {src.venue} ·{' '}
                          {'size' in src
                            ? src.size
                            : `${((src as { bytes: number }).bytes / 1024).toFixed(0)} KB`}
                        </div>
                      </div>
                      <Badge variant="secondary">
                        {'status' in src && src.status ? String(src.status) : 'SEEDED'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Firecrawl Tab */}
          {activeTab === 'firecrawl' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-mono uppercase text-muted-foreground font-semibold">
                  Target Web Page or Repository URL
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={firecrawlUrl}
                    onChange={(e) => setFirecrawlUrl(e.target.value)}
                    className="flex-1 rounded-machined border border-input bg-background px-3.5 py-2 text-xs text-foreground outline-none focus:border-ring"
                  />
                  <Button type="button" size="sm" onClick={handleCrawl}>
                    <Globe className="size-3.5" />
                    <span>Crawl</span>
                  </Button>
                </div>
              </div>

              {crawlStatus && (
                <div className="rounded-specimen p-3 bg-secondary/40 border border-border border-l-4 border-l-brand text-xs text-foreground flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-brand shrink-0" />
                  <span>{crawlStatus}</span>
                </div>
              )}
            </div>
          )}

          {/* Chunks Tab */}
          {activeTab === 'chunks' && (
            <div className="space-y-4">
              <div className="space-y-2 pb-2 border-b border-border">
                <div className="flex items-center justify-between text-xs text-muted-foreground font-mono">
                  <span>FILTER CHUNKS BY SOURCE</span>
                  {activeSourceFilter && (
                    <button
                      type="button"
                      onClick={() => setActiveSourceFilter(null)}
                      className="text-brand hover:underline cursor-pointer"
                    >
                      Clear Filter
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Button
                    type="button"
                    size="xs"
                    variant={activeSourceFilter === null ? 'default' : 'outline'}
                    onClick={() => setActiveSourceFilter(null)}
                  >
                    All ({allChunks.length})
                  </Button>
                  {availableSources.map((s) => {
                    const count = allChunks.filter((c) => c.sourceId === s.id).length;
                    const isSelected = activeSourceFilter === s.id;
                    return (
                      <Button
                        key={s.id}
                        type="button"
                        size="xs"
                        variant={isSelected ? 'default' : 'outline'}
                        onClick={() => setActiveSourceFilter(isSelected ? null : s.id)}
                      >
                        {s.title} ({count})
                      </Button>
                    );
                  })}
                </div>
              </div>

              {isLoadingChunks ? (
                <div className="rounded-specimen p-8 text-center border border-dashed border-border bg-secondary/25 space-y-2">
                  <Loader2 className="size-8 text-brand mx-auto animate-spin" />
                  <div className="text-xs font-bold text-foreground">
                    Loading persisted chunks...
                  </div>
                </div>
              ) : chunksError ? (
                <div className="rounded-specimen p-6 text-center border border-dashed border-destructive/40 bg-destructive/10 space-y-2">
                  <AlertTriangle className="size-8 text-destructive mx-auto" />
                  <div className="text-xs font-bold text-destructive">{chunksError}</div>
                </div>
              ) : displayedChunks.length === 0 ? (
                <div className="rounded-specimen p-8 text-center border border-dashed border-border bg-secondary/25 space-y-2">
                  <FileText className="size-8 text-brand mx-auto opacity-70" />
                  <div className="text-xs font-bold text-foreground">
                    No chunks extracted yet for {currentFilteredSource?.title || 'this source'}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {live
                      ? 'This source has no persisted chunks yet.'
                      : 'Run PDF coordinate ingestion to generate chunks with character offsets.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {displayedChunks.map((chunk) => {
                    const isCopied = copiedChunkId === chunk.id;
                    return (
                      <div
                        key={chunk.id}
                        className="rounded-specimen p-4 bg-secondary/25 border border-border hover:border-border-strong space-y-2.5 transition-colors"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Badge variant="brand">
                              {chunk.ordinal !== undefined
                                ? `Chunk #${chunk.ordinal}`
                                : `Chunk ${chunk.id}`}
                            </Badge>
                            <span className="text-xs font-mono text-muted-foreground tabular-nums">
                              PAGE {chunk.page ?? '—'} · CHARS {chunk.charStart}–{chunk.charEnd}
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => handleCopy(chunk.id, chunk.text)}
                            title="Copy verbatim passage"
                            aria-label="Copy verbatim passage"
                          >
                            {isCopied ? (
                              <Check className="size-3.5 text-status-ok" />
                            ) : (
                              <Copy className="size-3.5" />
                            )}
                          </Button>
                        </div>

                        <p className="text-sm leading-relaxed text-foreground font-serif italic bg-background p-3 rounded-specimen border-l-2 border-brand">
                          &ldquo;{chunk.text}&rdquo;
                        </p>

                        <div className="flex items-center justify-between text-xs pt-1 border-t border-border/60">
                          <span className="text-muted-foreground">
                            Source: <strong className="text-foreground">{chunk.sourceTitle}</strong>
                          </span>
                          <span className="text-muted-foreground font-mono uppercase tracking-wider">
                            ANCHOR CHUNK
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
};
