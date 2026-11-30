import { createFileRoute } from '@tanstack/react-router'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'

import { getDb } from '../../../db/client'
import { nodeTags, nodes } from '../../../db/schema'
import {
  AuthConfigurationError,
  AuthUnavailableError,
  UnauthenticatedError,
  WorkspaceAccessDeniedError,
} from '../../../server/auth.server'
import { requireWorkspaceAccess } from '../../../server/auth/workspace.server'
import { assertSameOrigin } from '../../../server/pipeline-delivery/authorization'
import { normalizeTagLabel, TAG_CATEGORIES } from '../../../shared/tags'
import type { TagCategory } from '../../../shared/types'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const UpdateNoteSchema = z.object({
  workspaceId: z.string().regex(UUID_REGEX, 'workspaceId must be a valid UUID'),
  title: z.string().trim().min(1, 'title cannot be empty').max(256, 'title must be at most 256 characters').optional(),
  body: z.string().trim().min(1, 'body cannot be empty').max(10000, 'body must be at most 10000 characters').optional(),
  tags: z
    .array(
      z.object({
        label: z.string().min(1, 'tag label cannot be empty'),
        category: z.enum(TAG_CATEGORIES),
      }),
    )
    .optional(),
})

const AUTH_ERRORS = [
  UnauthenticatedError,
  WorkspaceAccessDeniedError,
  AuthUnavailableError,
  AuthConfigurationError,
] as const

function authErrorResponse(err: unknown): Response | null {
  for (const ErrorType of AUTH_ERRORS) {
    if (err instanceof ErrorType) {
      if (err instanceof WorkspaceAccessDeniedError) {
        return Response.json(
          { error: 'Workspace not found', code: 'WORKSPACE_NOT_FOUND' },
          { status: 404, headers: { 'Cache-Control': 'no-store' } },
        )
      }
      return Response.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: { 'Cache-Control': 'no-store' } },
      )
    }
  }
  return null
}

function jsonError(message: string, status: number, code?: string): Response {
  return Response.json(
    code ? { error: message, code } : { error: message },
    { status, headers: { 'Cache-Control': 'no-store' } },
  )
}

export const Route = createFileRoute('/api/nodes/$nodeId')({
  server: {
    handlers: {
      PATCH: async ({ request, params }) => {
        try {
          assertSameOrigin(request, { requireOrigin: true })
        } catch {
          return jsonError('Cross-origin requests are not allowed', 403, 'ORIGIN_MISMATCH')
        }

        const nodeId = params.nodeId?.trim()
        if (!nodeId || !UUID_REGEX.test(nodeId)) {
          return jsonError('Invalid nodeId parameter', 400, 'INVALID_NODE_ID')
        }

        let bodyJson: unknown
        try {
          bodyJson = await request.json()
        } catch {
          return jsonError('Invalid JSON body', 400, 'INVALID_JSON')
        }

        const parsed = UpdateNoteSchema.safeParse(bodyJson)
        if (!parsed.success) {
          return jsonError(parsed.error.issues[0]?.message ?? 'Validation failed', 400, 'VALIDATION_ERROR')
        }

        const { workspaceId, title, body, tags } = parsed.data

        try {
          await requireWorkspaceAccess(request, workspaceId)
        } catch (err) {
          const authResp = authErrorResponse(err)
          if (authResp) return authResp
          return jsonError('Failed to verify workspace access', 500)
        }

        const db = getDb()

        // Verify the node exists in this workspace and is of type 'note'
        // If node exists in another workspace, return 404 to avoid leaking existence
        const [existingNode] = await db
          .select()
          .from(nodes)
          .where(and(eq(nodes.id, nodeId), eq(nodes.workspaceId, workspaceId)))
          .limit(1)

        if (!existingNode) {
          return jsonError('Node not found', 404, 'NODE_NOT_FOUND')
        }

        if (existingNode.type !== 'note') {
          return jsonError('Only note nodes can be edited', 400, 'ONLY_NOTES_EDITABLE')
        }

        // Validate and normalize tags if supplied
        let normalizedTags: { label: string; category: TagCategory }[] | undefined
        if (tags !== undefined) {
          normalizedTags = []
          const seenLabels = new Set<string>()
          for (const tag of tags) {
            try {
              const label = normalizeTagLabel(tag.label)
              if (!seenLabels.has(label)) {
                seenLabels.add(label)
                normalizedTags.push({ label, category: tag.category })
              }
            } catch (err: any) {
              return jsonError(err.message ?? 'Invalid tag label', 400, 'INVALID_TAG')
            }
          }
        }

        try {
          const updated = await db.transaction(async (tx) => {
            // Lock the node row to serialize concurrent tag updates and prevent race conditions
            await tx
              .select({ id: nodes.id })
              .from(nodes)
              .where(and(eq(nodes.id, nodeId), eq(nodes.workspaceId, workspaceId)))
              .for('update')

            let updatedNodeRow = existingNode

            const updates: Record<string, unknown> = {}
            if (title !== undefined) {
              updates.title = title
            }
            if (body !== undefined) {
              updates.data = {
                type: 'note',
                body,
              }
            }

            if (Object.keys(updates).length > 0) {
              const [res] = await tx
                .update(nodes)
                .set(updates)
                .where(and(eq(nodes.id, nodeId), eq(nodes.workspaceId, workspaceId)))
                .returning()
              if (res) {
                updatedNodeRow = res
              }
            }

            if (normalizedTags !== undefined) {
              // Replace tag set
              await tx
                .delete(nodeTags)
                .where(and(eq(nodeTags.nodeId, nodeId), eq(nodeTags.workspaceId, workspaceId)))

              if (normalizedTags.length > 0) {
                await tx
                  .insert(nodeTags)
                  .values(
                    normalizedTags.map((t) => ({
                      workspaceId,
                      nodeId,
                      label: t.label,
                      category: t.category,
                    })),
                  )
                  .onConflictDoNothing()
              }
            }

            // Fetch current tags
            const currentTags = await tx
              .select({
                label: nodeTags.label,
                category: nodeTags.category,
              })
              .from(nodeTags)
              .where(and(eq(nodeTags.nodeId, nodeId), eq(nodeTags.workspaceId, workspaceId)))

            return {
              ...updatedNodeRow,
              tags: currentTags,
            }
          })

          return Response.json(updated, {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store',
            },
          })
        } catch (err) {
          console.error('[PATCH /api/nodes/:nodeId] update error:', err)
          return jsonError('Failed to update note node', 500)
        }
      },
    },
  },
})
