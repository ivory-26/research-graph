import React, { useEffect, useMemo, useState } from 'react';
import { X, Download, ExternalLink, Loader2, AlertCircle } from 'lucide-react';
import rawWorkspace from '../../../fixtures/workspace.json';
import { HERO_EXPERIMENT_SPEC_RUN_A } from '../../../fixtures/hero-spec';
import { PINNED_IMAGE_PACKAGES } from '../../data/demoWorkspace';
import { buildParameterEnvironmentSource } from '../../shared/notebook-parameters';
import {
  findNotebookArtifact,
  type RunArtifactManifest,
  type RunArtifactManifestEntry,
} from '../../shared/run-artifacts';
import {
  artifactDownloadUrl,
  fetchRunArtifactManifest,
} from '../../utils/artifactClient';
import { isDatabaseWorkspaceId } from '../../utils/graphClient';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { RegistrationCrosshair } from '../ui/registration-crosshair';

/** The run an export is being made from, when a live database run is active. */
export interface ExportRunContext {
  runId: string;
  /** Display only; never used to authorize or address the request. */
  label?: string;
}

function buildReproducibleNotebook(spec = HERO_EXPERIMENT_SPEC_RUN_A) {
  const scriptCode = spec.files['main.py'] || '';
  const dataset = spec.datasets[0];
  const checks = spec.criteria.checks;

  const claimNode = (rawWorkspace.nodes as any[]).find((n) => n.type === 'claim');
  const claimQuote = claimNode?.data?.locator?.quote || '';
  const claimPage = claimNode?.data?.locator?.page;
  const claimCharStart = claimNode?.data?.locator?.charStart;
  const claimCharEnd = claimNode?.data?.locator?.charEnd;

  const pinnedPipPackages = Object.entries(PINNED_IMAGE_PACKAGES)
    .map(([pkg, ver]) => `"${pkg}==${ver}"`)
    .join(' ');

  return JSON.stringify(
    {
      cells: [
        {
          cell_type: 'markdown',
          metadata: {},
          source: [
            '# Reproducibility Record: Strobl et al. (2007)\n',
            '**Paper:** Strobl et al. (2007) *Bias in random forest variable importance measures: Illustrations, sources and a solution*\n',
            '**DOI:** `10.1186/1471-2105-8-25`\n',
            `**Claim (Verbatim, p. ${claimPage}, chars ${claimCharStart}–${claimCharEnd}):** "${claimQuote}"\n`,
            `**Mode:** ${spec.mode}\n`,
            '**Verdict Status:** Specification Preview (demo fixture, not a measured run)\n',
          ],
        },
        {
          cell_type: 'code',
          execution_count: null,
          metadata: {},
          outputs: [],
          source: [
            '# 1. Pinned dependencies install\n',
            `!pip install -q ${pinnedPipPackages}\n`,
          ],
        },
        {
          cell_type: 'code',
          execution_count: null,
          metadata: {},
          outputs: [],
          source: [
            '# 2. Dataset retrieval and verification\n',
            'import pathlib, urllib.request, hashlib\n',
            `dest_path = pathlib.Path("${dataset?.path || 'data/breast-w.arff'}")\n`,
            'dest_path.parent.mkdir(parents=True, exist_ok=True)\n',
            `data_url = "${dataset?.url || 'https://www.openml.org/data/download/52350/breast-w.arff'}"\n`,
            'if not dest_path.exists():\n',
            '    urllib.request.urlretrieve(data_url, dest_path)\n',
            'data_bytes = dest_path.read_bytes()\n',
            'print(f"Cached {dest_path}: {len(data_bytes)} bytes, sha256={hashlib.sha256(data_bytes).hexdigest()[:16]}...")\n',
          ],
        },
        {
          cell_type: 'code',
          execution_count: null,
          metadata: {},
          outputs: [],
          source: buildParameterEnvironmentSource(spec.parameters)
            .split('\n')
            .map((line) => line + '\n'),
        },
        {
          cell_type: 'code',
          execution_count: null,
          metadata: {},
          outputs: [],
          source: scriptCode.split('\n').map((line) => line + '\n'),
        },
        {
          cell_type: 'code',
          execution_count: null,
          metadata: {},
          outputs: [],
          source: [
            '# 4. Display generated metrics\n',
            'import json, pathlib\n',
            'metrics_path = pathlib.Path("/output/metrics.json")\n',
            'if not metrics_path.exists():\n',
            '    metrics_path = pathlib.Path("metrics.json")\n',
            'if metrics_path.exists():\n',
            '    with open(metrics_path) as f:\n',
            '        metrics = json.load(f)\n',
            '    print(json.dumps(metrics, indent=2))\n',
            'else:\n',
            '    print("metrics.json not found")\n',
          ],
        },
        {
          cell_type: 'markdown',
          metadata: {},
          source: [
            '### Evaluation Criteria\n',
            ...checks.map((c) => {
              const opMap: Record<string, string> = {
                lte: '<=',
                lt: '<',
                gte: '>=',
                gt: '>',
                eq: '==',
              };
              const opSymbol = opMap[c.op] || c.op;
              const explanation = c.metric.includes('impurity')
                ? 'evaluates whether high-cardinality noise is artificially favored and ranked among top predictors under impurity importance.'
                : 'evaluates whether permutation importance remedies the bias by dropping high-cardinality noise toward the bottom ranks.';
              return `- Target check: \`${c.metric}\` ${opSymbol} ${c.value} -> ${explanation}\n`;
            }),
          ],
        },
      ],
      metadata: {
        language_info: { name: 'python' },
      },
      nbformat: 4,
      nbformat_minor: 2,
    },
    null,
    2,
  );
}

function downloadBlob(content: string, type: string, filename: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

function artifactLabel(artifact: RunArtifactManifestEntry): string {
  return artifact.path.split('/').pop() || artifact.path;
}

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShowToast: (msg: string) => void;
  /**
   * A live database run to export from. A workspace without a selected run
   * can still export its graph.
   */
  activeRun?: ExportRunContext | null;
  /** Enables a live workspace JSON download when it is a database UUID. */
  workspaceId?: string | null;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  onShowToast,
  activeRun = null,
  workspaceId = null,
}) => {
  const [manifest, setManifest] = useState<RunArtifactManifest | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [workspaceDownloading, setWorkspaceDownloading] = useState(false);

  const liveRunId = activeRun?.runId ?? null;
  const liveWorkspaceId = isDatabaseWorkspaceId(workspaceId) ? workspaceId : null;
  const isDemo = liveRunId === null && liveWorkspaceId === null;

  useEffect(() => {
    if (!isOpen || !liveRunId) {
      setManifest(null);
      setError(null);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);
    setManifest(null);

    void fetchRunArtifactManifest(liveRunId).then((result) => {
      if (cancelled) return;
      setIsLoading(false);
      if (result.ok) {
        setManifest(result.manifest);
      } else {
        setError(result.error);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isOpen, liveRunId]);

  const notebook = useMemo(() => findNotebookArtifact(manifest), [manifest]);

  if (!isOpen) return null;

  const handleDownloadJson = () => {
    downloadBlob(
      JSON.stringify(rawWorkspace, null, 2),
      'application/json',
      'researchgraph-workspace.json',
    );
    onShowToast('Downloaded the demo workspace.json fixture (not a live workspace)');
    onClose();
  };

  const handleDownloadNotebook = () => {
    downloadBlob(
      buildReproducibleNotebook(),
      'application/x-ipynb+json',
      'strobl_rf_reproducibility.ipynb',
    );
    onShowToast('Downloaded the demo reproducible notebook (.ipynb, not a measured run)');
    onClose();
  };

  const handleDownloadLiveArtifact = (artifact: RunArtifactManifestEntry) => {
    if (!liveRunId) return;
    const anchor = document.createElement('a');
    anchor.href = artifactDownloadUrl(liveRunId, artifact.id);
    anchor.rel = 'noopener';
    anchor.download = artifactLabel(artifact);
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    onShowToast(`Downloading ${artifactLabel(artifact)} from run ${liveRunId.slice(0, 8)}…`);
  };

  const handleOpenColab = () => {
    window.open('https://colab.research.google.com/#create=true', '_blank', 'noopener');
    onShowToast('In Colab, use File → Upload notebook and select the downloaded .ipynb');
  };

  const handleDownloadLiveWorkspace = async () => {
    if (!liveWorkspaceId) return;
    setWorkspaceDownloading(true);
    try {
      const response = await fetch(`/api/graph?workspaceId=${encodeURIComponent(liveWorkspaceId)}`, {
        method: 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const payload = await response.json();
      downloadBlob(
        JSON.stringify(payload, null, 2),
        'application/json',
        `researchgraph-${liveWorkspaceId}.json`,
      );
      onShowToast('Downloaded the live workspace graph');
    } catch (err) {
      onShowToast(
        `Could not download the live workspace: ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      setWorkspaceDownloading(false);
    }
  };

  const runLabel = activeRun?.label
    ? activeRun.label
    : liveRunId
      ? `Run ${liveRunId.slice(0, 8)}`
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export Workspace"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-md animate-fade-in"
    >
      <div className="relative w-full max-w-lg max-h-screen overflow-y-auto rounded-specimen border border-border bg-card text-card-foreground shadow-2xl">
        <RegistrationCrosshair className="absolute -top-1 -left-1 z-10" />
        <RegistrationCrosshair className="absolute -top-1 -right-1 z-10" />
        <RegistrationCrosshair className="absolute -bottom-1 -left-1 z-10" />
        <RegistrationCrosshair className="absolute -bottom-1 -right-1 z-10" />

        <div className="flex items-center justify-between border-b border-border p-4">
          <div>
            <h3 className="font-serif text-lg font-semibold tracking-tight text-foreground">
              Export Workspace
            </h3>
            <p className="text-xs font-mono text-muted-foreground mt-0.5">
              {runLabel
                ? `Run artifacts for ${runLabel}`
                : isDemo
                  ? 'Demo fixture export'
                  : 'Export the current workspace graph'}
            </p>
          </div>
          <Button variant="ghost" size="icon-xs" onClick={onClose} aria-label="Close export modal">
            <X className="size-4" />
          </Button>
        </div>

        <div className="p-5 space-y-3.5">
          {isDemo ? (
            <>
              <div className="rounded-specimen border border-status-warn/40 border-l-4 border-l-status-warn bg-status-warn/10 px-3 py-2 text-xs text-foreground">
                Demo mode: files below come from <code className="font-mono">fixtures/</code>. Open
                a live experiment to export persisted run artifacts.
              </div>

              <div className="border border-border rounded-specimen divide-y divide-border bg-secondary/25">
                {/* Option 1: Jupyter Notebook */}
                <div className="flex items-center justify-between p-3.5 gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-specimen border border-brand/40 bg-brand-muted text-brand font-mono font-bold text-xs shrink-0">
                      IPYNB
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-foreground">
                        Demo Reproducibility Notebook
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        Fixture specification · not a measured run
                      </div>
                    </div>
                  </div>
                  <Button size="sm" onClick={handleDownloadNotebook}>
                    <Download className="size-3.5" />
                    <span>Export</span>
                  </Button>
                </div>

                {/* Option 2: Workspace JSON */}
                <div className="flex items-center justify-between p-3.5 gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-specimen border border-border bg-background text-foreground font-mono font-bold text-xs shrink-0">
                      JSON
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-foreground">
                        Workspace JSON Fixture
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        Complete demo graph: sources, claims, methods, runs
                      </div>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleDownloadJson}>
                    <Download className="size-3.5" />
                    <span>Export</span>
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <>
              {!liveRunId && (
                <p className="text-xs text-muted-foreground">
                  Select Export run artifacts on a completed run in Experiments to download a
                  notebook.
                </p>
              )}
              {isLoading && (
                <div className="flex items-center gap-2 rounded-specimen border border-border bg-secondary/30 p-3 text-xs text-muted-foreground">
                  <Loader2 className="size-4 animate-spin text-brand" />
                  <span>Loading artifact manifest for {liveRunId}…</span>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 rounded-specimen border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {manifest && (
                <div className="rounded-specimen border border-border bg-secondary/25 divide-y divide-border text-xs font-mono text-muted-foreground">
                  <div className="flex justify-between items-center gap-3 px-3.5 py-2">
                    <span>Status</span>
                    <Badge variant={manifest.verdict === 'match' ? 'success' : 'secondary'}>
                      {manifest.status}
                      {manifest.verdict ? ` · ${manifest.verdict}` : ''}
                    </Badge>
                  </div>
                  <div className="flex justify-between gap-3 px-3.5 py-2 tabular-nums">
                    <span>Attempt</span>
                    <span className="text-foreground">
                      {manifest.attempt}
                      {manifest.parentRunId ? ' · repaired from failed attempt' : ''}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 px-3.5 py-2">
                    <span>Run</span>
                    <span className="text-foreground truncate" title={manifest.runId}>
                      {manifest.runId}
                    </span>
                  </div>
                </div>
              )}

              {manifest && notebook && (
                <div className="rounded-specimen border border-border bg-secondary/25 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex size-10 items-center justify-center rounded-specimen border border-brand/40 bg-brand-muted text-brand font-mono font-bold text-xs shrink-0">
                        IPYNB
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-foreground">
                          Reproducibility Notebook
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          nbformat 4.5 · built from frozen spec and environment
                        </div>
                      </div>
                    </div>
                    <Button size="sm" onClick={() => handleDownloadLiveArtifact(notebook)}>
                      <Download className="size-3.5" />
                      <span>Download</span>
                    </Button>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
                    <span className="text-xs text-muted-foreground">
                      Colab-compatible: download, then File → Upload notebook.
                    </span>
                    <Button variant="outline" size="xs" onClick={handleOpenColab}>
                      <ExternalLink className="size-3" />
                      <span>Open Colab</span>
                    </Button>
                  </div>
                </div>
              )}

              {manifest && !notebook && !isLoading && (
                <div className="rounded-specimen border border-border bg-secondary/25 p-3 text-xs text-muted-foreground">
                  No persisted notebook for this run. Notebooks are written for successful runs.
                </div>
              )}

              {manifest && manifest.artifacts.length > 0 && (
                <div className="rounded-specimen border border-border bg-secondary/20 overflow-hidden">
                  <div className="border-b border-border px-3 py-2 text-xs font-mono uppercase tracking-wider text-muted-foreground">
                    Run artifacts
                  </div>
                  <ul className="divide-y divide-border">
                    {manifest.artifacts.map((artifact) => (
                      <li
                        key={artifact.id}
                        className="flex items-center justify-between gap-3 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-foreground">
                            {artifactLabel(artifact)}
                          </div>
                          <div className="text-xs font-mono text-muted-foreground tabular-nums">
                            {artifact.kind} · {formatBytes(artifact.bytes)}
                            {artifact.hasContent ? '' : ' · metadata only'}
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => handleDownloadLiveArtifact(artifact)}
                          disabled={!artifact.hasContent}
                          title={
                            artifact.hasContent
                              ? undefined
                              : 'This artifact has metadata but no stored bytes'
                          }
                        >
                          <Download className="size-3" />
                          <span>Download</span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex items-center justify-between rounded-specimen border border-border bg-secondary/30 p-3.5 gap-3">
                <div>
                  <div className="text-sm font-semibold text-foreground">Workspace JSON</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {liveWorkspaceId
                      ? 'Live graph rows for this workspace'
                      : 'No live database workspace selected'}
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDownloadLiveWorkspace}
                  disabled={!liveWorkspaceId || workspaceDownloading}
                >
                  {workspaceDownloading ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Download className="size-3.5" />
                  )}
                  <span>Export</span>
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
