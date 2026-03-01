export interface UploadedFile {
  id: string;
  name: string;
  url: string;
  uploadedAt: Date;
  size: number;
}

export interface UploadProgress {
  file: File;
  progress: number;
  status: 'uploading' | 'success' | 'error';
  error?: string;
}

export type HighlightColor = 'red' | 'yellow' | 'green' | 'blue' | 'pink'

export interface TextHighlight {
  id: string
  fileId: string
  pageNumber: number
  text: string
  color: HighlightColor
  rects: Array<{ top: number; left: number; width: number; height: number; pageHeight: number; pageWidth: number }>
  createdAt: Date
}

export interface SubnoteComment {
  id: string
  content: string
  savedAt: Date
}

export interface NoteSubsection {
  id: string
  content: string
  savedAt: Date
  comments?: SubnoteComment[]
}

export interface PdfNote {
  id: string
  fileId: string
  pageNumber: number
  /** @deprecated Use subsections. Kept for migration. */
  content?: string
  subsections: NoteSubsection[]
  position: { top: number; left: number } // percentages 0-100
  createdAt: Date
}
