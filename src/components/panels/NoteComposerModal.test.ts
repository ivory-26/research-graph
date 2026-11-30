import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NoteComposerModal } from './NoteComposerModal';

describe('NoteComposerModal presentation', () => {
  it('renders modal when isOpen is true with offline notice in fixture mode', () => {
    const html = renderToStaticMarkup(
      React.createElement(NoteComposerModal, {
        isOpen: true,
        onClose: () => {},
        onSubmit: async () => {},
        existingTags: [
          { label: 'feature-importance', category: 'topic' },
          { label: 'boruta', category: 'topic' },
        ],
        isDatabaseWorkspace: false,
      }),
    );

    expect(html).toContain('Add Auditor Note');
    expect(html).toContain('Note Title');
    expect(html).toContain('Body / Annotation');
    expect(html).toContain('Tags &amp; Categories');
    expect(html).toContain('Offline Fixture Mode');
    expect(html).toContain('Database workspace required to persist notes');
    expect(html).toContain('Create Note');
    expect(html).toContain('+feature-importance');
    expect(html).toContain('+boruta');
  });

  it('renders without offline notice in database workspace mode', () => {
    const html = renderToStaticMarkup(
      React.createElement(NoteComposerModal, {
        isOpen: true,
        onClose: () => {},
        onSubmit: async () => {},
        existingTags: [],
        isDatabaseWorkspace: true,
      }),
    );

    expect(html).toContain('Add Auditor Note');
    expect(html).not.toContain('Offline Fixture Mode');
  });

  it('renders nothing when isOpen is false', () => {
    const html = renderToStaticMarkup(
      React.createElement(NoteComposerModal, {
        isOpen: false,
        onClose: () => {},
        onSubmit: async () => {},
      }),
    );

    expect(html).toBe('');
  });
});
