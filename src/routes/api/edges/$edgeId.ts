import { createFileRoute } from '@tanstack/react-router'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'

import { getDb } from '../../../db/client'
import { edges } from '../../../db/schema'
import {
  AuthConfigurationError,
  AuthUnavailableError,
  UnauthenticatedError,
  WorkspaceAccessDeniedError,
} from '../../../server/auth.server'
import { requireWorkspaceAccess } from '../../../server/auth/workspace.server'
import { assertSameOrigin } from '../../../server/pipeline-delivery/authorization'
import type { EdgeStatus } from '../../../shared/types'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const VALID_EDGE_STATUSES = ['accepted', 'rejected', 'suggested'] as const

const UpdateEdgeSchema = z.object({
  workspaceId: z.string().regex(UUID_REGEX, 'workspaceId must be a valid UUID'),
  status: z.enum(VALID_EDGE_STATUSES),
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

export const Route = createFileRoute('/api/edges/$edgeId')({
  server: {
    handlers: {
      PATCH: async ({ request, params }) => {
        try {
          assertSameOrigin(request, { requireOrigin: true })
        } catch {
          return jsonError('Cross-origin requests are not allowed', 403, 'ORIGIN_MISMATCH')
        }

        const edgeId = params.edgeId?.trim()
        if (!edgeId || !UUID_REGEX.test(edgeId)) {
          return jsonError('Invalid edgeId parameter', 400, 'INVALID_EDGE_ID')
        }

        let bodyJson: unknown
        try {
          bodyJson = await request.json()
        } catch {
          return jsonError('Invalid JSON body', 400, 'INVALID_JSON')
        }

        const parsed = UpdateEdgeSchema.safeParse(bodyJson)
        if (!parsed.success) {
          return jsonError(parsed.error.issues[0]?.message ?? 'Validation failed', 400, 'VALIDATION_ERROR')
        }

        const { workspaceId, status } = parsed.data

        let membership
        try {
          membership = await requireWorkspaceAccess(request, workspaceId)
        } catch (err) {
          const authResp = authErrorResponse(err)
          if (authResp) return authResp
          return jsonError('Failed to verify workspace access', 500)
        }

        const db = getDb()

        // Check if edge exists in this workspace
        // Return 404 if not found (or in another workspace) to avoid leaking existence
        const [existingEdge] = await db
          .select({
            id: edges.id,
            workspaceId: edges.workspaceId,
            status: edges.status,
          })
          .from(edges)
          .where(and(eq(edges.id, edgeId), eq(edges.workspaceId, workspaceId)))
          .limit(1)

        if (!existingEdge) {
          return jsonError('Edge not found', 404, 'EDGE_NOT_FOUND')
        }

        try {
          const isDecided = status === 'accepted' || status === 'rejected'
          const reviewedBy = isDecided ? membership.userId : null
          const reviewedAt = isDecided ? new Date() : null

          const [updated] = await db
            .update(edges)
            .set({
              status,
              reviewedBy,
              reviewedAt,
            })
            .where(and(eq(edges.id, edgeId), eq(edges.workspaceId, workspaceId)))
            .returning()

          if (!updated) {
            return jsonError('Edge not found', 404, 'EDGE_NOT_FOUND')
          }

          return Response.json(updated, {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store',
            },
          })
        } catch (err) {
          console.error('[PATCH /api/edges/:edgeId] update error:', err)
          return jsonError('Failed to update edge status', 500)
        }
      },
    },
  },
})
