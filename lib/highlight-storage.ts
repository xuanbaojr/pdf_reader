import { TextHighlight, HighlightColor } from '@/types/pdf'

const STORAGE_KEY_PREFIX = 'pdf-highlights:'

function getStorageKey(fileId: string): string {
  return `${STORAGE_KEY_PREFIX}${fileId}`
}

export function saveHighlight(fileId: string, highlight: TextHighlight): void {
  const key = getStorageKey(fileId)
  const existing = getHighlights(fileId)
  existing.push(highlight)
  localStorage.setItem(key, JSON.stringify(existing))
}

export function getHighlights(fileId: string): TextHighlight[] {
  const key = getStorageKey(fileId)
  const data = localStorage.getItem(key)
  if (!data) return []
  try {
    const parsed = JSON.parse(data)
    return parsed.map((h: any) => ({
      ...h,
      createdAt: new Date(h.createdAt)
    }))
  } catch {
    return []
  }
}

export function deleteHighlight(fileId: string, highlightId: string): void {
  const key = getStorageKey(fileId)
  const existing = getHighlights(fileId)
  const filtered = existing.filter(h => h.id !== highlightId)
  localStorage.setItem(key, JSON.stringify(filtered))
}

export function updateHighlightColor(fileId: string, highlightId: string, color: HighlightColor): void {
  const key = getStorageKey(fileId)
  const existing = getHighlights(fileId)
  const index = existing.findIndex(h => h.id === highlightId)
  if (index < 0) return
  existing[index] = { ...existing[index], color }
  localStorage.setItem(key, JSON.stringify(existing))
}

export function clearFileHighlights(fileId: string): void {
  const key = getStorageKey(fileId)
  localStorage.removeItem(key)
}
