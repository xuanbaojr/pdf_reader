const STORAGE_KEY_PREFIX = 'pdf-reading-time:'

function getStorageKey(fileId: string): string {
  return `${STORAGE_KEY_PREFIX}${fileId}`
}

export interface ReadingTimeState {
  elapsedMs: number
}

export function getReadingTime(fileId: string): ReadingTimeState {
  const key = getStorageKey(fileId)
  try {
    const data = localStorage.getItem(key)
    if (!data) return { elapsedMs: 0 }
    const parsed = JSON.parse(data) as { elapsedMs?: number }
    const elapsedMs = typeof parsed?.elapsedMs === 'number' && parsed.elapsedMs >= 0 ? parsed.elapsedMs : 0
    return { elapsedMs }
  } catch {
    return { elapsedMs: 0 }
  }
}

export function saveReadingTime(fileId: string, state: ReadingTimeState): void {
  const key = getStorageKey(fileId)
  localStorage.setItem(key, JSON.stringify({ elapsedMs: state.elapsedMs }))
}
