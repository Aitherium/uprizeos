'use client'

import { useCallback, useEffect, useState } from 'react'
import { FolderOpen, Globe2, Loader2, MessageSquare, Search, Send, Sparkles, StickyNote, Users } from 'lucide-react'
import {
  fetchOpenawPublicFeed,
  getOpenawContext,
  openawFetch,
  searchOpenawLive,
  setOpenawContext,
  type OpenawFeedItem,
  type OpenawSearchResult,
} from './openaw-cloud-bridge'
import { isPlatformBridgeAvailable, searchBrain } from './platform-bridge'

export type HomeOsTab = 'ask' | 'feed' | 'spaces' | 'messages' | 'notes'

export interface HomeOsOpenAwSurfaceProps {
  zenMode?: boolean
  onExitZen?: () => void
  onOpenFiles?: () => void
  onOpenBrowser?: (url: string) => void
  onSwitchTier?: (tier: 'aitheros' | 'uprizeos' | 'fairies') => void
}

interface LocalNote {
  id: string
  title: string
  body: string
  updatedAt: string
}

const NOTES_STORAGE_KEY = 'uprizeos:homeos:notes:v1'

export function HomeOsOpenAwSurface({
  zenMode = false,
  onExitZen,
  onOpenFiles,
  onOpenBrowser,
  onSwitchTier,
}: HomeOsOpenAwSurfaceProps) {
  const [tab, setTab] = useState<HomeOsTab>('ask')
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [answer, setAnswer] = useState<string>('')
  const [results, setResults] = useState<OpenawSearchResult[]>([])
  const [searchError, setSearchError] = useState<string>('')

  const [feed, setFeed] = useState<OpenawFeedItem[]>([])
  const [spaces, setSpaces] = useState<Array<{ slug: string; name: string; description?: string }>>([])
  const [activeSlug, setActiveSlug] = useState<string>(() => getOpenawContext().slug)
  const [feedLoading, setFeedLoading] = useState(false)

  const [messages, setMessages] = useState<Array<{ id: string; sender: string; text: string; at: string }>>([
    {
      id: 'm_init',
      sender: 'OpenAW Commons',
      text: 'HomeOS Personal Space ready. Ask anything, search the live web, browse Spaces, or capture private notes locally.',
      at: 'Ready',
    },
  ])
  const [msgDraft, setMsgDraft] = useState('')

  const [notes, setNotes] = useState<LocalNote[]>(() => {
    if (typeof window === 'undefined') return []
    try {
      const raw = window.localStorage.getItem(NOTES_STORAGE_KEY)
      const parsed = raw ? JSON.parse(raw) : []
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  })
  const [noteTitle, setNoteTitle] = useState('')
  const [noteBody, setNoteBody] = useState('')

  const loadFeedAndSpaces = useCallback(async () => {
    setFeedLoading(true)
    try {
      const data = await fetchOpenawPublicFeed()
      setFeed(data.items)
      setSpaces(data.spaces)
    } finally {
      setFeedLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadFeedAndSpaces()
  }, [loadFeedAndSpaces])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes))
    } catch {
      /* ignore */
    }
  }, [notes])

  const runAskOrSearch = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const q = query.trim()
    if (!q || searching) return
    setSearching(true)
    setSearchError('')
    try {
      const live = await searchOpenawLive(q)
      if (live.ok && (live.answer || live.results.length > 0)) {
        setAnswer(live.answer || '')
        setResults(live.results)
        return
      }
      if (isPlatformBridgeAvailable()) {
        const br = await searchBrain(q, ['personal'])
        const hits = br.data?.results || []
        if (br.ok && hits.length > 0) {
          setAnswer(`Local Personal Brain (${hits.length} matches)`)
          setResults(
            hits.map((h) => ({
              title: h.title || h.source_app || 'Memory Hit',
              url: '',
              snippet: h.snippet || h.text || h.content || '',
              source: 'local-brain',
            })),
          )
          return
        }
      }
      setSearchError(live.error || 'Live search returned no results — check connection or try another query.')
    } finally {
      setSearching(false)
    }
  }

  const sendRoomMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    const text = msgDraft.trim()
    if (!text) return
    setMsgDraft('')
    const localMsg = {
      id: `m_${Date.now()}`,
      sender: 'You',
      text,
      at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
    setMessages((prev) => [...prev, localMsg])
    const res = await openawFetch<{ reply?: string; message?: { content?: string } }>(
      `/api/projects/${encodeURIComponent(activeSlug)}/whisperwell/api/v1/messages`,
      { body: { to: 'general', topic: 'HomeOS', content: text }, timeoutMs: 5000 },
    )
    if (res.ok && (res.data.reply || res.data.message?.content)) {
      setMessages((prev) => [
        ...prev,
        {
          id: `r_${Date.now()}`,
          sender: `s/${activeSlug}`,
          text: String(res.data.reply || res.data.message?.content),
          at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ])
    }
  }

  const saveNote = (e: React.FormEvent) => {
    e.preventDefault()
    if (!noteTitle.trim() && !noteBody.trim()) return
    const next: LocalNote = {
      id: `note_${Date.now()}`,
      title: noteTitle.trim() || 'Untitled Note',
      body: noteBody.trim(),
      updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
    setNotes((prev) => [next, ...prev])
    setNoteTitle('')
    setNoteBody('')
  }

  return (
    <div
      data-homeos-openaw-surface="true"
      className="pointer-events-auto flex h-full w-full flex-col overflow-hidden bg-[#0D0907]/92 text-[#FAF2E9]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/15 bg-[#16100C]/90 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/15 text-sm text-amber-300">
            {zenMode ? '◎' : '✿'}
          </span>
          <div>
            <div className="text-xs font-bold tracking-wide text-amber-100">
              {zenMode ? 'Zen Mode · OpenAW Focus' : 'HomeOS · OpenAW Personal'}
            </div>
            <div className="font-mono text-[10px] text-amber-200/65">
              Space: s/{activeSlug} · Ask, Search, Feed, Spaces, Messaging &amp; Notes
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'ask', label: 'Ask & Search', Icon: Search },
              { id: 'feed', label: 'Feed', Icon: Sparkles },
              { id: 'spaces', label: 'Spaces', Icon: Globe2 },
              { id: 'messages', label: 'Messaging', Icon: MessageSquare },
              { id: 'notes', label: 'Files & Notes', Icon: StickyNote },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = tab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'border-amber-400/55 bg-amber-500/20 text-amber-100'
                    : 'border-white/[0.08] bg-white/[0.03] text-[#C7B29C] hover:border-amber-400/35 hover:text-amber-100'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{label}</span>
              </button>
            )
          })}
          {zenMode && onExitZen && (
            <button
              type="button"
              onClick={onExitZen}
              className="ml-1 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25"
            >
              Exit Zen
            </button>
          )}
          {!zenMode && onSwitchTier && (
            <button
              type="button"
              onClick={() => onSwitchTier('aitheros')}
              className="ml-1 rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/22"
            >
              ◈ AitherOS Dev →
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-5">
        {tab === 'ask' && (
          <div className="mx-auto max-w-3xl space-y-4">
            <form onSubmit={(e) => void runAskOrSearch(e)} className="flex items-center gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask OpenAW or search the live web..."
                className="flex-1 rounded-xl border border-amber-400/25 bg-[#16100C] px-3.5 py-2 text-xs text-[#FAF2E9] placeholder:text-[#C7B29C]/60 focus:border-amber-400/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={searching}
                className="flex items-center gap-1.5 rounded-xl bg-[#F5A642] px-4 py-2 text-xs font-bold text-[#1B1108] transition hover:brightness-110 disabled:opacity-50"
              >
                {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                <span>{searching ? 'Searching…' : 'Search'}</span>
              </button>
            </form>

            {searchError && (
              <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
                {searchError}
              </div>
            )}

            {answer && (
              <div className="rounded-2xl border border-amber-400/25 bg-[#16100C]/90 p-4 text-xs leading-relaxed text-[#FAF2E9]">
                <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-amber-300">
                  OpenAW Answer
                </div>
                <div className="whitespace-pre-wrap">{answer}</div>
              </div>
            )}

            {results.length > 0 && (
              <div className="space-y-2">
                {results.map((r, idx) => (
                  <div
                    key={`${r.url}_${idx}`}
                    className="rounded-xl border border-white/[0.08] bg-[#16100C]/80 p-3 transition hover:border-amber-400/35"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-amber-100">{r.title}</span>
                      {r.url && onOpenBrowser && (
                        <button
                          type="button"
                          onClick={() => onOpenBrowser(r.url)}
                          className="shrink-0 rounded-md border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-200 hover:bg-amber-500/20"
                        >
                          Open in OS
                        </button>
                      )}
                    </div>
                    {r.url && <div className="mt-0.5 truncate font-mono text-[10px] text-amber-300/70">{r.url}</div>}
                    {r.snippet && <p className="mt-1 text-[11.5px] text-[#C7B29C]">{r.snippet}</p>}
                  </div>
                ))}
              </div>
            )}

            {!answer && results.length === 0 && !searchError && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => {
                    setQuery('What shipped in open-weights AI today?')
                    void searchOpenawLive('What shipped in open-weights AI today?').then((live) => {
                      if (live.ok) {
                        setAnswer(live.answer || '')
                        setResults(live.results)
                      }
                    })
                  }}
                  className="rounded-xl border border-amber-400/20 bg-[#16100C]/80 p-3 text-left transition hover:border-amber-400/50"
                >
                  <div className="text-xs font-semibold text-amber-100">Live Web Briefing</div>
                  <div className="mt-0.5 text-[11px] text-[#C7B29C]">Run cited OpenAW search</div>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('spaces')}
                  className="rounded-xl border border-amber-400/20 bg-[#16100C]/80 p-3 text-left transition hover:border-amber-400/50"
                >
                  <div className="text-xs font-semibold text-amber-100">Spaces</div>
                  <div className="mt-0.5 text-[11px] text-[#C7B29C]">Active: s/{activeSlug}</div>
                </button>
                <button
                  type="button"
                  onClick={() => (onOpenFiles ? onOpenFiles() : setTab('notes'))}
                  className="rounded-xl border border-amber-400/20 bg-[#16100C]/80 p-3 text-left transition hover:border-amber-400/50"
                >
                  <div className="text-xs font-semibold text-amber-100">Files &amp; Notes</div>
                  <div className="mt-0.5 text-[11px] text-[#C7B29C]">{notes.length > 0 ? `${notes.length} notes saved` : 'Open workspace notes'}</div>
                </button>
              </div>
            )}
          </div>
        )}

        {tab === 'feed' && (
          <div className="mx-auto max-w-3xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-200">OpenAW Commons Feed</h3>
              <button
                type="button"
                onClick={() => void loadFeedAndSpaces()}
                className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-200 hover:bg-amber-500/20"
              >
                {feedLoading ? 'Refreshing…' : '↻ Refresh'}
              </button>
            </div>
            {feed.length === 0 ? (
              <div className="rounded-xl border border-white/[0.08] bg-[#16100C]/80 p-4 text-xs text-[#C7B29C]">
                {feedLoading ? 'Loading OpenAW Feed…' : 'No public feed posts fetched yet — use Ask & Search or switch Spaces.'}
              </div>
            ) : (
              feed.map((post) => (
                <div key={post.id} className="rounded-xl border border-white/[0.08] bg-[#16100C]/85 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-100">{post.title}</span>
                    <span className="font-mono text-[10px] text-amber-300/80">
                      @{post.author}{post.space ? ` · s/${post.space}` : ''}
                    </span>
                  </div>
                  {post.body && <p className="mt-1.5 line-clamp-3 text-[11.5px] text-[#C7B29C]">{post.body}</p>}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'spaces' && (
          <div className="mx-auto max-w-3xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-200">OpenAW Spaces</h3>
              <span className="font-mono text-[11px] text-amber-300">Active: s/{activeSlug}</span>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {(spaces.length > 0
                ? spaces
                : [
                    { slug: 'aitherium', name: 'Aitherium', description: 'Primary platform workspace' },
                    { slug: 'openaw', name: 'OpenAW Commons', description: 'Public open-source space' },
                  ]
              ).map((sp) => {
                const selected = sp.slug === activeSlug
                return (
                  <button
                    key={sp.slug}
                    type="button"
                    onClick={() => {
                      setActiveSlug(sp.slug)
                      setOpenawContext({ slug: sp.slug })
                      setTab('messages')
                    }}
                    className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-amber-400/60 bg-amber-500/15'
                        : 'border-white/[0.08] bg-[#16100C]/85 hover:border-amber-400/35'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-amber-100">
                        <Users className="h-3.5 w-3.5 text-amber-300" />
                        <span>{sp.name}</span>
                      </span>
                      <span className="font-mono text-[10px] text-amber-300">s/{sp.slug}</span>
                    </div>
                    {sp.description && <p className="mt-1 text-[11px] text-[#C7B29C]">{sp.description}</p>}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {tab === 'messages' && (
          <div className="mx-auto flex max-w-3xl flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-200">
                Messaging · s/{activeSlug}
              </h3>
            </div>
            <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#16100C]/85 p-3">
              {messages.map((m) => (
                <div key={m.id} className="rounded-lg border border-white/[0.06] bg-black/25 px-3 py-2">
                  <div className="flex items-center justify-between font-mono text-[10px] text-amber-300">
                    <span>{m.sender}</span>
                    <span>{m.at}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#FAF2E9]">{m.text}</div>
                </div>
              ))}
            </div>
            <form onSubmit={(e) => void sendRoomMessage(e)} className="flex items-center gap-2">
              <input
                value={msgDraft}
                onChange={(e) => setMsgDraft(e.target.value)}
                placeholder={`Message s/${activeSlug}…`}
                className="flex-1 rounded-xl border border-amber-400/25 bg-[#16100C] px-3 py-2 text-xs text-[#FAF2E9] placeholder:text-[#C7B29C]/60 focus:border-amber-400/60 focus:outline-none"
              />
              <button
                type="submit"
                className="flex items-center gap-1 rounded-xl bg-[#F5A642] px-3.5 py-2 text-xs font-bold text-[#1B1108]"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>
        )}

        {tab === 'notes' && (
          <div className="mx-auto max-w-3xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-200">Personal Files &amp; Notes</h3>
              {onOpenFiles && (
                <button
                  type="button"
                  onClick={onOpenFiles}
                  className="flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/25"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>Open Native Files</span>
                </button>
              )}
            </div>
            <form onSubmit={saveNote} className="space-y-2 rounded-xl border border-white/[0.08] bg-[#16100C]/90 p-3">
              <input
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Note title…"
                className="w-full rounded-lg border border-white/[0.08] bg-black/30 px-3 py-1.5 text-xs text-[#FAF2E9] placeholder:text-[#C7B29C]/60 focus:border-amber-400/50 focus:outline-none"
              />
              <textarea
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                rows={3}
                placeholder="Write a private personal note (stored locally)…"
                className="w-full rounded-lg border border-white/[0.08] bg-black/30 px-3 py-1.5 text-xs text-[#FAF2E9] placeholder:text-[#C7B29C]/60 focus:border-amber-400/50 focus:outline-none"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-[#F5A642] px-3.5 py-1.5 text-xs font-bold text-[#1B1108]"
                >
                  Save Note
                </button>
              </div>
            </form>
            <div className="space-y-2">
              {notes.map((n) => (
                <div key={n.id} className="rounded-xl border border-white/[0.08] bg-[#16100C]/85 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-amber-100">{n.title}</span>
                    <span className="font-mono text-[10px] text-[#C7B29C]">{n.updatedAt}</span>
                  </div>
                  {n.body && <p className="mt-1 whitespace-pre-wrap text-[11.5px] text-[#C7B29C]">{n.body}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
