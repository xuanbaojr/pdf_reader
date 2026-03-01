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
