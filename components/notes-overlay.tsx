'use client'

import { useState, useRef, useEffect } from 'react'
import { PdfNote, NoteSubsection } from '@/types/pdf'
import { Trash2, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface NotesOverlayProps {
  notes: PdfNote[]
  onSave: (note: PdfNote) => void
  onDelete: (noteId: string) => void
  openNoteId?: string | null
  onClearOpenNoteId?: () => void
  fontFamily?: string
}

function formatSavedDate(d: Date): string {
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const year = d.getFullYear()
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true })
  return `${month}/${day}/${year}, ${time}`
}

export function NotesOverlay({ notes, onSave, onDelete, openNoteId, onClearOpenNoteId, fontFamily }: NotesOverlayProps) {
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null)
  const [editingSubsectionId, setEditingSubsectionId] = useState<string | null>(null)
  const [editContent, setEditContent] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const editingNote = notes.find((n) => n.id === editingNoteId)
  const editingSubsection = editingNote?.subsections.find((s) => s.id === editingSubsectionId)

  // Open editor when parent requests (e.g. after creating a new note)
  useEffect(() => {
    if (!openNoteId || !notes.some((n) => n.id === openNoteId) || editingNoteId === openNoteId) return
    setEditingNoteId(openNoteId)
    const note = notes.find((n) => n.id === openNoteId)
    if (note && note.subsections.length > 0) {
      const first = note.subsections[0]
      setEditingSubsectionId(first.id)
      setEditContent(first.content + (first.content.length > 0 && !first.content.endsWith('\n') ? '\n' : ''))
    }
    onClearOpenNoteId?.()
  }, [openNoteId, notes, editingNoteId, onClearOpenNoteId])

  const handleOpenNote = (note: PdfNote) => {
    setEditingNoteId(note.id)
    setEditingSubsectionId(null)
    setEditContent('')
    if (note.subsections.length > 0) {
      const first = note.subsections[0]
      setEditingSubsectionId(first.id)
      setEditContent(first.content + (first.content.length > 0 && !first.content.endsWith('\n') ? '\n' : ''))
    }
  }

  const handleStartEditSubsection = (note: PdfNote, sub: NoteSubsection) => {
    setEditingNoteId(note.id)
    setEditingSubsectionId(sub.id)
    setEditContent(sub.content + (sub.content.length > 0 && !sub.content.endsWith('\n') ? '\n' : ''))
    setTimeout(() => textareaRef.current?.focus(), 0)
  }

  const handleSaveSubsection = () => {
    if (!editingNote || !editingSubsectionId) return
    const now = new Date()
    const newSubsections = editingNote.subsections.map((s) =>
      s.id === editingSubsectionId ? { ...s, content: editContent.trim(), savedAt: now } : s
    )
    onSave({ ...editingNote, subsections: newSubsections })
    setEditingSubsectionId(null)
    setEditContent('')
  }

  const handleAddSubsection = () => {
    if (!editingNote) return
    const newSub: NoteSubsection = {
      id: `${editingNote.id}-s${Date.now()}`,
      content: '',
      savedAt: new Date(),
    }
    onSave({ ...editingNote, subsections: [...editingNote.subsections, newSub] })
    setEditingSubsectionId(newSub.id)
    setEditContent('\n')
    setTimeout(() => textareaRef.current?.focus(), 0)
  }

  const handleDeleteNote = () => {
    if (!editingNote) return
    onDelete(editingNote.id)
    setEditingNoteId(null)
    setEditingSubsectionId(null)
  }

  const handleCloseEditor = () => {
    if (editingSubsectionId && editContent.trim() !== editingSubsection?.content) {
      handleSaveSubsection()
    }
    setEditingNoteId(null)
    setEditingSubsectionId(null)
  }

  if (notes.length === 0) return null

  return (
    <div className="absolute inset-0 pointer-events-none z-[5]">
      {notes.map((note) => {
        const isEditing = editingNoteId === note.id
        const hasContent = note.subsections.some((s) => s.content.trim().length > 0)

        return (
          <div
            key={note.id}
            className="absolute pointer-events-auto"
            style={{
              top: `${note.position.top}%`,
              left: `${note.position.left}%`,
              transform: 'translate(-50%, -50%)',
            }}
          >
            {!isEditing && (
              <div
                data-note-content
                role="button"
                tabIndex={0}
                onClick={() => handleOpenNote(note)}
                onKeyDown={(e) => e.key === 'Enter' && handleOpenNote(note)}
                className="min-w-[200px] max-w-[320px] bg-background border rounded-lg shadow-md p-3 z-[25] pointer-events-auto cursor-pointer hover:ring-2 hover:ring-primary/50 text-left"
                style={fontFamily ? { fontFamily } : undefined}
              >
                {hasContent ? (
                  <>
                    {note.subsections.map((sub) => (
                      <div
                        key={sub.id}
                        className="group relative text-sm text-foreground whitespace-pre-wrap break-words py-1 first:pt-0 last:pb-0 border-b border-border/50 last:border-b-0"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleStartEditSubsection(note, sub)
                        }}
                      >
                        {sub.content || <span className="text-muted-foreground italic">Empty section</span>}
                        <span className="absolute left-0 bottom-0 translate-y-full opacity-0 group-hover:opacity-100 transition-opacity bg-muted text-muted-foreground text-xs px-2 py-1 rounded shadow z-10 whitespace-nowrap pointer-events-none">
                          Saved: {formatSavedDate(sub.savedAt)}
                        </span>
                      </div>
                    ))}
                    <p className="text-xs text-muted-foreground mt-2">Click to edit</p>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">Click to add note...</p>
                )}
              </div>
            )}

            {isEditing && (
              <div
                data-note-editor
                className="min-w-[240px] max-w-[360px] bg-background border rounded-lg shadow-lg p-3 z-[30] pointer-events-auto"
                onClick={(e) => e.stopPropagation()}
                style={fontFamily ? { fontFamily } : undefined}
              >
                <div className="space-y-3 max-h-[50vh] overflow-y-auto">
                  {note.subsections.map((sub) => {
                    const isThisEditing = editingSubsectionId === sub.id
                    return (
                      <div key={sub.id} className="relative group">
                        {isThisEditing ? (
                          <textarea
                            ref={editingSubsectionId === sub.id ? textareaRef : undefined}
                            value={editContent}
                            onChange={(e) => setEditContent(e.target.value)}
                            placeholder="Write..."
                            className="w-full min-h-[60px] p-2 text-sm border rounded-md resize-y focus:outline-none focus:ring-2 focus:ring-primary"
                            rows={3}
                          />
                        ) : (
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => handleStartEditSubsection(note, sub)}
                            onKeyDown={(e) => e.key === 'Enter' && handleStartEditSubsection(note, sub)}
                            className="p-2 text-sm border rounded-md cursor-text hover:bg-muted/50 min-h-[44px] text-foreground whitespace-pre-wrap break-words"
                          >
                            {sub.content || <span className="text-muted-foreground">Click to edit...</span>}
                          </div>
                        )}
                        {!isThisEditing && (
                          <span className="absolute left-0 top-full mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity bg-muted text-muted-foreground text-xs px-2 py-0.5 rounded shadow z-10 whitespace-nowrap pointer-events-none">
                            Saved: {formatSavedDate(sub.savedAt)}
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                  <div className="flex items-center gap-1">
                    <Button type="button" variant="ghost" size="sm" onClick={handleAddSubsection} className="text-muted-foreground">
                      <Plus className="h-4 w-4 mr-1" />
                      Add section
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleDeleteNote}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  {editingSubsectionId && (
                    <Button type="button" size="sm" onClick={handleSaveSubsection}>
                      Save
                    </Button>
                  )}
                  <Button type="button" variant="outline" size="sm" onClick={handleCloseEditor}>
                    Close
                  </Button>
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
