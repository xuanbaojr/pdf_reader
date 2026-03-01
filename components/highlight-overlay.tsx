'use client'

import { TextHighlight, HighlightColor } from '@/types/pdf'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'

interface HighlightOverlayProps {
  highlights: TextHighlight[]
  zoom: number
  onDelete: (highlightId: string) => void
  onChangeColor: (highlightId: string, color: HighlightColor) => void
}

const HIGHLIGHT_COLORS: { color: HighlightColor; bg: string }[] = [
  { color: 'red', bg: 'bg-red-500' },
  { color: 'yellow', bg: 'bg-yellow-500' },
  { color: 'green', bg: 'bg-green-500' },
]

const COLOR_STYLES: Record<HighlightColor, { bg: string; border: string }> = {
  red: {
    bg: 'rgba(239, 68, 68, 0.07)',
    border: 'rgba(239, 68, 68, 0.35)'
  },
  yellow: {
    bg: 'rgba(234, 179, 8, 0.07)',
    border: 'rgba(234, 179, 8, 0.35)'
  },
  green: {
    bg: 'rgba(34, 197, 94, 0.07)',
    border: 'rgba(34, 197, 94, 0.35)'
  },
  blue: {
    bg: 'rgba(59, 130, 246, 0.07)',
    border: 'rgba(59, 130, 246, 0.35)'
  },
  pink: {
    bg: 'rgba(236, 72, 153, 0.07)',
    border: 'rgba(236, 72, 153, 0.35)'
  }
}

export function HighlightOverlay({ highlights, zoom, onDelete, onChangeColor }: HighlightOverlayProps) {
  const [hoveredHighlight, setHoveredHighlight] = useState<string | null>(null)

  if (highlights.length === 0) return null

  return (
    <div className="absolute inset-0 pointer-events-none z-[4]">
      {highlights.map((highlight) => {
        const colorStyle = COLOR_STYLES[highlight.color]
        const isHovered = hoveredHighlight === highlight.id

        return (
          <div
            key={highlight.id}
            className="absolute inset-0 pointer-events-none"
          >
            {/* Render all rectangles for this highlight - only these capture pointer for hover/delete */}
            {highlight.rects.map((rect, index) => (
              <div
                key={`${highlight.id}-${index}`}
                className="absolute group/rect pointer-events-auto"
                style={{
                  top: `${rect.top}%`,
                  left: `${rect.left}%`,
                  width: `${rect.width}%`,
                  height: `${rect.height}%`
                }}
                onMouseEnter={() => setHoveredHighlight(highlight.id)}
                onMouseLeave={() => setHoveredHighlight(null)}
              >
                <div
                  className="absolute inset-0 transition-opacity"
                  style={{
                    backgroundColor: colorStyle.bg,
                    border: isHovered ? `1px solid ${colorStyle.border}` : 'none'
                  }}
                />
              </div>
            ))}

            {/* Color buttons + Delete when hovering highlight */}
            {isHovered && highlight.rects.length > 0 && (
              <div
                className="absolute flex items-center gap-1 p-1 bg-background border rounded-lg shadow-lg z-[20] pointer-events-auto"
                style={{
                  top: `${highlight.rects[0].top}%`,
                  left: `calc(${highlight.rects[0].left}% + ${highlight.rects[0].width}%)`,
                  transform: 'translate(4px, -50%)'
                }}
                onMouseEnter={() => setHoveredHighlight(highlight.id)}
                onMouseLeave={() => setHoveredHighlight(null)}
              >
                {HIGHLIGHT_COLORS.map(({ color, bg }) => (
                  <button
                    key={color}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      onChangeColor(highlight.id, color)
                    }}
                    className={`w-5 h-5 rounded border-2 transition-colors ${bg} ${
                      highlight.color === color ? 'border-foreground ring-1 ring-foreground/30' : 'border-transparent hover:border-foreground/50'
                    }`}
                    title={`Change to ${color}`}
                    aria-label={`Change to ${color}`}
                  />
                ))}
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    onDelete(highlight.id)
                  }}
                  className="w-5 h-5 flex items-center justify-center rounded border border-destructive/50 text-destructive hover:bg-destructive hover:text-destructive-foreground transition-colors ml-0.5"
                  aria-label="Delete highlight"
                  title="Remove highlight"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
