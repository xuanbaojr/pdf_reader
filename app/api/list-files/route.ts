import { NextResponse } from 'next/server'
import { readdir, stat } from 'fs/promises'
import path from 'path'

export async function GET() {
  try {
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads')
    let entries: string[]
    try {
      entries = await readdir(uploadsDir)
    } catch {
      return NextResponse.json({ files: [] })
    }

    const pdfFiles = entries.filter((name) => name.toLowerCase().endsWith('.pdf'))

    const files = await Promise.all(
      pdfFiles.map(async (filename) => {
        const filepath = path.join(uploadsDir, filename)
        let size = 0
        let uploadedAt = new Date().toISOString()
        try {
          const stats = await stat(filepath)
          size = stats.size
          uploadedAt = stats.mtime.toISOString()
        } catch {
          // ignore
        }
        return {
          filename,
          size,
          uploadedAt,
        }
      })
    )

    // Sort by uploadedAt descending (newest first)
    files.sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())

    return NextResponse.json({ files })
  } catch (error) {
    console.error('List files error:', error)
    return NextResponse.json(
      { error: 'Failed to list files' },
      { status: 500 }
    )
  }
}
