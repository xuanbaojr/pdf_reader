'use client'

import { useState, useCallback, useEffect } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/TextLayer.css'
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, X, Loader2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { UploadedFile } from '@/types/pdf'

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

  useEffect(() => {
    setCurrentPage(1)
    setZoom(1)
    setIsLoading(true)
    setError(null)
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

      <CardContent className="flex-1 overflow-auto p-6 relative">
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
            <div className="flex justify-center">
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
                />
              </Document>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
