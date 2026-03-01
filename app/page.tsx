'use client'

import { useState, useEffect, useCallback } from 'react'
import { FileText } from 'lucide-react'
import { PdfUploader } from '@/components/pdf-uploader'
import { PdfViewer } from '@/components/pdf-viewer'
import { UploadedFile } from '@/types/pdf'

export default function Home() {
  const [fileList, setFileList] = useState<UploadedFile[]>([])
  const [selectedFile, setSelectedFile] = useState<UploadedFile | null>(null)
  const [loadingFiles, setLoadingFiles] = useState(true)

  const fetchFileList = useCallback(async () => {
    try {
      const res = await fetch('/api/list-files')
      if (!res.ok) return
      const data = await res.json()
      const files: UploadedFile[] = (data.files || []).map(
        (f: { filename: string; size: number; uploadedAt: string }) => ({
          id: f.filename.replace(/\.pdf$/i, ''),
          name: f.filename,
          url: `/api/files/${f.filename}`,
          size: f.size,
          uploadedAt: new Date(f.uploadedAt),
        })
      )
      setFileList(files)
    } catch {
      setFileList([])
    } finally {
      setLoadingFiles(false)
    }
  }, [])

  useEffect(() => {
    fetchFileList()
  }, [fetchFileList])

  useEffect(() => {
    const handleSelectPdf = (e: CustomEvent<UploadedFile>) => {
      setSelectedFile(e.detail)
    }

    window.addEventListener('select-pdf', handleSelectPdf as EventListener)

    return () => {
      window.removeEventListener('select-pdf', handleSelectPdf as EventListener)
    }
  }, [])

  const handleFileUploaded = (file: UploadedFile) => {
    setFileList((prev) => [file, ...prev.filter((f) => f.id !== file.id)])
    setSelectedFile(file)
  }

  const handleCloseViewer = () => {
    setSelectedFile(null)
  }

  return (
    <main className="min-h-screen">
      {/* Header */}
      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-2">
            <FileText className="h-6 w-6 text-primary" />
            <h1 className="text-xl font-bold">PDF Reader</h1>
          </div>
        </div>
      </header>

      {/* Main content */}
      <div className="container mx-auto px-4 py-6">
        <div className="grid lg:grid-cols-3 gap-6 h-[calc(100vh-140px)]">
          {/* Sidebar - Uploader and file list */}
          <div className="lg:col-span-1 overflow-auto">
            <PdfUploader
              fileList={fileList}
              loadingFiles={loadingFiles}
              onFileUploaded={handleFileUploaded}
              onRefreshFileList={fetchFileList}
            />
          </div>

          {/* Main - PDF Viewer */}
          <div className="lg:col-span-2">
            <PdfViewer file={selectedFile} onClose={handleCloseViewer} />
          </div>
        </div>
      </div>
    </main>
  )
}
