import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DEMO_EDGES,
  DEMO_NODES,
  type WorkspaceEdge,
  type WorkspaceNode,
} from '../../data/demoWorkspace';
import { EvidencePanel } from './EvidencePanel';
import type { EdgeWithRunProjection } from './evidence-view';

function render(edge: WorkspaceEdge, nodes: WorkspaceNode[] = DEMO_NODES): string {
  return renderToStaticMarkup(
    React.createElement(EvidencePanel, {
      edge,
      allNodes: nodes,
      allEdges: [edge],
    }),
  );
}

/** Visible text of the rendered panel, with HTML entities decoded. */
function visibleText(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ');
}

function edgeById(id: string): WorkspaceEdge {
  const edge = DEMO_EDGES.find((candidate) => candidate.id === id);
  if (!edge) throw new Error(`fixture edge ${id} is missing`);
  return edge;
}

function minimalEdge(overrides: Partial<WorkspaceEdge>): WorkspaceEdge {
  return {
    id: 'e-test',
    source: 'node-a',
    target: 'node-b',
    relation: 'supports',
    status: 'accepted',
    ...overrides,
  };
}

describe('EvidencePanel presentation (#19)', () => {
  it('renders the verbatim quote, its source edge and page for a text-grounded edge', () => {
    const edge = {
      ...edgeById('e-src1-claim'),
      sourceTitle: 'Graph endpoint title',
    };
    const html = render(edge);
    const quote = edge.quote as string;

    expect(html).toContain('CITATION &amp; EVIDENCE INSPECTOR');
    // Derived from the fixture so a re-recorded workspace (#17) cannot make
    // this test assert a stale page or character span.
    expect(html).toContain(`EVIDENCE CHUNK · PAGE ${edge.page}`);
    expect(html).toContain(`CHUNK CHARS ${edge.charStart}–${edge.charEnd}`);
    expect(visibleText(html)).toContain(quote.slice(0, 60));
    expect(edge.evidenceSourceTitle).toBeTruthy();
    expect(visibleText(html)).toContain(edge.evidenceSourceTitle);
    expect(html).not.toContain('Run-Evidenced Relation');
    expect(html).not.toContain('Evidence unavailable');
  });

  it('renders a distinct run-evidence state that names the run', () => {
    const edge = edgeById('e-method1-run1');
    const runNode = DEMO_NODES.find(
      (node) => node.type === 'run' && node.data?.runId === edge.evidenceRunId,
    );
    expect(runNode).toBeDefined();

    const html = render(edge);
    expect(html).toContain('Run-Evidenced Relation');
    expect(html).toContain(runNode?.data.title as string);
    if (runNode?.data.sublabel) {
      expect(html).toContain(runNode.data.sublabel);
    }
    expect(html).toContain('This relation rests on run');
    expect(html).toContain(edge.evidenceRunId as string);
    expect(html).toContain('Inspect run node');
    expect(html).not.toContain('EVIDENCE CHUNK');
    expect(html).not.toContain('Structural relation without direct text quotation');
  });

  it('names a run from the API projection when the run node is not loaded', () => {
    const edge = minimalEdge({ evidenceRunId: 'run-9' }) as EdgeWithRunProjection;
    edge.evidenceRun = { id: 'run-9', attempt: 2, status: 'succeeded' };

    const html = render(edge, []);
    expect(html).toContain('Run attempt 2');
    expect(html).toContain('attempt 2');
    expect(html).toContain('succeeded');
    expect(html).toContain('its node is not in the loaded graph');
  });

  it('never prints a quote without a page as verified evidence', () => {
    const edge = minimalEdge({
      evidenceChunkId: 'chunk-1',
      quote: 'A cited passage without a locator.',
      page: undefined,
    });

    const html = render(edge);
    expect(html).toContain('Evidence unavailable');
    expect(html).toContain('no page number');
    expect(html).toContain('An accepted edge must open to a quote with a page, or to a named run.');
    expect(html).not.toContain('EVIDENCE CHUNK');
    expect(html).not.toContain('PAGE undefined');
    expect(html).not.toContain('A cited passage without a locator.');
  });

  it('shows the cited run id when the run cannot be named', () => {
    const html = render(minimalEdge({ evidenceRunId: 'run-missing' }));
    expect(html).toContain('Evidence unavailable');
    expect(html).toContain('run-missing');
    expect(html).not.toContain('Run-Evidenced Relation');
  });

  it('marks an accepted edge with no locator as a data defect', () => {
    const html = render(minimalEdge({}));
    expect(html).toContain('Evidence unavailable');
    expect(html).toContain('No quote, page or run is recorded for this edge.');
    expect(html).toContain('An accepted edge must open to a quote with a page, or to a named run.');
  });

  it('renders reviewed_by and reviewed_at banner on edge inspector', () => {
    const edge: WorkspaceEdge = {
      ...edgeById('e-src1-claim'),
      reviewedBy: 'auditor-user-42',
      reviewedAt: '2026-11-29T12:00:00Z',
    };
    const html = render(edge);
    expect(html).toContain('Reviewed by');
    expect(html).toContain('auditor-user-42');
  });

  it('renders note node with Auditor Note Editor and grouped tags', () => {
    const noteNode: WorkspaceNode = {
      id: 'node-note-1',
      type: 'note',
      title: 'Auditor Replication Note',
      data: {
        type: 'note',
        title: 'Auditor Replication Note',
        body: 'Discrepancy observed between Gini and Permutation importance.',
      },
      position: { x: 100, y: 100 },
      tags: [
        { label: 'replication-audit', category: 'topic' },
        { label: 'p0', category: 'importance' },
        { label: 'paper', category: 'source_type' },
      ],
    };

    const html = renderToStaticMarkup(
      React.createElement(EvidencePanel, {
        node: noteNode,
        allNodes: [noteNode],
        allEdges: [],
        isDatabaseWorkspace: true,
      }),
    );

    expect(html).toContain('Auditor Note Editor');
    expect(html).toContain('Auditor Replication Note');
    expect(html).toContain('TAGS &amp; CATEGORIES');
    expect(html).toContain('#replication-audit');
    expect(html).toContain('P0');
    expect(html).toContain('paper');
    expect(html).toContain('Save Note');
  });

  it('renders offline indicator in fixture mode when isDatabaseWorkspace is false', () => {
    const noteNode: WorkspaceNode = {
      id: 'node-note-fixture',
      type: 'note',
      title: 'Fixture Note',
      data: {
        type: 'note',
        title: 'Fixture Note',
        body: 'In-memory note content.',
      },
      position: { x: 0, y: 0 },
      tags: [],
    };

    const html = renderToStaticMarkup(
      React.createElement(EvidencePanel, {
        node: noteNode,
        allNodes: [noteNode],
        allEdges: [],
        isDatabaseWorkspace: false,
      }),
    );

    expect(html).toContain('Offline');
    expect(html).toContain('No tags in fixture.');
    expect(html).toContain('Tag creation disabled in fixture mode.');
  });
});
