'use client'

import { useState, useCallback } from 'react'
import { Upload, FileText, X, CheckCircle2 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { UploadedFile, UploadProgress } from '@/types/pdf'
import { formatFileSize } from '@/lib/utils'

interface PdfUploaderProps {
  onFileUploaded: (file: UploadedFile) => void
  uploadedFiles: UploadedFile[]
}

export function PdfUploader({ onFileUploaded, uploadedFiles }: PdfUploaderProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null)

  const uploadFile = useCallback(async (file: File) => {
    setUploadProgress({
      file,
      progress: 0,
      status: 'uploading',
    })

    const formData = new FormData()
    formData.append('file', file)

    try {
      // Simulate progress
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => {
          if (!prev || prev.progress >= 90) {
            clearInterval(progressInterval)
            return prev
          }
          return { ...prev, progress: prev.progress + 10 }
        })
      }, 200)

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      })

      clearInterval(progressInterval)

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Upload failed')
      }

      const data = await response.json()

      setUploadProgress({
        file,
        progress: 100,
        status: 'success',
      })

      onFileUploaded(data.file)

      // Reset progress after a delay
      setTimeout(() => {
        setUploadProgress(null)
      }, 2000)
    } catch (error) {
      setUploadProgress({
        file,
        progress: 0,
        status: 'error',
        error: error instanceof Error ? error.message : 'Upload failed',
      })

      // Reset error after a delay
      setTimeout(() => {
        setUploadProgress(null)
      }, 3000)
    }
  }, [onFileUploaded])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)

    const files = Array.from(e.dataTransfer.files)
    const pdfFile = files.find(f => f.type === 'application/pdf')

    if (pdfFile) {
      uploadFile(pdfFile)
    }
  }, [uploadFile])

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file && file.type === 'application/pdf') {
      uploadFile(file)
    }
  }, [uploadFile])

  const clearProgress = () => {
    setUploadProgress(null)
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Upload PDF</CardTitle>
          <CardDescription>
            Drag and drop a PDF file or click to browse
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`
              relative border-2 border-dashed rounded-lg p-12 text-center transition-colors
              ${isDragging
                ? 'border-primary bg-primary/5'
                : 'border-muted-foreground/25 hover:border-muted-foreground/50'
              }
            `}
          >
            <input
              type="file"
              accept="application/pdf"
              onChange={handleFileSelect}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              disabled={uploadProgress?.status === 'uploading'}
            />
            <Upload className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-lg font-medium mb-2">
              {uploadProgress?.status === 'uploading'
                ? 'Uploading...'
                : 'Drop your PDF here'}
            </p>
            <p className="text-sm text-muted-foreground">
              Maximum file size: 10MB
            </p>
          </div>

          {uploadProgress && (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  {uploadProgress.file.name}
                </span>
                {uploadProgress.status === 'error' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearProgress}
                    className="h-6 w-6 p-0"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
              <Progress
                value={uploadProgress.progress}
                className={uploadProgress.status === 'error' ? 'bg-destructive' : undefined}
              />
              <p className="text-sm text-muted-foreground">
                {uploadProgress.status === 'uploading' && `Uploading... ${uploadProgress.progress}%`}
                {uploadProgress.status === 'success' && (
                  <span className="text-green-600 flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4" />
                    Upload complete!
                  </span>
                )}
                {uploadProgress.status === 'error' && (
                  <span className="text-destructive">{uploadProgress.error}</span>
                )}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {uploadedFiles.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Uploaded Files</CardTitle>
            <CardDescription>
              Click on a file to view it
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {uploadedFiles.map((file) => (
                <div key={file.id}>
                  <button
                    onClick={() => window.dispatchEvent(new CustomEvent('select-pdf', { detail: file }))}
                    className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-accent transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="font-medium">{file.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatFileSize(file.size)} • {new Date(file.uploadedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </button>
                  {uploadedFiles.indexOf(file) < uploadedFiles.length - 1 && (
                    <Separator className="my-2" />
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
