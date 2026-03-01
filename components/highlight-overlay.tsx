'use client'

import { TextHighlight, HighlightColor } from '@/types/pdf'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'

interface HighlightOverlayProps {
  highlights: TextHighlight[]
  zoom: number
  onDelete: (highlightId: string) => void
}

const COLOR_STYLES: Record<HighlightColor, { bg: string; border: string }> = {
  red: {
    bg: 'rgba(239, 68, 68, 0.3)',
    border: 'rgba(239, 68, 68, 0.6)'
  },
  yellow: {
    bg: 'rgba(234, 179, 8, 0.3)',
    border: 'rgba(234, 179, 8, 0.6)'
  },
  green: {
    bg: 'rgba(34, 197, 94, 0.3)',
    border: 'rgba(34, 197, 94, 0.6)'
  }
}

export function HighlightOverlay({ highlights, zoom, onDelete }: HighlightOverlayProps) {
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

            {/* Delete button - positioned at the first rectangle; use mousedown so click isn't lost */}
            {isHovered && highlight.rects.length > 0 && (
              <button
                type="button"
                onMouseEnter={() => setHoveredHighlight(highlight.id)}
                onMouseLeave={() => setHoveredHighlight(null)}
                onMouseDown={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  onDelete(highlight.id)
                }}
                className="absolute w-5 h-5 bg-background border border-destructive rounded-full flex items-center justify-center shadow-sm hover:bg-destructive hover:text-destructive-foreground transition-colors z-[20] pointer-events-auto"
                style={{
                  top: `${highlight.rects[0].top}%`,
                  left: `calc(${highlight.rects[0].left}% + ${highlight.rects[0].width}% - 8px)`,
                  transform: 'translate(-50%, -50%)'
                }}
                aria-label="Delete highlight"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
