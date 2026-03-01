'use client'

import { useState, useEffect, useRef } from 'react'
import { Play, Pause } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getReadingTime, saveReadingTime } from '@/lib/reading-time-storage'

function formatElapsed(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
  }
  return `${pad(minutes)}:${pad(seconds)}`
}

interface ReadingClockProps {
  /** When null, clock state is not persisted (e.g. no document open). */
  fileId: string | null
}

export function ReadingClock({ fileId }: ReadingClockProps) {
  const [running, setRunning] = useState(false)
  const [elapsedMs, setElapsedMs] = useState(0)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const startRef = useRef(0)
  const accumulatedRef = useRef(0)
  const elapsedMsRef = useRef(0)
  const wasRunningRef = useRef(false)
  const runningRef = useRef(false)
  elapsedMsRef.current = elapsedMs
  runningRef.current = running

  // Load persisted time when switching document
  useEffect(() => {
    if (fileId) {
      const { elapsedMs: saved } = getReadingTime(fileId)
      accumulatedRef.current = saved
      setElapsedMs(saved)
    } else {
      accumulatedRef.current = 0
      setElapsedMs(0)
    }
  }, [fileId])

  useEffect(() => {
    if (running) {
      wasRunningRef.current = true
      startRef.current = Date.now()
      intervalRef.current = setInterval(() => {
        setElapsedMs(accumulatedRef.current + (Date.now() - startRef.current))
      }, 100)
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
      if (wasRunningRef.current) {
        accumulatedRef.current = elapsedMsRef.current
        if (fileId) saveReadingTime(fileId, { elapsedMs: elapsedMsRef.current })
      }
      wasRunningRef.current = false
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [running, fileId])

  // On unmount or fileId change: persist the document we're leaving
  // Use accumulatedRef when paused (set on load/pause); use elapsedMsRef when running (current time)
  useEffect(() => {
    const fileIdToSaveOnCleanup = fileId
    return () => {
      if (fileIdToSaveOnCleanup) {
        const ms = runningRef.current ? elapsedMsRef.current : accumulatedRef.current
        saveReadingTime(fileIdToSaveOnCleanup, { elapsedMs: ms })
      }
    }
  }, [fileId])

  const toggle = () => setRunning((r) => !r)

  return (
    <div className="absolute top-4 right-4 z-10 flex items-center gap-2 rounded-lg border bg-background/95 px-3 py-2 shadow-md backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <span className="font-mono text-lg tabular-nums text-foreground" aria-live="polite">
        {formatElapsed(elapsedMs)}
      </span>
      <Button
        type="button"
        variant={running ? 'secondary' : 'default'}
        size="icon"
        onClick={toggle}
        aria-label={running ? 'Pause' : 'Start'}
        title={running ? 'Pause' : 'Start'}
      >
        {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </Button>
    </div>
  )
}
