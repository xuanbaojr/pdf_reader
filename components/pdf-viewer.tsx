'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/TextLayer.css'
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, X, Loader2, Maximize2, Minimize2, Highlighter } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { UploadedFile, TextHighlight, HighlightColor, PdfNote } from '@/types/pdf'
import { HighlightColorPicker } from './highlight-color-picker'
import { HighlightOverlay } from './highlight-overlay'
import { NotesOverlay } from './notes-overlay'
import { ReadingClock } from './reading-clock'
import { saveHighlight, getHighlights, deleteHighlight, updateHighlightColor } from '@/lib/highlight-storage'
import { getNotes, saveNote, deleteNote } from '@/lib/note-storage'
import { getSelectedFont, saveSelectedFont, FONT_OPTIONS, getFontFamily, type FontValue } from '@/lib/font-storage'

// Set up PDF.js worker - must match pdfjs.version to avoid API/Worker version mismatch
if (typeof window !== 'undefined') {
  pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`
}

interface PdfViewerProps {
  file: UploadedFile | null
  onClose: () => void
}

const ZOOM_LEVELS = [0.5, 0.75, 1, 1.25, 1.5, 2]

export function PdfViewer({ file, onClose }: PdfViewerProps) {
  const [numPages, setNumPages] = useState<number>(0)
  const [currentPage, setCurrentPage] = useState<number>(1)
  const [zoom, setZoom] = useState<number>(1)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Highlight state - store selection data (not live Selection) since browser clears it on mousedown
  const [highlights, setHighlights] = useState<TextHighlight[]>([])
  const [colorPicker, setColorPicker] = useState<{
    visible: boolean
    x: number
    y: number
    selectionData: { text: string; rects: Array<{ top: number; left: number; width: number; height: number }> } | null
  }>({
    visible: false,
    x: 0,
    y: 0,
    selectionData: null
  })
  const containerRef = useRef<HTMLDivElement>(null)
  const fullscreenRef = useRef<HTMLDivElement>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [selectedFont, setSelectedFont] = useState<FontValue>(() => getSelectedFont())
  const [activeHighlightColor, setActiveHighlightColor] = useState<HighlightColor | null>(null)
  const drawPathRef = useRef<Array<{ top: number; left: number }>>([])
  const isDrawingRef = useRef(false)
  const [drawingPreview, setDrawingPreview] = useState<Array<{ top: number; left: number }> | null>(null)
  // Ref keeps selection data for color click - avoids stale closure when button is clicked
  const selectionDataRef = useRef<{ text: string; rects: Array<{ top: number; left: number; width: number; height: number }> } | null>(null)

  // Notes state
  const [notes, setNotes] = useState<PdfNote[]>([])
  const [openNoteIdAfterCreate, setOpenNoteIdAfterCreate] = useState<string | null>(null)

  useEffect(() => {
    setCurrentPage(1)
    setZoom(1)
    setIsLoading(true)
    setError(null)
    if (file) {
      const loadedHighlights = getHighlights(file.id)
      setHighlights(loadedHighlights)
      const loadedNotes = getNotes(file.id)
      setNotes(loadedNotes)
    } else {
      setHighlights([])
      setNotes([])
    }
  }, [file])

  const onDocumentLoadSuccess = useCallback(({ numPages }: { numPages: number }) => {
    setNumPages(numPages)
    setIsLoading(false)
    setError(null)
  }, [])

  const onDocumentLoadError = useCallback((err: Error) => {
    console.error('PDF load error:', err)
    setError('Failed to load PDF. Please try again.')
    setIsLoading(false)
  }, [])

  const changePage = useCallback((delta: number) => {
    setCurrentPage(prev => Math.max(1, Math.min(numPages, prev + delta)))
  }, [numPages])

  const changeZoom = useCallback((newZoom: number | string) => {
    setZoom(typeof newZoom === 'string' ? parseFloat(newZoom) : newZoom)
  }, [])

  const handleFontChange = useCallback((value: string) => {
    const font = value as FontValue
    setSelectedFont(font)
    saveSelectedFont(font)
  }, [])

  const toggleFullscreen = useCallback(() => {
    const el = fullscreenRef.current
    if (!el) return
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {})
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {})
    }
  }, [])

  useEffect(() => {
    const onFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement && document.fullscreenElement === fullscreenRef.current)
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange)
  }, [])

  // Hide color picker when clicking outside (exclude color picker buttons so their click can fire)
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!colorPicker.visible) return
      // Don't close if click is inside the color picker - allows color button click to fire
      if ((event.target as Element)?.closest('[data-highlight-color-picker]')) return
      selectionDataRef.current = null
      setColorPicker(prev => ({ ...prev, visible: false, selectionData: null }))
    }

    if (colorPicker.visible) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [colorPicker.visible])

  // Handle text selection (highlight only; note creation is on double-click) - disabled when in draw mode
  const handleMouseUp = useCallback(
    (e: React.MouseEvent) => {
      if (!file || activeHighlightColor) return

      const selection = window.getSelection()
      const hasSelection =
        selection && selection.rangeCount > 0 && !selection.isCollapsed && selection.toString().trim().length > 0

      if (!hasSelection) return

      // Highlight flow
      const range = selection!.getRangeAt(0)
      const text = selection!.toString().trim()
      const container = containerRef.current
      if (!container) return
      const textLayer = container.querySelector('.react-pdf__Page__textContent')
      if (!textLayer || !textLayer.contains(range.commonAncestorContainer)) return
      const rects = range.getClientRects()
      if (rects.length === 0) return
      const firstRect = rects[0]
      const layerRect = textLayer.getBoundingClientRect()
      const highlightRects: Array<{ top: number; left: number; width: number; height: number }> = []
      for (let i = 0; i < rects.length; i++) {
        const rect = rects[i]
        highlightRects.push({
          top: ((rect.top - layerRect.top) / layerRect.height) * 100,
          left: ((rect.left - layerRect.left) / layerRect.width) * 100,
          width: (rect.width / layerRect.width) * 100,
          height: (rect.height / layerRect.height) * 100,
        })
      }
      const data = { text, rects: highlightRects }
      selectionDataRef.current = data
      setColorPicker({
        visible: true,
        x: firstRect.left + firstRect.width / 2 - 60,
        y: firstRect.bottom + 8,
        selectionData: data,
      })
    },
    [file, activeHighlightColor]
  )

  // Create note on double-click (on the page or in the side margins)
  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      if (!file) return
      if ((e.target as Element)?.closest?.('[data-highlight-color-picker]')) return
      if ((e.target as Element)?.closest?.('[data-note-editor]')) return
      if ((e.target as Element)?.closest?.('[data-note-content]')) return

      const container = containerRef.current
      if (!container || !container.contains(e.target as Node)) return

      // Use container (includes side margins) so notes can be placed in the white space too
      const containerRect = container.getBoundingClientRect()
      const top = ((e.clientY - containerRect.top) / containerRect.height) * 100
      const left = ((e.clientX - containerRect.left) / containerRect.width) * 100

      const newNote: PdfNote = {
        id: `${file.id}-${currentPage}-${Date.now()}`,
        fileId: file.id,
        pageNumber: currentPage,
        subsections: [{ id: `${file.id}-${currentPage}-${Date.now()}-s0`, content: '', savedAt: new Date() }],
        position: { top, left },
        createdAt: new Date(),
      }
      saveNote(file.id, newNote)
      setNotes((prev) => [...prev, newNote])
      setOpenNoteIdAfterCreate(newNote.id)
    },
    [file, currentPage]
  )

  // Handle color selection - read from ref so we always have latest data (avoids stale closure on click)
  const handleColorSelect = useCallback((color: HighlightColor) => {
    if (!file) return

    const selectionData = selectionDataRef.current
    if (!selectionData?.text) {
      setColorPicker(prev => ({ ...prev, visible: false, selectionData: null }))
      return
    }

    const { text, rects: highlightRects } = selectionData

    // Add page dimensions to rects for storage
    const container = containerRef.current
    const textLayer = container?.querySelector('.react-pdf__Page__textContent')
    const layerRect = textLayer?.getBoundingClientRect()
    if (!layerRect) {
      selectionDataRef.current = null
      setColorPicker(prev => ({ ...prev, visible: false, selectionData: null }))
      return
    }

    const rectsWithDims = highlightRects.map(r => ({
      ...r,
      pageHeight: layerRect.height,
      pageWidth: layerRect.width
    }))

    // Create highlight
    const newHighlight: TextHighlight = {
      id: `${file.id}-${currentPage}-${Date.now()}`,
      fileId: file.id,
      pageNumber: currentPage,
      text,
      color,
      rects: rectsWithDims,
      createdAt: new Date()
    }

    // Save to localStorage and state
    saveHighlight(file.id, newHighlight)
    setHighlights(prev => [...prev, newHighlight])

    // Clear ref, selection and hide color picker
    selectionDataRef.current = null
    window.getSelection()?.removeAllRanges()
    setColorPicker(prev => ({ ...prev, visible: false, selectionData: null }))
  }, [file, currentPage])

  // Handle highlight deletion
  const handleDeleteHighlight = useCallback((highlightId: string) => {
    if (!file) return

    deleteHighlight(file.id, highlightId)
    setHighlights(prev => prev.filter(h => h.id !== highlightId))
  }, [file])

  const handleChangeHighlightColor = useCallback((highlightId: string, color: HighlightColor) => {
    if (!file) return
    updateHighlightColor(file.id, highlightId, color)
    setHighlights(prev => prev.map(h => (h.id === highlightId ? { ...h, color } : h)))
  }, [file])

  // Freehand highlight: mousedown → mousemove (path) → mouseup (save)
  const handleDrawMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (!file || !activeHighlightColor || e.button !== 0) return
      if ((e.target as Element)?.closest?.('[data-note-editor]') || (e.target as Element)?.closest?.('[data-note-content]')) return

      const pageEl = containerRef.current?.querySelector('.react-pdf__Page')
      if (!pageEl || !pageEl.contains(e.target as Node)) return

      e.preventDefault()
      window.getSelection()?.removeAllRanges()

      const layerEl = containerRef.current?.querySelector('.react-pdf__Page__textContent') as HTMLElement | null
      const rect = (layerEl || pageEl).getBoundingClientRect()
      const top = ((e.clientY - rect.top) / rect.height) * 100
      const left = ((e.clientX - rect.left) / rect.width) * 100
      drawPathRef.current = [{ top, left }]
      isDrawingRef.current = true
    },
    [file, activeHighlightColor]
  )

  useEffect(() => {
    if (!activeHighlightColor) return

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDrawingRef.current || !containerRef.current) return
      const pageEl = containerRef.current.querySelector('.react-pdf__Page')
      if (!pageEl) return
      const layerEl = containerRef.current.querySelector('.react-pdf__Page__textContent') as HTMLElement | null
      const rect = (layerEl || pageEl).getBoundingClientRect()
      const top = ((e.clientY - rect.top) / rect.height) * 100
      const left = ((e.clientX - rect.left) / rect.width) * 100
      const last = drawPathRef.current[drawPathRef.current.length - 1]
      if (last && Math.abs(last.top - top) < 0.15 && Math.abs(last.left - left) < 0.15) return // lighter throttle for smoother stroke
      drawPathRef.current.push({ top, left })
      setDrawingPreview([...drawPathRef.current])
    }

    const handleMouseUp = (e: MouseEvent) => {
      if (e.button !== 0 || !isDrawingRef.current || !file || !activeHighlightColor) return
      isDrawingRef.current = false
      setDrawingPreview(null)
      const path = drawPathRef.current
      drawPathRef.current = []
      if (path.length < 2) return

      const pageEl = containerRef.current?.querySelector('.react-pdf__Page')
      if (!pageEl) return
      const layerEl = containerRef.current?.querySelector('.react-pdf__Page__textContent') as HTMLElement | null
      const rect = (layerEl || pageEl).getBoundingClientRect()
      const brushW = 3.5
      const brushH = 1.2
      // Interpolate between points for smoother continuous stroke (no gaps)
      const step = 0.5
      const densePath: Array<{ top: number; left: number }> = []
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i]
        const b = path[i + 1]
        densePath.push(a)
        const dist = Math.hypot(b.left - a.left, b.top - a.top)
        const n = Math.max(1, Math.ceil(dist / step))
        for (let j = 1; j < n; j++) {
          const t = j / n
          densePath.push({
            top: a.top + (b.top - a.top) * t,
            left: a.left + (b.left - a.left) * t,
          })
        }
      }
      densePath.push(path[path.length - 1])
      const rects = densePath.map(({ top, left }) => ({
        top: Math.max(0, top - brushH / 2),
        left: Math.max(0, left - brushW / 2),
        width: brushW,
        height: brushH,
        pageHeight: rect.height,
        pageWidth: rect.width,
      }))
      const newHighlight: TextHighlight = {
        id: `${file.id}-${currentPage}-${Date.now()}`,
        fileId: file.id,
        pageNumber: currentPage,
        text: '',
        color: activeHighlightColor,
        rects,
        createdAt: new Date(),
      }
      saveHighlight(file.id, newHighlight)
      setHighlights(prev => [...prev, newHighlight])
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [activeHighlightColor, file, currentPage])

  // Clear browser selection when entering highlight mode so default blue highlight doesn't show
  useEffect(() => {
    if (activeHighlightColor) window.getSelection()?.removeAllRanges()
  }, [activeHighlightColor])

  // Get highlights for current page
  const currentPageHighlights = highlights.filter(h => h.pageNumber === currentPage)
  const currentPageNotes = notes.filter(n => n.pageNumber === currentPage)

  const handleSaveNote = useCallback(
    (note: PdfNote) => {
      if (!file) return
      saveNote(file.id, note)
      setNotes((prev) => prev.map((n) => (n.id === note.id ? note : n)))
    },
    [file]
  )

  const handleDeleteNote = useCallback(
    (noteId: string) => {
      if (!file) return
      deleteNote(file.id, noteId)
      setNotes((prev) => prev.filter((n) => n.id !== noteId))
    },
    [file]
  )

  if (!file) {
    return (
      <Card className="h-full flex items-center justify-center">
        <CardContent className="text-center py-12">
          <p className="text-muted-foreground">Select a PDF to view</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div
      ref={fullscreenRef}
      className={`h-full flex flex-col ${isFullscreen ? 'min-h-screen bg-background' : ''}`}
    >
    <Card className="h-full flex flex-col flex-1 min-h-0">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <CardTitle className="truncate">{file.name}</CardTitle>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </CardHeader>

      <Separator />

      <div className="flex items-center gap-2 px-6 py-3 bg-muted/50">
        <Button
          variant="outline"
          size="icon"
          onClick={() => changePage(-1)}
          disabled={currentPage <= 1 || isLoading}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        <span className="text-sm font-medium min-w-[80px] text-center">
          Page {currentPage} of {numPages || '?'}
        </span>

        <Button
          variant="outline"
          size="icon"
          onClick={() => changePage(1)}
          disabled={currentPage >= numPages || isLoading}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>

        <Separator orientation="vertical" className="h-6 mx-2" />

        <Button
          variant="outline"
          size="icon"
          onClick={() => changeZoom(Math.max(0.5, zoom - 0.25))}
          disabled={zoom <= 0.5}
        >
          <ZoomOut className="h-4 w-4" />
        </Button>

        <Select value={zoom.toString()} onValueChange={changeZoom}>
          <SelectTrigger className="w-[90px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ZOOM_LEVELS.map(level => (
              <SelectItem key={level} value={level.toString()}>
                {Math.round(level * 100)}%
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          variant="outline"
          size="icon"
          onClick={() => changeZoom(Math.min(2, zoom + 0.25))}
          disabled={zoom >= 2}
        >
          <ZoomIn className="h-4 w-4" />
        </Button>

        <Button
          variant="outline"
          size="icon"
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Exit full screen' : 'Full screen'}
          aria-label={isFullscreen ? 'Exit full screen' : 'Full screen'}
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </Button>

        <Separator orientation="vertical" className="h-6 mx-2" />

        {/* Highlight mode: 3 highlight pens (Red, Yellow, Green) */}
        {(['red', 'yellow', 'green'] as const).map((color) => (
          <Button
            key={color}
            variant={activeHighlightColor === color ? 'default' : 'outline'}
            size="icon"
            onClick={() => setActiveHighlightColor((c) => (c === color ? null : color))}
            title={activeHighlightColor === color ? `Exit highlight (${color})` : `Highlight ${color}`}
            aria-pressed={activeHighlightColor === color}
            className={
              activeHighlightColor === color
                ? color === 'red'
                  ? 'bg-red-500 hover:bg-red-600 text-red-950 border-red-600'
                  : color === 'yellow'
                    ? 'bg-yellow-500 hover:bg-yellow-600 text-yellow-950 border-yellow-600'
                    : 'bg-green-500 hover:bg-green-600 text-green-950 border-green-600'
                : ''
            }
          >
            <Highlighter
              className={`h-4 w-4 ${
                activeHighlightColor !== color
                  ? color === 'red'
                    ? 'text-red-500'
                    : color === 'yellow'
                      ? 'text-yellow-500'
                      : 'text-green-500'
                  : ''
              }`}
            />
          </Button>
        ))}
        {activeHighlightColor && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setActiveHighlightColor(null)}
            title="Return to normal mode"
            aria-label="Return to normal mode"
            className="ml-1"
          >
            Normal
          </Button>
        )}

        <Separator orientation="vertical" className="h-6 mx-2" />

        <Select value={selectedFont} onValueChange={handleFontChange}>
          <SelectTrigger className="w-[140px]" title="Font">
            <SelectValue placeholder="Font" />
          </SelectTrigger>
          <SelectContent>
            {FONT_OPTIONS.map((f) => (
              <SelectItem key={f.value} value={f.value}>
                <span style={{ fontFamily: f.fontFamily }}>{f.label}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Separator />

      <CardContent
        className={`flex-1 overflow-auto p-6 relative ${activeHighlightColor ? 'select-none' : ''}`}
        style={
          activeHighlightColor
            ? {
                cursor: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Crect x='9' y='4' width='6' height='16' rx='1' fill='%23facc15' opacity='0.95'/%3E%3C/svg%3E") 12 20, crosshair`,
              }
            : undefined
        }
        onMouseUp={handleMouseUp}
        onMouseDown={handleDrawMouseDown}
        onDoubleClick={handleDoubleClick}
      >
        {error && (
          <div className="h-full flex items-center justify-center">
            <div className="text-center">
              <p className="text-destructive mb-4">{error}</p>
              <Button onClick={() => window.location.reload()}>
                Try Again
              </Button>
            </div>
          </div>
        )}

        {!error && (
          <>
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-background/80 z-10">
                <div className="text-center">
                  <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
                  <p className="text-muted-foreground">Loading PDF...</p>
                </div>
              </div>
            )}
            <div
              className={`flex justify-center relative ${activeHighlightColor ? 'cursor-highlighter-pen' : ''}`}
              ref={containerRef}
              style={{
                fontFamily: getFontFamily(selectedFont),
                ...(activeHighlightColor
                  ? {
                      cursor: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Crect x='9' y='4' width='6' height='16' rx='1' fill='%23facc15' opacity='0.95'/%3E%3C/svg%3E") 12 20, crosshair`,
                    }
                  : {}),
              }}
            >
              <ReadingClock fileId={file?.id ?? null} />
              <Document
                file={file.url}
                onLoadSuccess={onDocumentLoadSuccess}
                onLoadError={onDocumentLoadError}
                loading={<div />}
                error={<div />}
                className="flex flex-col items-center gap-4"
              >
                <Page
                  pageNumber={currentPage}
                  scale={zoom}
                  renderTextLayer={true}
                  renderAnnotationLayer={false}
                  className="shadow-lg relative"
                >
                  <HighlightOverlay
                    highlights={currentPageHighlights}
                    zoom={zoom}
                    onDelete={handleDeleteHighlight}
                    onChangeColor={handleChangeHighlightColor}
                  />
                  {drawingPreview && activeHighlightColor && (
                    <div className="absolute inset-0 pointer-events-none z-[6]">
                      {drawingPreview.map((pt, i) => (
                        <div
                          key={i}
                          className="absolute"
                          style={{
                            top: `${Math.max(0, pt.top - 0.6)}%`,
                            left: `${Math.max(0, pt.left - 1.75)}%`,
                            width: '3.5%',
                            height: '1.2%',
                            backgroundColor:
                              activeHighlightColor === 'red'
                                ? 'rgba(239, 68, 68, 0.07)'
                                : activeHighlightColor === 'yellow'
                                  ? 'rgba(234, 179, 8, 0.07)'
                                  : 'rgba(34, 197, 94, 0.07)',
                          }}
                        />
                      ))}
                    </div>
                  )}
                  <div className="absolute bottom-3 right-3 flex items-center gap-1 z-[7] pointer-events-auto">
                    <Button
                      variant="secondary"
                      size="icon"
                      className="h-9 w-9 shadow-md bg-background/95 hover:bg-background border"
                      onClick={() => changePage(-1)}
                      disabled={currentPage <= 1 || isLoading}
                      title="Trang trước"
                      aria-label="Trang trước"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="secondary"
                      size="icon"
                      className="h-9 w-9 shadow-md bg-background/95 hover:bg-background border"
                      onClick={() => changePage(1)}
                      disabled={currentPage >= numPages || isLoading}
                      title="Trang sau"
                      aria-label="Trang sau"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </Page>
              </Document>
              <NotesOverlay
                notes={currentPageNotes}
                onSave={handleSaveNote}
                onDelete={handleDeleteNote}
                openNoteId={openNoteIdAfterCreate}
                onClearOpenNoteId={() => setOpenNoteIdAfterCreate(null)}
                fontFamily={getFontFamily(selectedFont)}
              />
            </div>
          </>
        )}
      </CardContent>

      {colorPicker.visible && (
        <HighlightColorPicker
          position={{ x: colorPicker.x, y: colorPicker.y }}
          onColorSelect={handleColorSelect}
          onClose={() => setColorPicker(prev => ({ ...prev, visible: false }))}
        />
      )}
    </Card>
    </div>
  )
}
