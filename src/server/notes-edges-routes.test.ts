import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { eq, and } from 'drizzle-orm'
import { Route as NodesRoute } from '../routes/api/nodes'
import { normalizeTagLabel } from '../shared/tags'
import { Route as NodeIdRoute } from '../routes/api/nodes/$nodeId'
import { Route as EdgeIdRoute } from '../routes/api/edges/$edgeId'
import { Route as GraphRoute } from '../routes/api/graph'
import { nodes, edges, nodeTags } from '../db/schema'
import {
  createTestDatabase,
  seedWorkspace,
  type SeededWorkspace,
  type TestDatabase,
} from './pipeline-delivery/test-support/pg'
import { UnauthenticatedError, WorkspaceAccessDeniedError } from './auth.server'

// Route mocking state
const routeState = vi.hoisted(() => ({
  db: undefined as TestDatabase['db'] | undefined,
  currentUserId: 'test-member' as string | null,
}))

vi.mock('../db/client', () => ({
  getDb: () => routeState.db,
}))

vi.mock('./auth/workspace.server', () => ({
  requireWorkspaceAccess: async (_request: Request, workspaceId: string) => {
    if (!routeState.currentUserId) {
      throw new UnauthenticatedError()
    }
    if (routeState.db) {
      const member = await routeState.db.query.workspaceMembers.findFirst({
        where: (m, { and, eq }) =>
          and(eq(m.workspaceId, workspaceId), eq(m.userId, routeState.currentUserId!)),
      })
      if (!member) {
        throw new WorkspaceAccessDeniedError()
      }
      return member
    }
    return {
      userId: routeState.currentUserId,
      workspaceId,
      role: 'owner',
    }
  },
}))

// Handlers extraction helpers
function getPostNodesHandler() {
  return (NodesRoute as unknown as {
    options: { server: { handlers: { POST: (ctx: { request: Request }) => Promise<Response> } } }
  }).options.server.handlers.POST
}

function getPatchNodeHandler() {
  return (NodeIdRoute as unknown as {
    options: {
      server: {
        handlers: {
          PATCH: (ctx: { request: Request; params: { nodeId: string } }) => Promise<Response>
        }
      }
    }
  }).options.server.handlers.PATCH
}

function getPatchEdgeHandler() {
  return (EdgeIdRoute as unknown as {
    options: {
      server: {
        handlers: {
          PATCH: (ctx: { request: Request; params: { edgeId: string } }) => Promise<Response>
        }
      }
    }
  }).options.server.handlers.PATCH
}

function getGetGraphHandler() {
  return (GraphRoute as unknown as {
    options: { server: { handlers: { GET: (ctx: { request: Request }) => Promise<Response> } } }
  }).options.server.handlers.GET
}

// ---------------------------------------------------------------------------
// UNIT TESTS (Run everywhere, no database required)
// ---------------------------------------------------------------------------
describe('Tag label normalization', () => {
  it("normalizes 'Topic: Machine Learning' -> 'machine-learning'", () => {
    expect(normalizeTagLabel('Topic: Machine Learning')).toBe('machine-learning')
  })

  it("normalizes category prefixes: 'importance: high', 'source_type: paper'", () => {
    expect(normalizeTagLabel('importance: high')).toBe('high')
    expect(normalizeTagLabel('source_type: paper')).toBe('paper')
    expect(normalizeTagLabel('tag: neural-net')).toBe('neural-net')
  })

  it('slugifies whitespace, underscores and special characters', () => {
    expect(normalizeTagLabel('  Deep_Learning   Methods!  ')).toBe('deep-learning-methods')
    expect(normalizeTagLabel('k-nearest-neighbors')).toBe('k-nearest-neighbors')
    expect(normalizeTagLabel('BERT & GPT-4 models')).toBe('bert-gpt-4-models')
  })

  it('throws on empty, whitespace-only or invalid-character-only strings', () => {
    expect(() => normalizeTagLabel('')).toThrow('Tag label cannot be empty')
    expect(() => normalizeTagLabel('   ')).toThrow('Tag label cannot be empty')
    expect(() => normalizeTagLabel('---')).toThrow('Tag label contains no valid characters')
    expect(() => normalizeTagLabel('!@#$%^&*()')).toThrow('Tag label contains no valid characters')
  })

  it('throws when slug length exceeds 64 characters', () => {
    const long = 'a'.repeat(65)
    expect(() => normalizeTagLabel(long)).toThrow('Tag label exceeds maximum length of 64 characters')
  })
})

describe('Route validation & security unit checks (no DB)', () => {
  const dummyWorkspaceId = '00000000-0000-4000-8000-000000000001'

  it('POST /api/nodes rejects requests violating same-origin policy', async () => {
    const req = new Request('http://localhost:3000/api/nodes', {
      method: 'POST',
      headers: {
        origin: 'http://malicious-site.com',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        workspaceId: dummyWorkspaceId,
        title: 'Test',
        body: 'Body',
      }),
    })

    const res = await getPostNodesHandler()({ request: req })
    expect(res.status).toBe(403)
  })

  it('POST /api/nodes returns 401 when unauthenticated', async () => {
    routeState.currentUserId = null
    try {
      const req = new Request('http://localhost:3000/api/nodes', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          workspaceId: dummyWorkspaceId,
          title: 'Test',
          body: 'Body',
        }),
      })

      const res = await getPostNodesHandler()({ request: req })
      expect(res.status).toBe(401)
      const data = await res.json()
      expect(data.code).toBe('UNAUTHENTICATED')
    } finally {
      routeState.currentUserId = 'test-member'
    }
  })

  it('POST /api/nodes rejects invalid JSON', async () => {
    const req = new Request('http://localhost:3000/api/nodes', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: 'invalid-json',
    })

    const res = await getPostNodesHandler()({ request: req })
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.code).toBe('INVALID_JSON')
  })

  it('POST /api/nodes rejects missing title or body', async () => {
    const req = new Request('http://localhost:3000/api/nodes', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        workspaceId: dummyWorkspaceId,
        title: '',
        body: 'Body',
      }),
    })

    const res = await getPostNodesHandler()({ request: req })
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.code).toBe('VALIDATION_ERROR')
  })

  it('POST /api/nodes rejects invalid tag category', async () => {
    const req = new Request('http://localhost:3000/api/nodes', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        workspaceId: dummyWorkspaceId,
        title: 'Note',
        body: 'Body',
        tags: [{ label: 'test', category: 'invalid_category' }],
      }),
    })

    const res = await getPostNodesHandler()({ request: req })
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.code).toBe('VALIDATION_ERROR')
  })

  it('PATCH /api/edges/:edgeId rejects invalid status', async () => {
    const req = new Request('http://localhost:3000/api/edges/00000000-0000-4000-8000-000000000002', {
      method: 'PATCH',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        workspaceId: dummyWorkspaceId,
        status: 'not_a_valid_status',
      }),
    })

    const res = await getPatchEdgeHandler()({
      request: req,
      params: { edgeId: '00000000-0000-4000-8000-000000000002' },
    })
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.code).toBe('VALIDATION_ERROR')
  })
})

// ---------------------------------------------------------------------------
// INTEGRATION TESTS (Disposable PostgreSQL container gated by TEST_DATABASE_URL)
// ---------------------------------------------------------------------------
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL
const describeIntegration = TEST_DATABASE_URL ? describe : describe.skip

describeIntegration('Notes, Tags and Edge Review API Integration', () => {
  let testDb: TestDatabase
  let seeded: SeededWorkspace
  let secondWorkspace: SeededWorkspace
  let seededEdgeId: string
  let secondEdgeId: string
  let createdNoteId: string

  beforeAll(async () => {
    testDb = await createTestDatabase(TEST_DATABASE_URL!)
    routeState.db = testDb.db
    seeded = await seedWorkspace(testDb.pool)
    secondWorkspace = await seedWorkspace(testDb.pool)

    // Seed a valid source, chunk, source node, and edge in seeded.workspaceId
    const sourceNodeId = randomUUID()
    const chunkId = randomUUID()
    seededEdgeId = randomUUID()

    await testDb.pool.query(
      `INSERT INTO sources (id, workspace_id, kind, title, sha256, bytes)
       VALUES ($1, $2, 'paper', 'Test Source', $3, 1000)`,
      [randomUUID(), seeded.workspaceId, 'a'.repeat(64)],
    )

    const [src] = (
      await testDb.pool.query(`SELECT id FROM sources WHERE workspace_id = $1 LIMIT 1`, [
        seeded.workspaceId,
      ])
    ).rows

    await testDb.pool.query(
      `INSERT INTO source_chunks (id, source_id, ordinal, page, char_start, char_end, text)
       VALUES ($1, $2, 0, 1, 0, 100, 'Verbatim text for chunk.')`,
      [chunkId, src.id],
    )

    await testDb.pool.query(
      `INSERT INTO nodes (id, workspace_id, type, title, data)
       VALUES ($1, $2, 'source', 'Source Node Title', '{"type":"source"}')`,
      [sourceNodeId, seeded.workspaceId],
    )

    await testDb.pool.query(
      `INSERT INTO edges (id, workspace_id, source_node_id, target_node_id, relation, status, evidence_chunk_id)
       VALUES ($1, $2, $3, $4, 'supports', 'suggested', $5)`,
      [seededEdgeId, seeded.workspaceId, sourceNodeId, seeded.claimNodeId, chunkId],
    )

    // Seed a valid source, chunk, source node, and edge in secondWorkspace
    const secondSourceNodeId = randomUUID()
    const secondChunkId = randomUUID()
    secondEdgeId = randomUUID()

    await testDb.pool.query(
      `INSERT INTO sources (id, workspace_id, kind, title, sha256, bytes)
       VALUES ($1, $2, 'paper', 'Second Test Source', $3, 1000)`,
      [randomUUID(), secondWorkspace.workspaceId, 'b'.repeat(64)],
    )

    const [secondSrc] = (
      await testDb.pool.query(`SELECT id FROM sources WHERE workspace_id = $1 LIMIT 1`, [
        secondWorkspace.workspaceId,
      ])
    ).rows

    await testDb.pool.query(
      `INSERT INTO source_chunks (id, source_id, ordinal, page, char_start, char_end, text)
       VALUES ($1, $2, 0, 1, 0, 100, 'Verbatim text for second chunk.')`,
      [secondChunkId, secondSrc.id],
    )

    await testDb.pool.query(
      `INSERT INTO nodes (id, workspace_id, type, title, data)
       VALUES ($1, $2, 'source', 'Second Source Node Title', '{"type":"source"}')`,
      [secondSourceNodeId, secondWorkspace.workspaceId],
    )

    await testDb.pool.query(
      `INSERT INTO edges (id, workspace_id, source_node_id, target_node_id, relation, status, evidence_chunk_id)
       VALUES ($1, $2, $3, $4, 'supports', 'suggested', $5)`,
      [secondEdgeId, secondWorkspace.workspaceId, secondSourceNodeId, secondWorkspace.claimNodeId, secondChunkId],
    )
  }, 60000)

  afterAll(async () => {
    await testDb?.close()
  })

  it('POST /api/nodes: creates a note with tags in one transaction', async () => {
    const req = new Request('http://localhost:3000/api/nodes', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        workspaceId: seeded.workspaceId,
        title: 'Investigation on Feature Importance',
        body: 'Discrepancy noted between permutation importance and Gini impurity.',
        tags: [
          { label: 'Topic: Feature Importance', category: 'topic' },
          { label: 'P0', category: 'importance' },
          { label: 'paper', category: 'source_type' },
        ],
        positionX: 120,
        positionY: 240,
      }),
    })

    const res = await getPostNodesHandler()({ request: req })
    expect(res.status).toBe(201)
    const note = await res.json()
    createdNoteId = note.id

    expect(note).toMatchObject({
      type: 'note',
      title: 'Investigation on Feature Importance',
      workspaceId: seeded.workspaceId,
      data: {
        type: 'note',
        body: 'Discrepancy noted between permutation importance and Gini impurity.',
      },
    })

    // Tags should be normalized and sorted
    expect(note.tags).toHaveLength(3)
    const labels = note.tags.map((t: any) => t.label)
    expect(labels).toContain('feature-importance')
    expect(labels).toContain('p0')
    expect(labels).toContain('paper')

    // Verify database row in nodes
    const [dbNode] = await testDb.db
      .select()
      .from(nodes)
      .where(eq(nodes.id, note.id))
    expect(dbNode).toBeDefined()
    expect(dbNode.type).toBe('note')

    // Verify database rows in node_tags
    const dbTags = await testDb.db
      .select()
      .from(nodeTags)
      .where(eq(nodeTags.nodeId, note.id))
    expect(dbTags).toHaveLength(3)
  })

  it('POST /api/nodes: cross-workspace query returns 404 to prevent ID probing', async () => {
    // Current user is member of seeded.workspaceId, not seeded.otherWorkspaceId
    const req = new Request('http://localhost:3000/api/nodes', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        workspaceId: seeded.otherWorkspaceId,
        title: 'Cross Workspace',
        body: 'Should fail with 404',
      }),
    })

    const res = await getPostNodesHandler()({ request: req })
    expect(res.status).toBe(404)
    const data = await res.json()
    expect(data.code).toBe('WORKSPACE_NOT_FOUND')
  })

  it('PATCH /api/nodes/:nodeId: updates note body, title, and replaces tag set atomically', async () => {
    // 1. Create a note first
    const createReq = new Request('http://localhost:3000/api/nodes', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        workspaceId: seeded.workspaceId,
        title: 'Initial Note Title',
        body: 'Initial note body.',
        tags: [{ label: 'initial-topic', category: 'topic' }],
      }),
    })
    const createRes = await getPostNodesHandler()({ request: createReq })
    const created = await createRes.json()

    // 2. Patch the note with updated title, body, and new tag set
    const patchReq = new Request(`http://localhost:3000/api/nodes/${created.id}`, {
      method: 'PATCH',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        workspaceId: seeded.workspaceId,
        title: 'Updated Note Title',
        body: 'Updated body text with revised analysis.',
        tags: [
          { label: 'revised-topic', category: 'topic' },
          { label: 'critical', category: 'importance' },
        ],
      }),
    })

    const patchRes = await getPatchNodeHandler()({
      request: patchReq,
      params: { nodeId: created.id },
    })
    expect(patchRes.status).toBe(200)
    const updated = await patchRes.json()

    expect(updated.title).toBe('Updated Note Title')
    expect(updated.data.body).toBe('Updated body text with revised analysis.')
    expect(updated.tags).toHaveLength(2)
    const updatedLabels = updated.tags.map((t: any) => t.label)
    expect(updatedLabels).toContain('revised-topic')
    expect(updatedLabels).toContain('critical')
    expect(updatedLabels).not.toContain('initial-topic')

    // 3. Verify in database that initial-topic was removed
    const tagsInDb = await testDb.db
      .select()
      .from(nodeTags)
      .where(eq(nodeTags.nodeId, created.id))
    expect(tagsInDb).toHaveLength(2)
  })

  it('PATCH /api/nodes/:nodeId: refuses to edit non-note nodes (status 400 ONLY_NOTES_EDITABLE)', async () => {
    // seeded.claimNodeId is a claim node
    const req = new Request(`http://localhost:3000/api/nodes/${seeded.claimNodeId}`, {
      method: 'PATCH',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        workspaceId: seeded.workspaceId,
        title: 'Cannot Edit Claim Title',
        body: 'Should fail',
      }),
    })

    const res = await getPatchNodeHandler()({
      request: req,
      params: { nodeId: seeded.claimNodeId },
    })
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.code).toBe('ONLY_NOTES_EDITABLE')
  })

  it('PATCH /api/nodes/:nodeId: returns 404 for cross-workspace node edit', async () => {
    // Attempting to edit secondWorkspace's claim node using seeded.workspaceId
    const req = new Request(`http://localhost:3000/api/nodes/${secondWorkspace.claimNodeId}`, {
      method: 'PATCH',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        workspaceId: seeded.workspaceId,
        title: 'Tamper attempt',
      }),
    })

    const res = await getPatchNodeHandler()({
      request: req,
      params: { nodeId: secondWorkspace.claimNodeId },
    })
    expect(res.status).toBe(404)
    const data = await res.json()
    expect(data.code).toBe('NODE_NOT_FOUND')
  })

  it('PATCH /api/edges/:edgeId: updates edge review status and sets reviewedBy and reviewedAt', async () => {
    const req = new Request(`http://localhost:3000/api/edges/${seededEdgeId}`, {
      method: 'PATCH',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        workspaceId: seeded.workspaceId,
        status: 'accepted',
      }),
    })

    const res = await getPatchEdgeHandler()({
      request: req,
      params: { edgeId: seededEdgeId },
    })
    expect(res.status).toBe(200)
    const edgeData = await res.json()

    expect(edgeData.status).toBe('accepted')
    expect(edgeData.reviewedBy).toBe('test-member')
    expect(edgeData.reviewedAt).not.toBeNull()

    // Verify in database
    const [dbEdge] = await testDb.db
      .select()
      .from(edges)
      .where(eq(edges.id, seededEdgeId))
    expect(dbEdge.status).toBe('accepted')
    expect(dbEdge.reviewedBy).toBe('test-member')
    expect(dbEdge.reviewedAt).toBeInstanceOf(Date)
  })

  it('PATCH /api/edges/:edgeId: returns 404 for missing edge', async () => {
    const missingEdgeId = '00000000-0000-4000-8000-000000000999'
    const req = new Request(`http://localhost:3000/api/edges/${missingEdgeId}`, {
      method: 'PATCH',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        workspaceId: seeded.workspaceId,
        status: 'rejected',
      }),
    })

    const res = await getPatchEdgeHandler()({
      request: req,
      params: { edgeId: missingEdgeId },
    })
    expect(res.status).toBe(404)
    const data = await res.json()
    expect(data.code).toBe('EDGE_NOT_FOUND')
  })

  it('PATCH /api/edges/:edgeId: cross-workspace edge returns 404 to avoid leaking existence', async () => {
    // Attempt to update secondWorkspace's real edge using seeded.workspaceId
    const req = new Request(`http://localhost:3000/api/edges/${secondEdgeId}`, {
      method: 'PATCH',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        workspaceId: seeded.workspaceId,
        status: 'accepted',
      }),
    })

    const res = await getPatchEdgeHandler()({
      request: req,
      params: { edgeId: secondEdgeId },
    })
    expect(res.status).toBe(404)
    const data = await res.json()
    expect(data.code).toBe('EDGE_NOT_FOUND')
  })

  it('PATCH /api/edges/:edgeId: resetting status to suggested clears reviewedBy and reviewedAt', async () => {
    const req = new Request(`http://localhost:3000/api/edges/${seededEdgeId}`, {
      method: 'PATCH',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        workspaceId: seeded.workspaceId,
        status: 'suggested',
      }),
    })

    const res = await getPatchEdgeHandler()({
      request: req,
      params: { edgeId: seededEdgeId },
    })
    expect(res.status).toBe(200)
    const edgeData = await res.json()

    expect(edgeData.status).toBe('suggested')
    expect(edgeData.reviewedBy).toBeNull()
    expect(edgeData.reviewedAt).toBeNull()

    // Verify in database
    const [dbEdge] = await testDb.db
      .select()
      .from(edges)
      .where(eq(edges.id, seededEdgeId))
    expect(dbEdge.status).toBe('suggested')
    expect(dbEdge.reviewedBy).toBeNull()
    expect(dbEdge.reviewedAt).toBeNull()
  })

  it('GET /api/graph: returns note node with tags array, untagged nodes with empty array', async () => {
    const req = new Request(`http://localhost:3000/api/graph?workspaceId=${seeded.workspaceId}`, {
      method: 'GET',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
      },
    })

    const res = await getGetGraphHandler()({ request: req })
    expect(res.status).toBe(200)
    const graph = await res.json()

    expect(Array.isArray(graph.nodes)).toBe(true)
    expect(Array.isArray(graph.edges)).toBe(true)

    // Every node should have a tags array
    for (const n of graph.nodes) {
      expect(Array.isArray(n.tags)).toBe(true)
    }

    // Verify the created note node appears in graph with its exact tags
    const createdNoteInGraph = graph.nodes.find((n: any) => n.id === createdNoteId)
    expect(createdNoteInGraph).toBeDefined()
    expect(createdNoteInGraph.type).toBe('note')
    expect(createdNoteInGraph.title).toBe('Investigation on Feature Importance')
    expect(createdNoteInGraph.tags).toBeDefined()
    expect(createdNoteInGraph.tags).toHaveLength(3)
    expect(createdNoteInGraph.tags).toEqual(
      expect.arrayContaining([
        { label: 'feature-importance', category: 'topic' },
        { label: 'p0', category: 'importance' },
        { label: 'paper', category: 'source_type' },
      ]),
    )

    // Edge should include reviewed status
    const targetEdge = graph.edges.find((e: any) => e.id === seededEdgeId)
    expect(targetEdge).toBeDefined()
    expect(targetEdge.status).toBe('suggested')
    expect(targetEdge.reviewedBy).toBeUndefined()
    expect(targetEdge.reviewedAt).toBeUndefined()
  })
})
