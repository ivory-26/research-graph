import { createFileRoute } from '@tanstack/react-router'
import { and, asc, eq } from 'drizzle-orm'
import { z } from 'zod'

import { getDb } from '../../db/client'
import { nodeTags, nodes } from '../../db/schema'
import {
  AuthConfigurationError,
  AuthUnavailableError,
  UnauthenticatedError,
  WorkspaceAccessDeniedError,
} from '../../server/auth.server'
import { requireWorkspaceAccess } from '../../server/auth/workspace.server'
import { assertSameOrigin } from '../../server/pipeline-delivery/authorization'
import { normalizeTagLabel, TAG_CATEGORIES } from '../../shared/tags'
import type { TagCategory } from '../../shared/types'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const CreateNoteSchema = z.object({
  workspaceId: z.string().regex(UUID_REGEX, 'workspaceId must be a valid UUID'),
  title: z.string().trim().min(1, 'title is required').max(256, 'title must be at most 256 characters'),
  body: z.string().trim().min(1, 'body is required').max(10000, 'body must be at most 10000 characters'),
  tags: z
    .array(
      z.object({
        label: z.string().min(1, 'tag label cannot be empty'),
        category: z.enum(TAG_CATEGORIES),
      }),
    )
    .optional(),
  positionX: z.number().finite().optional(),
  positionY: z.number().finite().optional(),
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

export const Route = createFileRoute('/api/nodes')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          assertSameOrigin(request, { requireOrigin: true })
        } catch {
          return jsonError('Cross-origin requests are not allowed', 403, 'ORIGIN_MISMATCH')
        }

        let bodyJson: unknown
        try {
          bodyJson = await request.json()
        } catch {
          return jsonError('Invalid JSON body', 400, 'INVALID_JSON')
        }

        const parsed = CreateNoteSchema.safeParse(bodyJson)
        if (!parsed.success) {
          return jsonError(parsed.error.issues[0]?.message ?? 'Validation failed', 400, 'VALIDATION_ERROR')
        }

        const { workspaceId, title, body, tags = [], positionX = 0, positionY = 0 } = parsed.data

        try {
          await requireWorkspaceAccess(request, workspaceId)
        } catch (err) {
          const authResp = authErrorResponse(err)
          if (authResp) return authResp
          return jsonError('Failed to verify workspace access', 500)
        }

        // Validate and normalize tags
        const normalizedTags: { label: string; category: TagCategory }[] = []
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

        const db = getDb()

        try {
          const result = await db.transaction(async (tx) => {
            const [createdNode] = await tx
              .insert(nodes)
              .values({
                workspaceId,
                type: 'note',
                title,
                data: { type: 'note', body },
                positionX,
                positionY,
              })
              .returning()

            if (!createdNode) {
              throw new Error('Failed to insert note node')
            }

            if (normalizedTags.length > 0) {
              await tx.insert(nodeTags).values(
                normalizedTags.map((t) => ({
                  workspaceId,
                  nodeId: createdNode.id,
                  label: t.label,
                  category: t.category,
                })),
              )
            }

            return {
              ...createdNode,
              tags: normalizedTags,
            }
          })

          return Response.json(result, {
            status: 201,
            headers: {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store',
            },
          })
        } catch (err) {
          console.error('[POST /api/nodes] error inserting note node:', err)
          return jsonError('Failed to create note node', 500)
        }
      },
    },
  },
})
