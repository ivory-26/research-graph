import type { NodeTag, GraphNode, GraphEdge } from '../shared/types';
import type { WorkspaceNode } from '../data/demoWorkspace';

export interface CreateNotePayload {
  workspaceId: string;
  title: string;
  body: string;
  tags?: NodeTag[];
  positionX?: number;
  positionY?: number;
}

export interface UpdateNotePayload {
  workspaceId: string;
  title?: string;
  body?: string;
  tags?: NodeTag[];
}

export interface UpdateEdgeStatusPayload {
  workspaceId: string;
  status: 'accepted' | 'rejected' | 'suggested';
}

export async function createNoteNode(payload: CreateNotePayload): Promise<GraphNode> {
  const res = await fetch('/api/nodes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || `HTTP ${res.status}`);
  }

  return (await res.json()) as GraphNode;
}

export async function updateNoteNode(
  nodeId: string,
  payload: UpdateNotePayload,
): Promise<GraphNode> {
  const res = await fetch(`/api/nodes/${encodeURIComponent(nodeId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || `HTTP ${res.status}`);
  }

  return (await res.json()) as GraphNode;
}

export async function updateEdgeReviewStatus(
  edgeId: string,
  payload: UpdateEdgeStatusPayload,
): Promise<GraphEdge> {
  const res = await fetch(`/api/edges/${encodeURIComponent(edgeId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || `HTTP ${res.status}`);
  }

  return (await res.json()) as GraphEdge;
}

/**
 * Extracts all unique tags from an array of workspace nodes.
 */
export function collectWorkspaceTags(nodes: readonly WorkspaceNode[]): NodeTag[] {
  const map = new Map<string, NodeTag>();
  for (const n of nodes) {
    if (Array.isArray(n.tags)) {
      for (const t of n.tags) {
        if (t && t.label && t.category) {
          const key = `${t.category}:${t.label}`;
          if (!map.has(key)) {
            map.set(key, { label: t.label, category: t.category });
          }
        }
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
}
