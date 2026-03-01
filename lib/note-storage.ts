import { PdfNote, NoteSubsection } from '@/types/pdf'

const STORAGE_KEY_PREFIX = 'pdf-notes:'

function getStorageKey(fileId: string): string {
  return `${STORAGE_KEY_PREFIX}${fileId}`
}

function normalizeNote(n: PdfNote & { createdAt: string; subsections?: (NoteSubsection & { savedAt: string })[]; content?: string }): PdfNote {
  const createdAt = new Date(n.createdAt)
  let subsections: NoteSubsection[] = (n.subsections || []).map((s) => ({
    id: s.id,
    content: s.content,
    savedAt: new Date(s.savedAt),
  }))
  if (subsections.length === 0 && n.content !== undefined) {
    subsections = [
      { id: `${n.id}-0`, content: n.content, savedAt: createdAt },
    ]
  }
  if (subsections.length === 0) {
    subsections = [{ id: `${n.id}-0`, content: '', savedAt: createdAt }]
  }
  return {
    id: n.id,
    fileId: n.fileId,
    pageNumber: n.pageNumber,
    subsections,
    position: n.position,
    createdAt,
  }
}

export function saveNote(fileId: string, note: PdfNote): void {
  const key = getStorageKey(fileId)
  const existing = getNotes(fileId)
  const index = existing.findIndex((n) => n.id === note.id)
  if (index >= 0) {
    existing[index] = note
  } else {
    existing.push(note)
  }
  localStorage.setItem(key, JSON.stringify(existing))
}

export function getNotes(fileId: string): PdfNote[] {
  const key = getStorageKey(fileId)
  const data = localStorage.getItem(key)
  if (!data) return []
  try {
    const parsed = JSON.parse(data)
    return parsed.map(normalizeNote)
  } catch {
    return []
  }
}

export function deleteNote(fileId: string, noteId: string): void {
  const key = getStorageKey(fileId)
  const existing = getNotes(fileId)
  const filtered = existing.filter((n) => n.id !== noteId)
  localStorage.setItem(key, JSON.stringify(filtered))
}
