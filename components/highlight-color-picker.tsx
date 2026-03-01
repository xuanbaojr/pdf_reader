'use client'

import { HighlightColor } from '@/types/pdf'

interface HighlightColorPickerProps {
  position: { x: number; y: number }
  onColorSelect: (color: HighlightColor) => void
  onClose: () => void
}

const COLORS: { color: HighlightColor; bgClass: string; borderClass: string }[] = [
  { color: 'red', bgClass: 'bg-red-500', borderClass: 'hover:border-red-400' },
  { color: 'yellow', bgClass: 'bg-yellow-500', borderClass: 'hover:border-yellow-400' },
  { color: 'green', bgClass: 'bg-green-500', borderClass: 'hover:border-green-400' },
  { color: 'blue', bgClass: 'bg-blue-500', borderClass: 'hover:border-blue-400' },
  { color: 'pink', bgClass: 'bg-pink-500', borderClass: 'hover:border-pink-400' }
]

export function HighlightColorPicker({ position, onColorSelect, onClose }: HighlightColorPickerProps) {
  const handleColorClick = (color: HighlightColor) => {
    onColorSelect(color)
    onClose()
  }

  return (
    <div
      data-highlight-color-picker
      className="fixed z-50 flex gap-2 p-2 bg-background border rounded-lg shadow-lg"
      style={{ left: `${position.x}px`, top: `${position.y}px` }}
    >
      {COLORS.map(({ color, bgClass, borderClass }) => (
        <button
          key={color}
          type="button"
          onMouseDown={(e) => {
            e.preventDefault()
            e.stopPropagation()
            handleColorClick(color)
          }}
          className={`w-8 h-8 rounded ${bgClass} border-2 border-transparent ${borderClass} transition-colors`}
          title={`Highlight ${color}`}
          aria-label={`Highlight ${color}`}
        />
      ))}
    </div>
  )
}
