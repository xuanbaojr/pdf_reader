const STORAGE_KEY = 'pdf-reader-font'

export const FONT_OPTIONS = [
  { value: 'default', label: 'Default', fontFamily: 'inherit' },
  { value: 'georgia', label: 'Georgia', fontFamily: 'Georgia, serif' },
  { value: 'times', label: 'Times New Roman', fontFamily: "'Times New Roman', Times, serif" },
  { value: 'arial', label: 'Arial', fontFamily: 'Arial, Helvetica, sans-serif' },
  { value: 'verdana', label: 'Verdana', fontFamily: 'Verdana, Geneva, sans-serif' },
  { value: 'helvetica', label: 'Helvetica', fontFamily: 'Helvetica, Arial, sans-serif' },
  { value: 'courier', label: 'Courier New', fontFamily: "'Courier New', Courier, monospace" },
  { value: 'palatino', label: 'Palatino', fontFamily: "'Palatino Linotype', Palatino, serif" },
  { value: 'trebuchet', label: 'Trebuchet MS', fontFamily: "'Trebuchet MS', sans-serif" },
  { value: 'garamond', label: 'Garamond', fontFamily: 'Garamond, serif' },
  { value: 'lucida', label: 'Lucida Sans', fontFamily: "'Lucida Sans Unicode', sans-serif" },
  { value: 'tahoma', label: 'Tahoma', fontFamily: 'Tahoma, Geneva, sans-serif' },
] as const

export type FontValue = (typeof FONT_OPTIONS)[number]['value']

export function getSelectedFont(): FontValue {
  if (typeof window === 'undefined') return 'default'
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    const valid = FONT_OPTIONS.some((f) => f.value === stored)
    return valid ? (stored as FontValue) : 'default'
  } catch {
    return 'default'
  }
}

export function saveSelectedFont(value: FontValue): void {
  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // ignore
  }
}

export function getFontFamily(value: FontValue): string {
  const opt = FONT_OPTIONS.find((f) => f.value === value)
  return opt?.fontFamily ?? 'inherit'
}
