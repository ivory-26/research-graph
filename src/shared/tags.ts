import type { TagCategory } from './types'

export const TAG_CATEGORIES = ['topic', 'source_type', 'importance'] as const

export function normalizeTagLabel(raw: string): string {
  let cleaned = raw.trim().toLowerCase()
  if (!cleaned) {
    throw new Error('Tag label cannot be empty')
  }
  // Strip category prefix if present, e.g. "Topic: Machine Learning" -> "machine-learning"
  cleaned = cleaned.replace(/^(topic|source_type|importance|tag):\s*/i, '')

  // Convert whitespace and underscores to dashes, collapse duplicates, keep alphanumeric and dashes
  const slug = cleaned
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')

  if (!slug) {
    throw new Error('Tag label contains no valid characters')
  }
  if (slug.length > 64) {
    throw new Error('Tag label exceeds maximum length of 64 characters')
  }
  return slug
}
