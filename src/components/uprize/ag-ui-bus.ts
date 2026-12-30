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

class AgUiEventBus {
  private listeners = new Set<Listener>()
  private history: AgUiEvent[] = []

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }

  emit(event: Omit<AgUiEvent, 'id' | 'timestamp'>): AgUiEvent {
    const full: AgUiEvent = {
      ...event,
      id: `agui_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
    }
    this.history = [full, ...this.history.slice(0, 39)]
    for (const fn of this.listeners) {
      try {
        fn(full)
      } catch {
        /* listener isolation */
      }
    }
    return full
  }

  recent(limit = 12): readonly AgUiEvent[] {
    return this.history.slice(0, limit)
  }
}

export const agUiBus = new AgUiEventBus()
