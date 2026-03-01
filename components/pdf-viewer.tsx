'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/TextLayer.css'
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, X, Loader2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { UploadedFile, TextHighlight, HighlightColor, PdfNote } from '@/types/pdf'
import { HighlightColorPicker } from './highlight-color-picker'
import { HighlightOverlay } from './highlight-overlay'
import { NotesOverlay } from './notes-overlay'
import { ReadingClock } from './reading-clock'
import { saveHighlight, getHighlights, deleteHighlight } from '@/lib/highlight-storage'
import { getNotes, saveNote, deleteNote } from '@/lib/note-storage'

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

  // Handle text selection (highlight only; note creation is on double-click)
  const handleMouseUp = useCallback(
    (e: React.MouseEvent) => {
      if (!file) return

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
    [file]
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
    <Card className="h-full flex flex-col">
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
      </div>

      <Separator />

      <CardContent className="flex-1 overflow-auto p-6 relative" onMouseUp={handleMouseUp} onDoubleClick={handleDoubleClick}>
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
            <div className="flex justify-center relative" ref={containerRef}>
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
                  className="shadow-lg"
                >
                  <HighlightOverlay
                    highlights={currentPageHighlights}
                    zoom={zoom}
                    onDelete={handleDeleteHighlight}
                  />
                </Page>
              </Document>
              <NotesOverlay
                notes={currentPageNotes}
                onSave={handleSaveNote}
                onDelete={handleDeleteNote}
                openNoteId={openNoteIdAfterCreate}
                onClearOpenNoteId={() => setOpenNoteIdAfterCreate(null)}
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
  )
}
