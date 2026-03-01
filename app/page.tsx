'use client'

import { useState, useEffect } from 'react'
import { FileText } from 'lucide-react'
import { PdfUploader } from '@/components/pdf-uploader'
import { PdfViewer } from '@/components/pdf-viewer'
import { UploadedFile } from '@/types/pdf'

export default function Home() {
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([])
  const [selectedFile, setSelectedFile] = useState<UploadedFile | null>(null)

  useEffect(() => {
    // Listen for custom event from PdfUploader
    const handleSelectPdf = (e: CustomEvent<UploadedFile>) => {
      setSelectedFile(e.detail)
    }

    window.addEventListener('select-pdf', handleSelectPdf as EventListener)

    return () => {
      window.removeEventListener('select-pdf', handleSelectPdf as EventListener)
    }
  }, [])

  const handleFileUploaded = (file: UploadedFile) => {
    setUploadedFiles(prev => [file, ...prev])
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
              onFileUploaded={handleFileUploaded}
              uploadedFiles={uploadedFiles}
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
