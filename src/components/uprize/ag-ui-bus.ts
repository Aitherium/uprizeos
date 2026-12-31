'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   AG-UI EVENT BUS — Lightweight Typed Event Protocol for UprizeOS

   Emits standardized AG-UI lifecycle events (`RUN_STARTED`, `TOOL_CALL_START`,
   `STATE_DELTA`, `A2UI_SURFACE`, `RUN_FINISHED`, `RUN_ERROR`) so every voice
   utterance, AI app generation, or interactive A2UI button click drives:
     • Live WebGL2 GPU particle shockwaves
     • Live Waybar / Command Capsule status transitions
     • Real-time inspectable activity trace inside Dynamic AI Windows
   ═══════════════════════════════════════════════════════════════════════════ */

import { createRafThrottler, type RafThrottlerOptions } from '../../lib/perf-budget'

export type AgUiEventType =
  | 'RUN_STARTED'
  | 'TOOL_CALL_START'
  | 'STATE_DELTA'
  | 'A2UI_SURFACE'
  | 'A2A_HANDOFF'
  | 'APPROVAL_REQUIRED'
  | 'RUN_FINISHED'
  | 'RUN_ERROR'

export interface AgUiEvent {
  id: string
  type: AgUiEventType
  runId: string
  timestamp: number
  label: string
  surfaceId?: string
  detail?: string
  agentId?: string
  trustTier?: 'T0' | 'T1' | 'T2'
  taskId?: string
}

type Listener = (event: AgUiEvent) => void

const MAX_AGUI_HISTORY = 40

class AgUiEventBus {
  private listeners = new Set<Listener>()
  private history: AgUiEvent[] = []
  private sliceCache = new Map<number, readonly AgUiEvent[]>()
  private seq = 0

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }

  /** Subscribe only to specific AG-UI event types to avoid waking unrelated UI surfaces. */
  subscribeFiltered(types: readonly AgUiEventType[], fn: Listener): () => void {
    const allowed = new Set<AgUiEventType>(types)
    return this.subscribe((event) => {
      if (allowed.has(event.type)) fn(event)
    })
  }

  /**
   * Coalesce bursty AG-UI emissions to at most one UI callback per animation frame,
   * delivering all queued events from that frame in chronological order.
   */
  subscribeBatched(
    fn: (events: readonly AgUiEvent[]) => void,
    opts?: RafThrottlerOptions,
  ): () => void {
    let pendingBatch: AgUiEvent[] = []
    const throttler = createRafThrottler(() => {
      if (pendingBatch.length === 0) return
      const batch = pendingBatch
      pendingBatch = []
      try {
        fn(batch)
      } catch {
        /* listener isolation */
      }
    }, opts)

    const unsub = this.subscribe((event) => {
      pendingBatch.push(event)
      throttler.schedule()
    })
    return () => {
      unsub()
      throttler.cancel()
      pendingBatch = []
    }
  }

  emit(event: Omit<AgUiEvent, 'id' | 'timestamp'>): AgUiEvent {
    const now = Date.now()
    this.seq += 1
    const full: AgUiEvent = {
      ...event,
      id: `agui_${now}_${this.seq.toString(36)}`,
      timestamp: now,
    }
    this.history.unshift(full)
    if (this.history.length > MAX_AGUI_HISTORY) {
      this.history.pop()
    }
    this.sliceCache.clear()
    for (const fn of this.listeners) {
      try {
        fn(full)
      } catch {
        /* listener isolation */
      }
    }
    return full
  }

  /** Returns a referentially stable snapshot for a given limit until the next emit(). */
  recent(limit = 12): readonly AgUiEvent[] {
    const safeLimit = Math.max(0, Math.min(MAX_AGUI_HISTORY, Math.floor(limit)))
    const cached = this.sliceCache.get(safeLimit)
    if (cached) return cached
    const snap = Object.freeze(this.history.slice(0, safeLimit))
    this.sliceCache.set(safeLimit, snap)
    return snap
  }

  get size(): number {
    return this.history.length
  }

  clear(): void {
    this.history.length = 0
    this.sliceCache.clear()
  }
}

export const agUiBus = new AgUiEventBus()
