import React, { useMemo, useCallback, useState, useEffect, useRef } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  ControlButton,
  MiniMap,
  Panel,
  BackgroundVariant,
  useNodesState,
  useEdgesState,
  useReactFlow,
} from '@xyflow/react';
import type { Node, Edge } from '@xyflow/react';
import {
  SourceNode,
  ClaimNode,
  MethodNode,
  DatasetNode,
  RunNode,
  ResultNode,
  NoteNode,
} from './CustomNodes';
import { MemoryNode } from './MemoryNode';
import { MemoryGraphToolbar, type MemoryGraphSettings } from './MemoryGraphToolbar';
import { CustomEvidenceEdge } from './CustomEdges';
import { computeForceLayout } from '../../utils/forceSimulation';
import {
  clearPersistedPositions,
  loadPersistedPositions,
  resolveNodePosition,
  savePersistedPositions,
  type PositionMap,
} from '../../utils/graphClient';
import type { WorkspaceNode, WorkspaceEdge } from '../../data/demoWorkspace';
import { useTheme } from '../../context/ThemeContext';
import {
  Search,
  Grid,
  MapPin,
  Lock,
  Unlock,
  Sparkles,
  Zap,
  X,
  LayoutGrid,
  Share2,
  Loader2,
  Tag,
  StickyNote,
} from 'lucide-react';

export type VisualizationMode = 'cards' | 'memory';

// Documented canvas framing (docs/05-plan.md): minZoom 0.2, maxZoom 2.4.
const FIT_PADDING = { cards: '8%', memory: '12%' } as const;

interface ResearchCanvasProps {
  initialNodes: WorkspaceNode[];
  initialEdges: WorkspaceEdge[];
  workspaceId?: string;
  isLoading?: boolean;
  selectedEdgeId: string | null;
  selectedNodeId: string | null;
  onSelectEdge: (edgeId: string) => void;
  onSelectNode: (nodeId: string | null) => void;
  onOpenNoteComposer?: (viewportCenter?: { x: number; y: number }) => void;
  getViewportCenterRef?: React.MutableRefObject<(() => { x: number; y: number }) | null>;
}

function CanvasInner({
  initialNodes,
  initialEdges,
  workspaceId,
  isLoading = false,
  selectedEdgeId,
  selectedNodeId,
  onSelectEdge,
  onSelectNode,
  onOpenNoteComposer,
  getViewportCenterRef,
}: ResearchCanvasProps) {
  const { setCenter, fitView, screenToFlowPosition } = useReactFlow();
  const { theme } = useTheme();

  useEffect(() => {
    if (getViewportCenterRef) {
      getViewportCenterRef.current = () => {
        try {
          return screenToFlowPosition({
            x: window.innerWidth / 2,
            y: window.innerHeight / 2,
          });
        } catch {
          return { x: 0, y: 0 };
        }
      };
    }
    return () => {
      if (getViewportCenterRef) {
        getViewportCenterRef.current = null;
      }
    };
  }, [getViewportCenterRef, screenToFlowPosition]);

  // Active visualization mode: 'cards' (Structured pipeline) or 'memory' (Organic force-directed graph)
  const [viewMode, setViewMode] = useState<VisualizationMode>('cards');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored =
        localStorage.getItem('rg_view_mode') || localStorage.getItem('rg_node_shape');
      if (stored === 'circles' || stored === 'memory') {
        setViewMode('memory');
      }
    }
  }, []);

  // Filter state for nodes
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [selectedTopicTag, setSelectedTopicTag] = useState<string | null>(null);
  const [gridVariant, setGridVariant] = useState<BackgroundVariant>(BackgroundVariant.Dots);
  const [showMinimap, setShowMinimap] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Available topic tags across loaded nodes
  const availableTopicTags = useMemo(() => {
    const topics = new Set<string>();
    initialNodes.forEach((n) => {
      n.tags?.forEach((t) => {
        if (t.category === 'topic' && t.label) {
          topics.add(t.label);
        }
      });
    });
    return Array.from(topics).sort();
  }, [initialNodes]);

  const handleOpenNoteComposer = () => {
    if (!onOpenNoteComposer) return;
    try {
      const center = screenToFlowPosition({
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
      });
      onOpenNoteComposer(center);
    } catch {
      onOpenNoteComposer({ x: 0, y: 0 });
    }
  };

  // Hover state for organic network focus
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  // Force simulation settings
  const [settings, setSettings] = useState<MemoryGraphSettings>({
    repulsion: 3400,
    linkDistance: 195,
    nodeSize: 1.0,
    linkThickness: 1.2,
    labelVisibility: 'selective',
    clusterHighlighting: true,
  });

  const [simulationSeed, setSimulationSeed] = useState(0);

  const handleToggleViewMode = (mode: VisualizationMode) => {
    setViewMode(mode);
    if (typeof window !== 'undefined') {
      localStorage.setItem('rg_view_mode', mode);
      localStorage.setItem('rg_node_shape', mode === 'memory' ? 'circles' : 'cards');
    }
    setTimeout(() => {
      fitView({ padding: FIT_PADDING[mode], duration: 500 });
    }, 60);
  };

  // Node counts for Memory Graph toolbar
  const nodeCounts = useMemo(() => {
    const counts = {
      all: initialNodes.length,
      source: 0,
      claim: 0,
      method: 0,
      dataset: 0,
      run: 0,
      result: 0,
      note: 0,
    };
    initialNodes.forEach((n) => {
      if (n.type in counts) (counts as any)[n.type] += 1;
    });
    return counts;
  }, [initialNodes]);

  // Compute organic force-directed layout
  const forceLayout = useMemo(() => {
    return computeForceLayout(
      initialNodes.map((n) => ({
        id: n.id,
        type: n.type,
      })),
      initialEdges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        relation: e.relation,
      })),
      {
        repulsion: settings.repulsion,
        linkDistance: settings.linkDistance,
        collisionPadding: 86,
      }
    );
  }, [initialNodes, initialEdges, settings.repulsion, settings.linkDistance, simulationSeed]);

  // References for tracking layout inputs, rendered positions, and manual user drags
  const userDraggedNodeIdsRef = useRef<Set<string>>(new Set());
  const nodesRef = useRef<Node[]>([]);
  const [persistedPositions, setPersistedPositions] = useState<PositionMap>({});

  // Load persisted node coordinates on the client after mount / viewMode / workspace switch (SSR-safe).
  // Keep userDraggedNodeIdsRef clear here so the synchronizer applies the restored coordinates
  // from `persistedPositions` instead of holding onto pre-load computed positions.
  useEffect(() => {
    const loaded = loadPersistedPositions(viewMode, undefined, workspaceId);
    userDraggedNodeIdsRef.current.clear();
    setPersistedPositions(loaded);
  }, [viewMode, workspaceId]);

  // React Flow's `fitView` prop only frames the first mount, and a database graph mounts empty
  // while its request is pending. Re-frame once when a workspace's graph first arrives, using the
  // documented padding. Keyed by workspace + node count so filters, selection, drags and same-shape
  // refetches never move the camera. The padding is read through a ref so a view-mode change during
  // the settle delay cannot cancel a scheduled fit.
  const viewModeRef = useRef(viewMode);
  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  const fittedGraphKeyRef = useRef<string | null>(
    initialNodes.length > 0 ? `${workspaceId ?? 'fixture'}:${initialNodes.length}` : null,
  );

  useEffect(() => {
    if (initialNodes.length === 0) return;
    const graphKey = `${workspaceId ?? 'fixture'}:${initialNodes.length}`;
    if (fittedGraphKeyRef.current === graphKey) return;
    fittedGraphKeyRef.current = graphKey;
    const timer = setTimeout(() => {
      fitView({ padding: FIT_PADDING[viewModeRef.current], duration: 0 });
    }, 60);
    return () => clearTimeout(timer);
  }, [initialNodes.length, workspaceId, fitView]);

  // Double-click focus on node and immediate neighborhood (centred on actually rendered position)
  const handleNodeDoubleClick = useCallback(
    (nodeId: string) => {
      const renderedNode = nodesRef.current.find((n) => n.id === nodeId);
      const nodePos = renderedNode
        ? renderedNode.position
        : viewMode === 'memory'
          ? forceLayout.positions[nodeId]
          : initialNodes.find((n) => n.id === nodeId)?.position;

      if (nodePos) {
        setCenter(nodePos.x + 30, nodePos.y + 30, { zoom: 1.55, duration: 600 });
        onSelectNode(nodeId);
      }
    },
    [viewMode, forceLayout, initialNodes, setCenter, onSelectNode]
  );

  const handleResetLayout = useCallback(() => {
    userDraggedNodeIdsRef.current.clear();
    clearPersistedPositions(viewMode, undefined, workspaceId);
    setPersistedPositions({});
    setSimulationSeed((s) => s + 1);
    setTimeout(() => {
      fitView({ padding: FIT_PADDING[viewMode], duration: 600 });
    }, 100);
  }, [fitView, viewMode, workspaceId]);

  const handleAnimateLayout = useCallback(() => {
    userDraggedNodeIdsRef.current.clear();
    clearPersistedPositions(viewMode, undefined, workspaceId);
    setPersistedPositions({});
    setSimulationSeed((s) => s + 1);
  }, [viewMode, workspaceId]);

  const nodeTypes = useMemo(
    () => ({
      source: viewMode === 'memory' ? MemoryNode : SourceNode,
      claim: viewMode === 'memory' ? MemoryNode : ClaimNode,
      method: viewMode === 'memory' ? MemoryNode : MethodNode,
      dataset: viewMode === 'memory' ? MemoryNode : DatasetNode,
      run: viewMode === 'memory' ? MemoryNode : RunNode,
      result: viewMode === 'memory' ? MemoryNode : ResultNode,
      note: viewMode === 'memory' ? MemoryNode : NoteNode,
    }),
    [viewMode]
  );

  const edgeTypes = useMemo(
    () => ({
      customEvidenceEdge: CustomEvidenceEdge,
    }),
    []
  );

  // Dynamic Lineage & Active Connections (Targeted 1-hop on hover, full BFS on explicit selection)
  const { connectedNodeIds, connectedEdgeIds } = useMemo(() => {
    // Priority: hover preview takes temporary precedence if present, otherwise selected node
    const isHovering = Boolean(hoveredNodeId);
    const activeId = hoveredNodeId || selectedNodeId;
    if (!activeId) {
      return {
        connectedNodeIds: new Set<string>(),
        connectedEdgeIds: new Set<string>(),
      };
    }

    const nodeSet = new Set<string>([activeId]);
    const edgeSet = new Set<string>();

    // Direct 1-hop connections (incident edges and adjacent nodes)
    for (const e of initialEdges) {
      if (e.source === activeId || e.target === activeId) {
        edgeSet.add(e.id);
        nodeSet.add(e.source);
        nodeSet.add(e.target);
      }
    }

    // On hover preview: keep focus strictly to 1-hop neighborhood to prevent visual clutter and name crowding!
    // On explicit node click/selection: traverse full multi-hop lineage for end-to-end evidence audit
    if (!isHovering && selectedNodeId) {
      // Upstream traversal
      let queue = [activeId];
      while (queue.length > 0) {
        const current = queue.shift()!;
        for (const e of initialEdges) {
          if (e.target === current) {
            edgeSet.add(e.id);
            if (!nodeSet.has(e.source)) {
              nodeSet.add(e.source);
              queue.push(e.source);
            }
          }
        }
      }

      // Downstream traversal
      queue = [activeId];
      while (queue.length > 0) {
        const current = queue.shift()!;
        for (const e of initialEdges) {
          if (e.source === current) {
            edgeSet.add(e.id);
            if (!nodeSet.has(e.target)) {
              nodeSet.add(e.target);
              queue.push(e.target);
            }
          }
        }
      }
    }

    return { connectedNodeIds: nodeSet, connectedEdgeIds: edgeSet };
  }, [hoveredNodeId, selectedNodeId, initialEdges]);

  const hasLineage = connectedNodeIds.size > 0;

  // Direct 1-hop neighbours for the selected node (for selective label display & highlighting)
  const directNeighborIds = useMemo(() => {
    if (!selectedNodeId) return new Set<string>();
    const neighbors = new Set<string>();
    for (const e of initialEdges) {
      if (e.source === selectedNodeId) neighbors.add(e.target);
      if (e.target === selectedNodeId) neighbors.add(e.source);
    }
    return neighbors;
  }, [selectedNodeId, initialEdges]);

  // Transform workspace nodes to ReactFlow nodes
  const rfNodes: Node[] = useMemo(() => {
    return initialNodes.map((n) => {
      let isCategoryDimmed = false;
      if (activeFilter === 'sources' && n.type !== 'source') isCategoryDimmed = true;
      if (activeFilter === 'claims' && n.type !== 'claim') isCategoryDimmed = true;
      if (activeFilter === 'methods' && n.type !== 'method') isCategoryDimmed = true;
      if (activeFilter === 'datasets' && n.type !== 'dataset') isCategoryDimmed = true;
      if (activeFilter === 'runs' && n.type !== 'run') isCategoryDimmed = true;
      if (activeFilter === 'results' && n.type !== 'result') isCategoryDimmed = true;
      if (activeFilter === 'notes' && n.type !== 'note') isCategoryDimmed = true;

      const isTopicDimmed = selectedTopicTag
        ? !n.tags?.some((t) => t.category === 'topic' && t.label === selectedTopicTag)
        : false;
      const isTopicHighlighted = selectedTopicTag
        ? Boolean(n.tags?.some((t) => t.category === 'topic' && t.label === selectedTopicTag))
        : false;

      const isLineageNode = hasLineage ? connectedNodeIds.has(n.id) : false;
      const isDimmed = isCategoryDimmed || isTopicDimmed || (hasLineage && !isLineageNode);
      const isHighlighted = (hasLineage ? isLineageNode : false) || isTopicHighlighted;

      // Position: persisted user drag coordinates (per viewMode & workspace), organic force-directed position, or cards pipeline position
      const fallbackPosition =
        viewMode === 'memory'
          ? forceLayout.positions[n.id] || { x: n.position.x - 450, y: n.position.y - 200 }
          : n.position;
      const position = resolveNodePosition(n.id, fallbackPosition, persistedPositions);

      return {
        id: n.id,
        type: n.type,
        position,
        selected: n.id === selectedNodeId,
        data: {
          ...n.data,
          title: (n.data as any)?.title || n.title,
          tags: n.tags,
          nodeShape: viewMode === 'memory' ? 'circles' : 'cards',
          isDimmed,
          isHighlighted,
          isDirectNeighbor: directNeighborIds.has(n.id),
          hasActiveSelection: Boolean(selectedNodeId),
          selectedNodeId,
          degree: forceLayout.nodeDegrees[n.id] || 1,
          radius: forceLayout.nodeRadii[n.id] || 21,
          nodeScale: settings.nodeSize,
          labelVisibility: settings.labelVisibility,
          clusterHighlighting: settings.clusterHighlighting,
          onNodeHover: (id: string) => setHoveredNodeId(id),
          onNodeLeave: () => setHoveredNodeId(null),
          onNodeDoubleClick: handleNodeDoubleClick,
        },
      };
    });
  }, [
    initialNodes,
    activeFilter,
    selectedTopicTag,
    hasLineage,
    connectedNodeIds,
    directNeighborIds,
    selectedNodeId,
    viewMode,
    forceLayout,
    persistedPositions,
    settings,
    handleNodeDoubleClick,
  ]);

  // Transform workspace edges to ReactFlow edges
  const rfEdges: Edge[] = useMemo(() => {
    return initialEdges.map((e) => {
      const isLineageEdge = hasLineage ? connectedEdgeIds.has(e.id) : false;
      const isSelected = e.id === selectedEdgeId;
      const isLineageActive = isLineageEdge || isSelected;
      const isDimmed = hasLineage && !isLineageEdge;

      return {
        id: e.id,
        source: e.source,
        target: e.target,
        type: 'customEvidenceEdge',
        selected: isSelected,
        data: {
          relation: e.relation,
          status: e.status,
          confidence: e.confidence,
          quote: e.quote,
          page: e.page,
          charStart: e.charStart,
          charEnd: e.charEnd,
          chunkNumber: e.chunkNumber,
          sourceTitle: e.sourceTitle,
          targetTitle: e.targetTitle,
          rationale: e.rationale,
          isLineageActive,
          isDimmed,
          isMemoryMode: viewMode === 'memory',
          linkThickness: settings.linkThickness,
          onSelectEdge,
        },
      };
    });
  }, [
    initialEdges,
    hasLineage,
    connectedEdgeIds,
    selectedEdgeId,
    viewMode,
    settings.linkThickness,
    onSelectEdge,
  ]);

  const [nodes, setNodes, onNodesChange] = useNodesState(rfNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(rfEdges);

  // Keep nodesRef in sync for coordinate center lookups
  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  // Track layout signature: recomputed layout applies when signature changes or node wasn't manually dragged
  const layoutSignature = `${viewMode}:${simulationSeed}:${settings.repulsion}:${settings.linkDistance}`;
  const prevLayoutSignatureRef = useRef(layoutSignature);

  const handleNodesChange = useCallback(
    (changes: any) => {
      if (Array.isArray(changes)) {
        for (const c of changes) {
          if (c.type === 'position' && (c.dragging || c.position)) {
            userDraggedNodeIdsRef.current.add(c.id);
          }
        }
      }
      onNodesChange(changes);
    },
    [onNodesChange]
  );

  // Synchronize state when nodes, viewMode, filters, or forceLayout change
  useEffect(() => {
    const signatureChanged = prevLayoutSignatureRef.current !== layoutSignature;
    if (signatureChanged) {
      prevLayoutSignatureRef.current = layoutSignature;
      userDraggedNodeIdsRef.current.clear();
    }

    setNodes((currentNodes) => {
      return rfNodes.map((rfNode) => {
        const match = currentNodes.find((cn) => cn.id === rfNode.id);
        const isDragged = userDraggedNodeIdsRef.current.has(rfNode.id);
        const useMatchPosition = !signatureChanged && isDragged && match;
        return {
          ...rfNode,
          position: useMatchPosition ? match.position : rfNode.position,
        };
      });
    });
  }, [rfNodes, layoutSignature, setNodes]);

  useEffect(() => {
    setEdges(rfEdges);
  }, [rfEdges, setEdges]);

  // Refit the viewport smoothly when the right-hand inspector panel opens or closes so right-edge nodes stay unclipped.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      fitView({ padding: FIT_PADDING[viewMode], duration: 240 });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [selectedNodeId, selectedEdgeId, viewMode, fitView]);

  // Click on node selects it and opens Contextual Inspector
  const handleNodeClick = useCallback(
    (_: any, node: Node) => {
      if (selectedNodeId === node.id) {
        onSelectNode(null);
      } else {
        onSelectNode(node.id);
      }
    },
    [selectedNodeId, onSelectNode]
  );

  const handleEdgeClick = useCallback(
    (_: any, edge: Edge) => {
      onSelectEdge(edge.id);
    },
    [onSelectEdge]
  );

  const handlePaneClick = useCallback(() => {
    if (selectedNodeId) {
      onSelectNode(null);
    }
  }, [selectedNodeId, onSelectNode]);

  // Search filtering
  const matchingNodes = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return initialNodes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        (n.data.text && String(n.data.text).toLowerCase().includes(q)) ||
        (n.data.sublabel && String(n.data.sublabel).toLowerCase().includes(q))
    );
  }, [searchQuery, initialNodes]);

  const handleJumpToNode = (node: WorkspaceNode) => {
    const renderedNode = nodesRef.current.find((n) => n.id === node.id);
    const pos = renderedNode
      ? renderedNode.position
      : viewMode === 'memory'
        ? forceLayout.positions[node.id] || { x: node.position.x - 450, y: node.position.y - 200 }
        : node.position;

    setCenter(pos.x + 40, pos.y + 40, {
      zoom: 1.35,
      duration: 600,
    });
    onSelectNode(node.id);
    setSearchQuery('');
    setIsSearchOpen(false);
  };

  const selectedNodeTitle = useMemo(() => {
    if (!selectedNodeId) return null;
    return initialNodes.find((n) => n.id === selectedNodeId)?.title || selectedNodeId;
  }, [selectedNodeId, initialNodes]);

  const gridDotColor = theme === 'dark' ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.07)';

  return (
    <div className="relative h-full w-full bg-background select-none transition-colors duration-200">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={handleNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStop={(_, node) => {
          userDraggedNodeIdsRef.current.add(node.id);
          const next = {
            ...persistedPositions,
            [node.id]: { x: Math.round(node.position.x), y: Math.round(node.position.y) },
          };
          savePersistedPositions(next, viewMode, undefined, workspaceId);
          setPersistedPositions(next);
        }}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodeClick={handleNodeClick}
        onEdgeClick={handleEdgeClick}
        onPaneClick={handlePaneClick}
        panOnDrag={!isLocked}
        zoomOnScroll={!isLocked}
        fitView
        fitViewOptions={{ padding: FIT_PADDING[viewMode] }}
        minZoom={0.2}
        maxZoom={2.4}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={gridVariant} gap={22} size={1} color={gridDotColor} />

        {/* Explicit pending state: a UUID workspace never paints the fixture while loading */}
        {isLoading && (
          <Panel position="top-center" className="pointer-events-none m-3">
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 rounded-xl border border-border bg-card/95 px-3.5 py-2 font-mono text-xs text-muted-foreground shadow-xl backdrop-blur-md"
            >
              <Loader2 className="size-3.5 animate-spin text-brand" />
              <span>Loading workspace graph from database…</span>
            </div>
          </Panel>
        )}

        {/* Unified Top Bar: Search, Focus & Toolbar */}
        <Panel
          position="top-left"
          className="m-3 left-0 right-0 flex flex-wrap items-start justify-between pointer-events-none gap-2"
        >
          {/* Left: Quick Search Dock & Lineage Badge */}
          <div className="flex flex-wrap items-center gap-2 pointer-events-auto min-w-0 max-w-full">
            <div className="relative">
              <div className="flex items-center gap-2 rounded-xl border border-border bg-card/95 px-3 py-1.5 shadow-xl backdrop-blur-md">
                <Search className="size-3.5 text-muted-foreground" />
                <input
                  id="canvas-node-search"
                  name="canvasNodeSearch"
                  aria-label="Jump to node"
                  type="text"
                  placeholder="Jump to node..."
                  value={searchQuery}
                  onFocus={() => setIsSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsSearchOpen(true);
                  }}
                  className="w-32 sm:w-44 bg-transparent text-xs text-foreground placeholder:text-muted-foreground outline-none font-mono"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setIsSearchOpen(false);
                    }}
                    className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </div>

              {isSearchOpen && matchingNodes.length > 0 && (
                <div className="absolute left-0 top-11 z-50 w-72 rounded-xl border border-border bg-popover p-1.5 shadow-2xl backdrop-blur-xl animate-fade-in space-y-1">
                  <div className="px-2 py-1 text-xs font-mono uppercase tracking-wider text-muted-foreground">
                    Matching Nodes
                  </div>
                  {matchingNodes.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => handleJumpToNode(n)}
                      className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-foreground hover:bg-surface-hover cursor-pointer transition-colors"
                    >
                      <div className="truncate font-medium">{n.title}</div>
                      <span className="font-mono text-xs uppercase text-muted-foreground ml-2 shrink-0">
                        {n.type}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {hasLineage && (
              <div className="flex items-center gap-1.5 rounded-xl border border-brand/60 bg-brand-muted px-2.5 py-1.5 text-xs font-mono text-brand shadow-xl backdrop-blur-md animate-fade-in truncate max-w-56">
                <Zap className="size-3.5 text-brand shrink-0" />
                <span className="truncate">
                  Focus: <strong className="text-foreground">{selectedNodeTitle}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onSelectNode(null);
                    setHoveredNodeId(null);
                  }}
                  className="ml-1 rounded-md p-0.5 hover:bg-brand/20 text-brand shrink-0 cursor-pointer"
                  title="Clear focus"
                >
                  <X className="size-3" />
                </button>
              </div>
            )}
          </div>

          {/* Right: View Mode Switcher & Exploration Toolbar */}
          <div className="flex min-w-0 max-w-full flex-wrap items-center justify-end gap-1.5 pointer-events-auto">
            <div className="flex items-center gap-0.5 rounded-xl border border-border bg-card/95 p-1 shadow-xl backdrop-blur-md">
              <button
                type="button"
                onClick={() => handleToggleViewMode('cards')}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-mono tracking-wider transition-colors cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-foreground text-background font-bold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title="Structured Cards Pipeline View"
              >
                <LayoutGrid className="size-3" />
                <span>CARDS</span>
              </button>
              <button
                type="button"
                onClick={() => handleToggleViewMode('memory')}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-mono tracking-wider transition-colors cursor-pointer ${
                  viewMode === 'memory'
                    ? 'bg-primary text-primary-foreground font-bold shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title="Organic Force-Directed Memory Graph"
              >
                <Share2 className="size-3" />
                <span>MEMORY GRAPH</span>
              </button>
            </div>

            {viewMode === 'memory' ? (
              <MemoryGraphToolbar
                activeFilter={activeFilter}
                onFilterChange={setActiveFilter}
                settings={settings}
                onSettingsChange={setSettings}
                onResetLayout={handleResetLayout}
                onFitView={() => fitView({ padding: FIT_PADDING.memory, duration: 500 })}
                isLocked={isLocked}
                onToggleLock={() => setIsLocked(!isLocked)}
                onAnimateLayout={handleAnimateLayout}
                nodeCounts={nodeCounts}
              />
            ) : (
              <>
                <div className="flex max-w-full flex-wrap items-center justify-end gap-1 rounded-xl border border-border bg-card/95 p-1 shadow-xl backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => setActiveFilter('all')}
                    className={`rounded-lg px-2.5 py-1 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                      activeFilter === 'all'
                        ? 'bg-foreground text-background font-bold'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFilter('sources')}
                    className={`rounded-lg px-2.5 py-1 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                      activeFilter === 'sources'
                        ? 'bg-foreground text-background font-bold'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Sources
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFilter('claims')}
                    className={`rounded-lg px-2.5 py-1 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                      activeFilter === 'claims'
                        ? 'bg-primary text-primary-foreground font-bold'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Claims
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFilter('methods')}
                    className={`rounded-lg px-2.5 py-1 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                      activeFilter === 'methods'
                        ? 'bg-foreground text-background font-bold'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Methods
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFilter('runs')}
                    className={`rounded-lg px-2.5 py-1 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                      activeFilter === 'runs'
                        ? 'bg-foreground text-background font-bold'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Runs
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFilter('notes')}
                    className={`rounded-lg px-2.5 py-1 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                      activeFilter === 'notes'
                        ? 'bg-status-warn text-primary-foreground font-bold'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Notes
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (gridVariant === BackgroundVariant.Dots) setGridVariant(BackgroundVariant.Lines);
                    else if (gridVariant === BackgroundVariant.Lines)
                      setGridVariant(BackgroundVariant.Cross);
                    else setGridVariant(BackgroundVariant.Dots);
                  }}
                  className="flex items-center gap-1 rounded-xl border border-border bg-card/95 px-2.5 py-1.5 text-xs text-muted-foreground shadow-xl backdrop-blur-md hover:text-foreground transition-colors cursor-pointer"
                  title="Toggle Grid Type"
                >
                  <Grid className="size-3.5" />
                  <span className="font-mono text-xs uppercase">
                    {gridVariant === BackgroundVariant.Dots
                      ? 'Dots'
                      : gridVariant === BackgroundVariant.Lines
                        ? 'Lines'
                        : 'Cross'}
                  </span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowMinimap(!showMinimap)}
              className={`flex items-center gap-1 rounded-xl border border-border bg-card/95 px-2.5 py-1.5 text-xs transition-colors shadow-xl backdrop-blur-md cursor-pointer ${
                showMinimap ? 'text-brand' : 'text-muted-foreground hover:text-foreground'
              }`}
              title="Toggle Map"
              aria-label="Toggle Minimap"
            >
              <MapPin className="size-3.5" />
            </button>

            {availableTopicTags.length > 0 && (
              <div className="flex items-center gap-1.5 rounded-xl border border-brand/35 bg-card/95 px-2.5 py-1 text-xs shadow-xl backdrop-blur-md">
                <Tag className="size-3 text-brand" />
                <span className="font-mono text-xs text-brand uppercase font-semibold">Topic:</span>
                <select
                  aria-label="Filter by topic"
                  value={selectedTopicTag || ''}
                  onChange={(e) => setSelectedTopicTag(e.target.value || null)}
                  className="bg-transparent font-mono text-xs text-foreground outline-none cursor-pointer"
                >
                  <option value="" className="bg-card text-foreground">
                    All Topics
                  </option>
                  {availableTopicTags.map((tag) => (
                    <option key={tag} value={tag} className="bg-card text-foreground">
                      #{tag}
                    </option>
                  ))}
                </select>
                {selectedTopicTag && (
                  <button
                    type="button"
                    onClick={() => setSelectedTopicTag(null)}
                    className="text-xs text-brand hover:text-destructive ml-1 font-bold cursor-pointer"
                    title="Clear topic focus"
                  >
                    ×
                  </button>
                )}
              </div>
            )}

            {onOpenNoteComposer && (
              <button
                type="button"
                onClick={handleOpenNoteComposer}
                className="flex items-center gap-1.5 rounded-xl border border-status-warn/50 bg-status-warn/10 px-3 py-1.5 text-xs text-status-warn font-mono uppercase font-bold shadow-xl backdrop-blur-md hover:bg-status-warn hover:text-primary-foreground transition-colors cursor-pointer"
                title="Add Auditor Note"
              >
                <StickyNote className="size-3.5" />
                <span>New Note</span>
              </button>
            )}
          </div>
        </Panel>

        {/* Bottom-center Constellation Status Overlay (wide viewports only so Controls & MiniMap never collide) */}
        {viewMode === 'memory' && !isLoading && (
          <Panel
            position="bottom-center"
            className="m-3 hidden 2xl:block select-none pointer-events-none animate-fade-in"
          >
            <div className="space-y-1 font-mono text-xs backdrop-blur-md bg-card/90 rounded-xl border border-border px-3.5 py-2.5 shadow-2xl">
              <div className="flex items-center gap-2 text-brand font-semibold tracking-wide">
                <span className="inline-block size-2 rounded-full bg-brand animate-pulse" />
                <span>
                  Memory Network: {initialNodes.length} nodes · {initialEdges.length} edges
                </span>
              </div>
              <div className="text-xs text-muted-foreground truncate max-w-xs md:max-w-md">
                Mode: Force-directed clustering · Click node to inspect · Double-click to zoom
              </div>
            </div>
          </Panel>
        )}

        {/* Controls Dock */}
        <Controls showInteractive={false}>
          <ControlButton
            onClick={() => setIsLocked(!isLocked)}
            title={isLocked ? 'Unlock canvas navigation' : 'Lock canvas navigation'}
          >
            {isLocked ? <Lock className="size-3.5 text-brand" /> : <Unlock className="size-3.5" />}
          </ControlButton>
          <ControlButton
            onClick={() => fitView({ padding: FIT_PADDING[viewMode], duration: 500 })}
            title="Reset View"
          >
            <Sparkles className="size-3.5 text-brand" />
          </ControlButton>
        </Controls>

        {/* Minimap */}
        {showMinimap && (
          <MiniMap
            className="hidden md:block"
            nodeStrokeWidth={2}
            zoomable
            pannable
            nodeColor={(n) => {
              if (theme === 'dark') {
                switch (n.type) {
                  case 'source':
                    return '#38bdf8';
                  case 'claim':
                    return '#f97316';
                  case 'method':
                    return '#a855f7';
                  case 'dataset':
                    return '#ec4899';
                  case 'run':
                    return '#f59e0b';
                  case 'result':
                    return '#10b981';
                  default:
                    return '#1e2229';
                }
              } else {
                switch (n.type) {
                  case 'source':
                    return '#0284c7';
                  case 'claim':
                    return '#ea580c';
                  case 'method':
                    return '#9333ea';
                  case 'dataset':
                    return '#db2777';
                  case 'run':
                    return '#d97706';
                  case 'result':
                    return '#059669';
                  default:
                    return '#cbd5e1';
                }
              }
            }}
          />
        )}
      </ReactFlow>
    </div>
  );
}

export const ResearchCanvas: React.FC<ResearchCanvasProps> = (props) => {
  return (
    <ReactFlowProvider>
      <CanvasInner {...props} />
    </ReactFlowProvider>
  );
};
