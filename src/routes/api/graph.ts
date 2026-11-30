import { createFileRoute } from '@tanstack/react-router';
import { asc, eq } from 'drizzle-orm';

import { getDb } from '../../db/client';
import { edges, experiments, nodeTags, nodes, runs, sourceChunks, sources } from '../../db/schema';
import { requireWorkspaceAccess } from '../../server/auth/workspace.server';
import { formatGraphEdges } from '../../server/graph-evidence';
import { layoutGraphNodes } from '../../server/graph-layout';
import {
  AuthConfigurationError,
  AuthUnavailableError,
  UnauthenticatedError,
  WorkspaceAccessDeniedError,
} from '../../server/auth.server';

/**
 * Auth-guarded, workspace-scoped Graph API endpoint.
 *
 * Reads persisted graph nodes and evidenced edges (joined with source_chunks
 * for verbatim chunk text, page, and character offsets) from Postgres.
 */
export const Route = createFileRoute('/api/graph')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const workspaceId = url.searchParams.get('workspaceId')?.trim();

        if (!workspaceId) {
          return Response.json(
            { error: 'workspaceId query parameter is required' },
            { status: 400, headers: { 'Cache-Control': 'no-store' } },
          );
        }

        try {
          const membership = await requireWorkspaceAccess(request, workspaceId);
          const db = getDb();
          const workspaceChunks = db
            .select({
              id: sourceChunks.id,
              text: sourceChunks.text,
              page: sourceChunks.page,
              ordinal: sourceChunks.ordinal,
              charStart: sourceChunks.charStart,
              charEnd: sourceChunks.charEnd,
              sourceTitle: sources.title,
            })
            .from(sourceChunks)
            .innerJoin(sources, eq(sourceChunks.sourceId, sources.id))
            .where(eq(sources.workspaceId, membership.workspaceId))
            .as('workspace_chunks');
          const workspaceRuns = db
            .select({ id: runs.id, attempt: runs.attempt, status: runs.status })
            .from(runs)
            .innerJoin(experiments, eq(runs.experimentId, experiments.id))
            .where(eq(experiments.workspaceId, membership.workspaceId))
            .as('workspace_runs');

          const [dbNodes, dbEdgeRows, dbTags] = await Promise.all([
            db
              .select()
              .from(nodes)
              .where(eq(nodes.workspaceId, membership.workspaceId))
              .orderBy(asc(nodes.createdAt), asc(nodes.id)),
            db
              .select({
                edge: edges,
                chunkText: workspaceChunks.text,
                chunkPage: workspaceChunks.page,
                chunkOrdinal: workspaceChunks.ordinal,
                chunkCharStart: workspaceChunks.charStart,
                chunkCharEnd: workspaceChunks.charEnd,
                evidenceSourceTitle: workspaceChunks.sourceTitle,
                runAttempt: workspaceRuns.attempt,
                runStatus: workspaceRuns.status,
              })
              .from(edges)
              .leftJoin(workspaceChunks, eq(edges.evidenceChunkId, workspaceChunks.id))
              .leftJoin(workspaceRuns, eq(edges.evidenceRunId, workspaceRuns.id))
              .where(eq(edges.workspaceId, membership.workspaceId))
              .orderBy(asc(edges.createdAt), asc(edges.id)),
            db
              .select({
                nodeId: nodeTags.nodeId,
                label: nodeTags.label,
                category: nodeTags.category,
              })
              .from(nodeTags)
              .where(eq(nodeTags.workspaceId, membership.workspaceId))
              .orderBy(asc(nodeTags.createdAt), asc(nodeTags.id)),
          ]);

          const tagsByNodeId = new Map<string, { label: string; category: (typeof dbTags)[number]['category'] }[]>();
          for (const tag of dbTags) {
            const list = tagsByNodeId.get(tag.nodeId);
            if (list) {
              list.push({ label: tag.label, category: tag.category });
            } else {
              tagsByNodeId.set(tag.nodeId, [{ label: tag.label, category: tag.category }]);
            }
          }

          const nodeTitleById = new Map(dbNodes.map((n) => [n.id, n.title]));

          // Deterministic placement that preserves authored coordinates, splits
          // coincident run/result projections, and keeps fallback columns clear
          // of stored cards. See src/server/graph-layout.ts.
          const layout = layoutGraphNodes(dbNodes);

          const formattedNodes = dbNodes.map((n) => {
            const position = layout.get(n.id) ?? { x: n.positionX, y: n.positionY };
            return {
              id: n.id,
              type: n.type,
              title: n.title,
              position,
              tags: tagsByNodeId.get(n.id) ?? [],
              data: {
                ...(n.data as Record<string, unknown>),
                title: n.title,
              },
            };
          });

          const formattedEdges = formatGraphEdges(dbEdgeRows, nodeTitleById);

          return Response.json(
            {
              nodes: formattedNodes,
              edges: formattedEdges,
              source: 'database',
            },
            {
              headers: {
                'Content-Type': 'application/json',
                'Cache-Control': 'private, no-store',
                Vary: 'Cookie',
              },
            },
          );
        } catch (err: unknown) {
          if (
            err instanceof UnauthenticatedError ||
            err instanceof WorkspaceAccessDeniedError ||
            err instanceof AuthUnavailableError ||
            err instanceof AuthConfigurationError
          ) {
            return Response.json(
              { error: err.message, code: err.code },
              { status: err.status, headers: { 'Cache-Control': 'no-store' } },
            );
          }
          return Response.json(
            { error: 'Failed to load workspace graph' },
            { status: 500, headers: { 'Cache-Control': 'no-store' } },
          );
        }
      },
    },
  },
});
