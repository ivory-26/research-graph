import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouterState } from '@tanstack/react-router';
import {
  Upload,
  Globe,
  GitBranch,
  Sparkles,
  ArrowRight,
  RefreshCw,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { IngestionPanel, type LiveSourceChunk } from './IngestionPanel';
import { DEMO_SOURCES } from '../../data/demoWorkspace';
import rawWorkspace from '../../../fixtures/workspace.json';
import { isDatabaseWorkspaceId } from '../../utils/graphClient';
import { MAX_PDF_BYTES, MAX_PDF_LABEL } from '../../shared/source-limits';
import { inferSourceKind } from '../../shared/source-kind';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { RegistrationCrosshair } from '../ui/registration-crosshair';
import { cn } from '../../lib/utils';

interface SourcesPageProps {
  onShowToast: (msg: string) => void;
  onIngestSource?: (title: string, kind: 'web' | 'repo' | 'pdf', url?: string) => void;
  /** Optional override; otherwise the active `?workspace=` is used. */
  workspaceId?: string;
  /** Called after a successful ingestion so the shell can refetch the graph. */
  onGraphChanged?: () => void;
}

interface SourceListItem {
  id: string;
  kind: string;
  title: string;
  url: string | null;
  doi: string | null;
  bytes: number;
  chunkCount: number;
  pages: number | null;
  needsOcr: boolean;
}

interface IngestSummary {
  title: string;
  chunkCount: number;
  claimCount: number;
  edgeCount: number;
  needsOcr: boolean;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function sourceVenue(source: SourceListItem): string {
  if (source.kind === 'repo') return 'GitHub / repository';
  if (source.kind === 'paper') return 'Paper';
  if (source.kind === 'dataset') return 'Dataset';
  if (source.kind === 'note') return 'Note';
  return 'Web page';
}

function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
}

export const SourcesPage: React.FC<SourcesPageProps> = ({
  onShowToast,
  onIngestSource,
  workspaceId,
  onGraphChanged,
}) => {
  const routerSearch = useRouterState({
    select: (state) => state.location.search as Record<string, unknown>,
  });
  const searchWorkspace =
    typeof routerSearch?.workspace === 'string' ? routerSearch.workspace : undefined;
  const activeWorkspaceId = workspaceId ?? searchWorkspace;
  const isLiveWorkspace = isDatabaseWorkspaceId(activeWorkspaceId);

  const [activeTab, setActiveTab] = useState<'pdf' | 'web'>('web');
  const [webUrl, setWebUrl] = useState('https://github.com/parrt/random-forest-importances');
  const [webTitle, setWebTitle] = useState(
    'Parr et al. (2018) Beware Default Random Forest Importances',
  );
  const [isIngestingWeb, setIsIngestingWeb] = useState(false);
  const [isChunkViewerOpen, setIsChunkViewerOpen] = useState(false);
  const [selectedSourceForViewer, setSelectedSourceForViewer] = useState<string | null>(null);

  const fixtureSources = useMemo(
    () =>
      DEMO_SOURCES.map((s) => {
        const node = (
          rawWorkspace.nodes as Array<{ id?: string; data?: { sourceId?: string; pages?: number } }>
        ).find((n) => n.data?.sourceId === s.id || n.id === s.id);
        return {
          id: s.id,
          title: s.title,
          venue: s.venue,
          pages: node?.data?.pages ?? 1,
          size: `${(s.bytes / 1024).toFixed(0)} KB`,
          status: 'SEEDED',
          doi: s.doi || s.url || '',
        };
      }),
    [],
  );

  const [liveSources, setLiveSources] = useState<SourceListItem[]>([]);
  const [isLoadingSources, setIsLoadingSources] = useState(() => isLiveWorkspace);
  const [sourcesError, setSourcesError] = useState<string | null>(null);
  const [lastIngest, setLastIngest] = useState<IngestSummary | null>(null);
  const [liveChunks, setLiveChunks] = useState<LiveSourceChunk[]>([]);
  const [isLoadingChunks, setIsLoadingChunks] = useState(false);
  const [chunksError, setChunksError] = useState<string | null>(null);

  const loadSources = useCallback(async () => {
    if (!isLiveWorkspace || !activeWorkspaceId) return;
    setIsLoadingSources(true);
    setSourcesError(null);
    try {
      const res = await fetch(
        `/api/sources?workspaceId=${encodeURIComponent(activeWorkspaceId)}`,
        { headers: { Accept: 'application/json' } },
      );
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(
          (body && typeof body.error === 'string' && body.error) || `HTTP ${res.status}`,
        );
      }
      const data = await res.json();
      setLiveSources(
        Array.isArray(data.sources)
          ? data.sources.map((row: Record<string, unknown>) => ({
              id: String(row.id),
              kind: String(row.kind),
              title: String(row.title),
              url: typeof row.url === 'string' ? row.url : null,
              doi: typeof row.doi === 'string' ? row.doi : null,
              bytes: Number(row.bytes) || 0,
              chunkCount: Number(row.chunkCount) || 0,
              pages: typeof row.pages === 'number' ? row.pages : null,
              needsOcr: row.needsOcr === true,
            }))
          : [],
      );
    } catch (err) {
      setLiveSources([]);
      setSourcesError(err instanceof Error ? err.message : 'Failed to load sources');
    } finally {
      setIsLoadingSources(false);
    }
  }, [isLiveWorkspace, activeWorkspaceId]);

  useEffect(() => {
    if (!isLiveWorkspace) {
      setLiveSources([]);
      setSourcesError(null);
      setLastIngest(null);
      return;
    }
    setLiveChunks([]);
    setSelectedSourceForViewer(null);
    void loadSources();
  }, [isLiveWorkspace, loadSources]);

  const notifyGraphChanged = () => {
    onGraphChanged?.();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('rg:workspace-updated', {
          detail: { workspaceId: activeWorkspaceId },
        }),
      );
    }
  };

  const openGraph = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('page', 'graph');
    if (activeWorkspaceId) url.searchParams.set('workspace', activeWorkspaceId);
    url.searchParams.delete('experimentId');
    window.location.assign(url.toString());
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (!isLiveWorkspace || !activeWorkspaceId) {
      onShowToast('PDF upload is available inside an authenticated workspace');
      e.target.value = '';
      return;
    }

    const file = files[0];
    if (!isPdfFile(file)) {
      onShowToast('Only PDF files can be uploaded');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      onShowToast(`PDF file exceeds the ${MAX_PDF_LABEL} limit`);
      e.target.value = '';
      return;
    }

    setIsIngestingWeb(true);
    setSourcesError(null);
    try {
      const form = new FormData();
      form.set('workspaceId', activeWorkspaceId);
      form.set('title', file.name.replace(/\.pdf$/i, ''));
      form.set('file', file);

      const res = await fetch('/api/sources', { method: 'POST', body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          (data && typeof data.error === 'string' && data.error) ||
            `Upload failed (HTTP ${res.status})`,
        );
      }

      setLastIngest({
        title: data?.source?.title ?? file.name,
        chunkCount: Number(data?.chunkCount) || 0,
        claimCount: Number(data?.claimCount) || 0,
        edgeCount: Number(data?.edgeCount) || 0,
        needsOcr: data?.needsOcr === true,
      });
      onIngestSource?.(file.name.replace(/\.pdf$/i, ''), 'pdf');
      await loadSources();
      notifyGraphChanged();
      onShowToast(
        data?.needsOcr
          ? 'PDF stored, but it needs OCR before claims can be extracted'
          : `Ingested ${data?.source?.title ?? file.name}: ${Number(data?.chunkCount) || 0} chunks, ${Number(data?.claimCount) || 0} claims`,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      setSourcesError(message);
      onShowToast(message);
    } finally {
      setIsIngestingWeb(false);
      e.target.value = '';
    }
  };

  const handleWebIngest = async () => {
    if (!webUrl.trim() || isIngestingWeb) return;

    if (!isLiveWorkspace || !activeWorkspaceId) {
      onShowToast('Connect an authenticated workspace before ingesting a source');
      return;
    }

    const kind = inferSourceKind(webUrl);
    const cleanTitle = webTitle.trim() || (kind === 'repo' ? 'GitHub Repo Source' : 'Web Source');

    setIsIngestingWeb(true);
    setSourcesError(null);
    onShowToast(`Scraping and extracting ${cleanTitle}...`);

    try {
      const res = await fetch('/api/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          workspaceId: activeWorkspaceId,
          kind,
          url: webUrl.trim(),
          title: cleanTitle,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          (data && typeof data.error === 'string' && data.error) ||
            `Ingestion failed (HTTP ${res.status})`,
        );
      }

      setLastIngest({
        title: data?.source?.title ?? cleanTitle,
        chunkCount: Number(data?.chunkCount) || 0,
        claimCount: Number(data?.claimCount) || 0,
        edgeCount: Number(data?.edgeCount) || 0,
        needsOcr: data?.needsOcr === true,
      });
      onIngestSource?.(cleanTitle, kind, webUrl.trim());
      await loadSources();
      notifyGraphChanged();
      onShowToast(
        `Ingested ${data?.source?.title ?? cleanTitle}: ${Number(data?.chunkCount) || 0} chunks, ${Number(data?.claimCount) || 0} claims, ${Number(data?.edgeCount) || 0} edges`,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Source ingestion failed';
      setSourcesError(message);
      onShowToast(message);
    } finally {
      setIsIngestingWeb(false);
    }
  };

  const handleOpenChunks = async (sourceId: string) => {
    setSelectedSourceForViewer(sourceId);

    if (!isLiveWorkspace || !activeWorkspaceId) {
      setIsChunkViewerOpen(true);
      return;
    }

    setIsChunkViewerOpen(true);
    setIsLoadingChunks(true);
    setChunksError(null);
    setLiveChunks([]);
    try {
      const res = await fetch(
        `/api/sources?workspaceId=${encodeURIComponent(activeWorkspaceId)}&sourceId=${encodeURIComponent(sourceId)}`,
        { headers: { Accept: 'application/json' } },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          (data && typeof data.error === 'string' && data.error) ||
            `Failed to load chunks (HTTP ${res.status})`,
        );
      }
      setLiveChunks(
        Array.isArray(data.chunks)
          ? data.chunks.map((chunk: Record<string, unknown>) => ({
              id: String(chunk.id),
              sourceId: String(chunk.sourceId),
              sourceTitle: String(chunk.sourceTitle),
              ordinal: Number(chunk.ordinal) || 0,
              page: typeof chunk.page === 'number' ? chunk.page : null,
              text: String(chunk.text),
              charStart: Number(chunk.charStart) || 0,
              charEnd: Number(chunk.charEnd) || 0,
            }))
          : [],
      );
    } catch (err) {
      setChunksError(err instanceof Error ? err.message : 'Failed to load chunks');
    } finally {
      setIsLoadingChunks(false);
    }
  };

  const sources = isLiveWorkspace
    ? liveSources.map((source) => ({
        id: source.id,
        title: source.title,
        venue: sourceVenue(source),
        pages: source.pages ?? '—',
        size: formatBytes(source.bytes),
        status: source.needsOcr ? 'NEEDS OCR' : 'EXTRACTED',
        doi: source.doi || source.url || `${source.chunkCount} chunks`,
        chunkCount: source.chunkCount,
      }))
    : fixtureSources;

  const panelSources = sources.map((s) => ({
    id: s.id,
    title: s.title,
    venue: s.venue,
    pages: typeof s.pages === 'number' ? s.pages : 0,
    size: s.size,
    status: s.status,
    doi: s.doi,
  }));

  const stageStatusVariant = (
    active: boolean,
    done: boolean,
  ): { label: string; variant: 'warning' | 'success' | 'secondary' } => {
    if (isIngestingWeb) return { label: 'RUNNING', variant: 'warning' };
    if (done) return { label: 'DONE', variant: 'success' };
    if (active) return { label: 'READY', variant: 'secondary' };
    return { label: 'STANDBY', variant: 'secondary' };
  };

  const ingestStage = lastIngest;

  return (
    <div className="mx-auto max-w-7xl p-6 space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="border-b border-border pb-5 space-y-1.5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-foreground">
            Research Sources
          </h1>
          <Badge variant={isLiveWorkspace ? 'success' : 'brand'}>
            {isLiveWorkspace ? 'Live Ingestion' : 'Demo Fixture'}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Ingest PDFs, academic articles, or repositories to extract verbatim chunks and claims.
        </p>
      </div>

      {/* Architectural Hairline Grid: Ingestion Form & Pipeline Status */}
      <div className="relative border border-border bg-card rounded-specimen">
        <RegistrationCrosshair className="absolute -top-1 -left-1 z-10" />
        <RegistrationCrosshair className="absolute -top-1 -right-1 z-10" />
        <RegistrationCrosshair className="absolute -bottom-1 -left-1 z-10" />
        <RegistrationCrosshair className="absolute -bottom-1 -right-1 z-10" />

        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-border">
          {/* Ingestion Cell */}
          <div className="p-6 space-y-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-base font-semibold text-foreground">
                <Sparkles className="size-4 text-brand" />
                <span>Add New Source</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Character-offset chunking, SHA-256 checksums, and pgvector embeddings.
              </p>
            </div>

            {!isLiveWorkspace && (
              <div className="rounded-specimen border border-status-warn/40 border-l-4 border-l-status-warn bg-status-warn/10 px-3.5 py-2.5 text-xs text-foreground">
                Offline demo workspace. Switch to a database workspace to ingest real sources.
              </div>
            )}

            {sourcesError && (
              <div className="flex items-start gap-2 rounded-specimen border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
                <AlertTriangle className="size-4 mt-0.5 shrink-0" />
                <span>{sourcesError}</span>
              </div>
            )}

            <Tabs
              value={activeTab}
              onValueChange={(value) => setActiveTab(value as 'pdf' | 'web')}
            >
              <TabsList>
                <TabsTrigger value="web">Firecrawl URL</TabsTrigger>
                <TabsTrigger value="pdf">Upload PDF</TabsTrigger>
              </TabsList>

              <TabsContent value="web">
                <div className="space-y-4 rounded-specimen border border-border bg-secondary/25 p-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="source-url-input"
                      className="block text-xs font-mono uppercase tracking-wider text-muted-foreground"
                    >
                      Target URL (Paper or GitHub Repo)
                    </label>
                    <div className="flex items-center gap-2 rounded-machined border border-input bg-background px-3 py-2">
                      <Globe className="size-4 text-brand shrink-0" />
                      <input
                        id="source-url-input"
                        type="text"
                        value={webUrl}
                        onChange={(e) => setWebUrl(e.target.value)}
                        placeholder="https://github.com/..."
                        className="w-full bg-transparent text-sm text-foreground font-mono outline-none placeholder:text-muted-foreground"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="source-title-input"
                      className="block text-xs font-mono uppercase tracking-wider text-muted-foreground"
                    >
                      Citation Title Label
                    </label>
                    <input
                      id="source-title-input"
                      type="text"
                      value={webTitle}
                      onChange={(e) => setWebTitle(e.target.value)}
                      placeholder="Citation title..."
                      className="w-full rounded-machined border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 placeholder:text-muted-foreground"
                    />
                  </div>

                  <Button
                    type="button"
                    onClick={() => void handleWebIngest()}
                    disabled={isIngestingWeb || !webUrl.trim() || !isLiveWorkspace}
                    className="w-full"
                  >
                    {isIngestingWeb ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        <span>Scraping, embedding and extracting…</span>
                      </>
                    ) : (
                      <>
                        <span>Add Source to Workspace</span>
                        <ArrowRight className="size-4" />
                      </>
                    )}
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="pdf">
                <label className="group flex flex-col items-center justify-center rounded-specimen border-2 border-dashed border-border hover:border-brand bg-secondary/25 p-8 text-center cursor-pointer transition-colors">
                  <Upload className="size-8 text-brand mb-3 transition-transform group-hover:-translate-y-0.5" />
                  <span className="text-sm font-semibold text-foreground">
                    Drop research PDFs here
                  </span>
                  <span className="mt-1 text-xs font-mono text-muted-foreground">
                    PDF up to {MAX_PDF_LABEL} · coordinate extraction · SHA-256
                  </span>
                  <span className="mt-4 inline-flex h-9 items-center justify-center rounded-machined bg-primary px-4 text-xs font-semibold text-primary-foreground machined-bevel">
                    {isIngestingWeb ? 'Ingesting…' : 'Select PDF File'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf"
                    multiple={false}
                    className="hidden"
                    disabled={isIngestingWeb || !isLiveWorkspace}
                    onChange={(e) => void handleFileUpload(e)}
                  />
                </label>
              </TabsContent>
            </Tabs>

            <div className="border-t border-border pt-3 space-y-1 text-xs text-muted-foreground font-mono">
              <div className="uppercase tracking-wider text-dim">Extraction Safeguards</div>
              <div>· Verbatim page &amp; character offset preservation</div>
              <div>· 768-dim semantic pgvector passage indexing</div>
            </div>
          </div>

          {/* Pipeline Status Cell */}
          <div className="p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-foreground">
                  Ingestion Pipeline Status
                </h2>
                <p className="text-sm text-muted-foreground">
                  Stage-by-stage verification for ingested documents.
                </p>
              </div>
              {isLiveWorkspace && (
                <Button variant="ghost" size="sm" onClick={openGraph}>
                  <RefreshCw className="size-3.5" />
                  <span>Open Graph</span>
                </Button>
              )}
            </div>

            <div className="divide-y divide-border border-t border-border">
              {[
                {
                  title: 'File & URL validation',
                  desc: 'PDF validation, Firecrawl scrape & SHA-256 checksum',
                  state: isLiveWorkspace
                    ? stageStatusVariant(false, Boolean(lastIngest))
                    : stageStatusVariant(false, false),
                },
                {
                  title: 'Text extraction (unpdf & Firecrawl)',
                  desc: 'Column-aware reading order recovery',
                  state: isLiveWorkspace
                    ? stageStatusVariant(true, (ingestStage?.chunkCount ?? 0) > 0)
                    : stageStatusVariant(false, false),
                },
                {
                  title: 'Chunk generation & Anchor mapping',
                  desc: '~800-token chunks with verbatim character bounds',
                  state: isLiveWorkspace
                    ? stageStatusVariant(true, (ingestStage?.chunkCount ?? 0) > 0)
                    : stageStatusVariant(false, false),
                },
                {
                  title: 'pgvector Embedding & Claim extraction',
                  desc: 'Semantic vector indexing & verbatim quote lock',
                  state: isLiveWorkspace
                    ? stageStatusVariant(true, (ingestStage?.claimCount ?? 0) > 0)
                    : stageStatusVariant(false, false),
                },
              ].map((step) => (
                <div key={step.title} className="flex items-center justify-between gap-3 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="size-2 rounded-specimen bg-status-ok shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">
                        {step.title}
                      </div>
                      <div className="text-xs text-muted-foreground">{step.desc}</div>
                    </div>
                  </div>
                  <Badge variant={step.state.variant}>{step.state.label}</Badge>
                </div>
              ))}
            </div>

            {isLiveWorkspace && lastIngest && (
              <div className="rounded-specimen border border-border bg-secondary/30 p-3.5 text-xs space-y-1">
                <div className="font-semibold text-foreground">{lastIngest.title}</div>
                <div className="font-mono text-muted-foreground tabular-nums">
                  {lastIngest.chunkCount} chunks · {lastIngest.claimCount} claims ·{' '}
                  {lastIngest.edgeCount} edges
                </div>
                {lastIngest.needsOcr && (
                  <div className="text-status-warn">
                    Source stored, but OCR is required before claim extraction.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Active Sources Ledger */}
      <div className="border border-border bg-card rounded-specimen overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/30 px-5 py-3.5">
          <h2 className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Workspace Sources ({sources.length})
          </h2>
          {isLiveWorkspace && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void loadSources()}
              disabled={isLoadingSources}
            >
              <RefreshCw className={cn('size-3.5', isLoadingSources && 'animate-spin')} />
              <span>Refresh</span>
            </Button>
          )}
        </div>

        {isLiveWorkspace && sourcesError && liveSources.length === 0 ? (
          <div className="p-6 text-center text-sm text-destructive">{sourcesError}</div>
        ) : isLiveWorkspace && !sourcesError && !isLoadingSources && sources.length === 0 ? (
          <div className="p-8 text-center space-y-1.5">
            <div className="text-sm font-semibold text-foreground">No sources yet</div>
            <p className="text-xs text-muted-foreground">
              Add a paper or repository above to extract chunks and claims.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {sources.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4 hover:bg-surface-hover transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-specimen border border-brand/35 bg-brand-muted text-brand font-mono text-xs font-bold">
                    {s.venue.includes('GitHub') ? <GitBranch className="size-4" /> : 'PDF'}
                  </div>
                  <div className="min-w-0">
                    <div className="font-serif text-base font-semibold text-foreground truncate">
                      {s.title}
                    </div>
                    <div className="text-xs font-mono text-muted-foreground mt-0.5 truncate tabular-nums">
                      {s.venue} · {s.pages} pages · {s.size} · {s.doi}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <Badge variant="secondary">{s.status}</Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleOpenChunks(s.id)}
                    title={`View extracted text chunks for ${s.title}`}
                  >
                    View Chunks
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Chunk Viewer Drawer */}
      <IngestionPanel
        isOpen={isChunkViewerOpen}
        onClose={() => setIsChunkViewerOpen(false)}
        initialTab="chunks"
        selectedSourceId={selectedSourceForViewer}
        sources={panelSources}
        chunks={isLiveWorkspace ? liveChunks : undefined}
        isLoadingChunks={isLiveWorkspace && isLoadingChunks}
        chunksError={isLiveWorkspace ? chunksError : null}
        live={isLiveWorkspace}
      />
    </div>
  );
};
