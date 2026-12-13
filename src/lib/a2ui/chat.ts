/**
 * A2UI inside a chat transcript. The agent emits a fenced ```a2ui block (JSONL messages); the
 * person's interaction goes back as the next user turn: a short human line plus the A2UI
 * client message inside <a2ui-event>...</a2ui-event>, which the transcript hides.
 */
import type { ActionMessage, ErrorMessage } from './protocol'

export const A2UI_FENCE_LANG = 'a2ui'
const EVENT_RE = /\s*<a2ui-event>[\s\S]*?<\/a2ui-event>\s*/g

export function encodeEvent(label: string, msg: ActionMessage | ErrorMessage): string {
  return `${label.trim()}\n\n<a2ui-event>${JSON.stringify(msg)}</a2ui-event>`
}

/** The user bubble shows only the human line. */
export function stripEvents(text: string): string {
  return (text || '').replace(EVENT_RE, '').trim()
}

export function hasEvent(text: string): boolean {
  return /<a2ui-event>/.test(text || '')
}

export type ChatSegment = { kind: 'text'; text: string } | { kind: 'a2ui'; source: string } | { kind: 'building' }

/** Split an answer into text and ```a2ui blocks; an unclosed fence (still streaming) is 'building'. */
export function splitA2ui(content: string): ChatSegment[] {
  const out: ChatSegment[] = []
  const re = /```a2ui[^\n]*\n([\s\S]*?)```/g
  let last = 0
  let m: RegExpExecArray | null
  const text = content || ''
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push({ kind: 'text', text: text.slice(last, m.index) })
    out.push({ kind: 'a2ui', source: m[1] })
    last = m.index + m[0].length
  }
  const rest = text.slice(last)
  const open = rest.indexOf('```a2ui')
  if (open >= 0) {
    if (open > 0) out.push({ kind: 'text', text: rest.slice(0, open) })
    out.push({ kind: 'building' })
  } else if (rest) {
    out.push({ kind: 'text', text: rest })
  }
  return out
}

/** The window event a chat without an onSend prop listens to (AitherAeon). */
export const A2UI_SEND_EVENT = 'aither:a2ui-send'
