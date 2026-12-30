'use client'

import { useEffect, useRef } from 'react'
import { FolderOpen, Globe2, Mail, Music2, NotebookPen, Search, ShieldCheck, Sparkles } from 'lucide-react'
import type { BasicWindowId } from './uprize-basic-windows'

export interface HomeOsHearthCanvasProps {
  isEmbedded?: boolean
  onOpenWindow: (id: BasicWindowId, url?: string) => void
  onRunAiPrompt: (prompt: string, verb?: string) => void
  onOpenOnboarding: () => void
}

function rgbaStr(rgb: readonly [number, number, number], a: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Math.max(0, Math.min(1, a)).toFixed(3)})`
}

export function HomeOsHearthCanvas({
  isEmbedded = false,
  onOpenWindow,
  onRunAiPrompt,
  onOpenOnboarding,
}: HomeOsHearthCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let rafId = 0
    let w = 800
    let h = 600
    let dpr = 1
    let t = 0
    let lastTs = typeof performance !== 'undefined' ? performance.now() : Date.now()

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      w = Math.max(240, Math.round(rect.width || canvas.parentElement?.clientWidth || 800))
      h = Math.max(240, Math.round(rect.height || canvas.parentElement?.clientHeight || 600))
      dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }

    resize()
    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(resize)
      ro.observe(canvas)
    } else if (typeof window !== 'undefined') {
      window.addEventListener('resize', resize)
    }

    const drawAnimatedFlame = (cx: number, cy: number, nowT: number, scale: number) => {
      const sway1 = (Math.sin(nowT * 3.1) * 4.2 + Math.sin(nowT * 5.7) * 1.8) * scale
      const sway2 = (Math.cos(nowT * 3.9 + 0.8) * 3.0 + Math.sin(nowT * 6.9) * 1.2) * scale
      const stretch = 1.0 + Math.sin(nowT * 4.4) * 0.08 + Math.cos(nowT * 7.2) * 0.04
      const baseY = cy + 20 * scale

      const flamePath = (width: number, height: number, tipDx: number, bulge: number) => {
        const sw = width * scale
        ctx.beginPath()
        ctx.moveTo(cx, baseY)
        ctx.bezierCurveTo(
          cx - sw * bulge,
          baseY - height * 0.14,
          cx - sw * 0.92,
          baseY - height * 0.62,
          cx + tipDx,
          baseY - height,
        )
        ctx.bezierCurveTo(
          cx + sw * 0.92,
          baseY - height * 0.62,
          cx + sw * bulge,
          baseY - height * 0.14,
          cx,
          baseY,
        )
        ctx.closePath()
      }

      ctx.save()
      const haloR = 84 * scale
      const halo = ctx.createRadialGradient(cx, cy - 4 * scale, 2, cx, cy - 4 * scale, haloR)
      halo.addColorStop(0.0, 'rgba(255, 214, 122, 0.42)')
      halo.addColorStop(0.42, 'rgba(244, 162, 97, 0.22)')
      halo.addColorStop(0.75, 'rgba(224, 122, 95, 0.08)')
      halo.addColorStop(1.0, 'rgba(10, 6, 4, 0)')
      ctx.fillStyle = halo
      ctx.beginPath()
      ctx.arc(cx, cy - 4 * scale, haloR, 0, Math.PI * 2)
      ctx.fill()

      const outerH = 62 * stretch * scale
      const gOuter = ctx.createLinearGradient(cx, baseY, cx + sway1, baseY - outerH)
      gOuter.addColorStop(0.0, 'rgba(224, 98, 62, 0.92)')
      gOuter.addColorStop(0.48, 'rgba(244, 162, 97, 0.88)')
      gOuter.addColorStop(0.84, 'rgba(255, 209, 102, 0.52)')
      gOuter.addColorStop(1.0, 'rgba(255, 232, 163, 0.0)')
      ctx.fillStyle = gOuter
      flamePath(26, outerH, sway1, 1.18)
      ctx.fill()

      const lickH = 44 * (0.94 + 0.1 * Math.sin(nowT * 5.2 + 1.4)) * scale
      const lickDx = (-sway2 * 1.15 + Math.sin(nowT * 4.8) * 5.5) * scale
      const gLick = ctx.createLinearGradient(cx, baseY - 2, cx + lickDx, baseY - lickH)
      gLick.addColorStop(0.0, 'rgba(244, 140, 72, 0.78)')
      gLick.addColorStop(0.6, 'rgba(255, 196, 92, 0.56)')
      gLick.addColorStop(1.0, 'rgba(255, 235, 170, 0.0)')
      ctx.fillStyle = gLick
      flamePath(18, lickH, lickDx, 1.08)
      ctx.fill()

      const midH = 46 * (0.96 + 0.08 * Math.cos(nowT * 5.1)) * scale
      const gMid = ctx.createLinearGradient(cx, baseY - 2, cx + sway2 * 0.7, baseY - midH)
      gMid.addColorStop(0.0, 'rgba(255, 179, 87, 0.96)')
      gMid.addColorStop(0.55, 'rgba(255, 218, 128, 0.94)')
      gMid.addColorStop(1.0, 'rgba(255, 248, 224, 0.0)')
      ctx.fillStyle = gMid
      flamePath(16.5, midH, sway2 * 0.7, 1.05)
      ctx.fill()

      const coreH = 26 * (0.95 + 0.07 * Math.sin(nowT * 6.4)) * scale
      const gCore = ctx.createLinearGradient(cx, baseY - 4, cx + sway2 * 0.3, baseY - coreH)
      gCore.addColorStop(0.0, 'rgba(255, 253, 245, 0.98)')
      gCore.addColorStop(0.65, 'rgba(255, 238, 188, 0.86)')
      gCore.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)')
      ctx.fillStyle = gCore
      flamePath(8.5, coreH, sway2 * 0.3, 0.96)
      ctx.fill()

      for (let i = 0; i < 11; i++) {
        const phase = (nowT * (0.42 + (i % 4) * 0.09) + i * 0.173) % 1
        const lift = phase * 92 * scale
        const driftX = Math.sin(nowT * 2.2 + i * 1.9 + phase * 4.5) * (8 + phase * 18) * scale
        const sx = cx + driftX + ((i % 3) - 1) * 5 * scale
        const sy = baseY - 22 * scale - lift
        const alpha = Math.sin(phase * Math.PI) * 0.85
        const r = (1 - phase * 0.6) * 1.9 * scale
        const col: readonly [number, number, number] = i % 2 === 0 ? [255, 214, 122] : [244, 162, 97]
        ctx.fillStyle = rgbaStr(col, alpha)
        ctx.beginPath()
        ctx.arc(sx, sy, Math.max(0.5, r), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    const drawFrame = (now: number) => {
      const dt = Math.min(0.1, Math.max(0.001, (now - lastTs) / 1000))
      lastTs = now
      t += dt

      ctx.save()
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      // Deep warm espresso-obsidian void background
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.58, 10, w * 0.5, h * 0.58, Math.max(w, h) * 0.72)
      bgGrad.addColorStop(0.0, '#1B110A')
      bgGrad.addColorStop(0.45, '#0F0906')
      bgGrad.addColorStop(1.0, '#070403')
      ctx.fillStyle = bgGrad
      ctx.fillRect(0, 0, w, h)

      const cx = w * 0.5
      const cy = Math.round(h * (isEmbedded ? 0.58 : 0.56))
      const minDim = Math.min(w, h)
      const ringScale = Math.min(1.05, Math.max(0.54, minDim / 640))
      const flameScale = Math.min(1.12, Math.max(0.74, minDim / 540))

      // Subtle concentric orbital rings
      const rings: ReadonlyArray<readonly [number, number]> = [
        [368 * ringScale, 0.055],
        [236 * ringScale, 0.085],
        [126 * ringScale, 0.14],
      ]
      for (const [rr, alpha] of rings) {
        ctx.beginPath()
        ctx.arc(cx, cy, rr + Math.sin(t * 0.6 + rr * 0.01) * 1.6, 0, Math.PI * 2)
        ctx.strokeStyle = rgbaStr([245, 166, 66], alpha)
        ctx.lineWidth = 1
        ctx.stroke()
      }

      // Warm radial corona
      const pulse = 0.06 * Math.sin(t * 1.4)
      const outerR = 195 * flameScale
      const outer = ctx.createRadialGradient(cx, cy, 4, cx, cy, outerR)
      outer.addColorStop(0.0, rgbaStr([255, 214, 122], 0.36 + pulse))
      outer.addColorStop(0.28, rgbaStr([244, 162, 97], 0.18))
      outer.addColorStop(0.64, rgbaStr([224, 122, 95], 0.07))
      outer.addColorStop(1.0, 'rgba(7, 4, 3, 0)')
      ctx.fillStyle = outer
      ctx.beginPath()
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2)
      ctx.fill()

      // Gentle outer companion firefly ember drifting along inner ring
      const ffAng = t * 0.28 - 2.35
      const ffR = 172 * ringScale
      const ffx = cx + Math.cos(ffAng) * ffR
      const ffy = cy + Math.sin(ffAng) * ffR * 0.72
      const ffGlow = ctx.createRadialGradient(ffx, ffy, 1, ffx, ffy, 22 * flameScale)
      ffGlow.addColorStop(0, 'rgba(255, 248, 224, 0.95)')
      ffGlow.addColorStop(0.35, 'rgba(255, 205, 112, 0.45)')
      ffGlow.addColorStop(1, 'rgba(244, 162, 97, 0)')
      ctx.fillStyle = ffGlow
      ctx.beginPath()
      ctx.arc(ffx, ffy, 22 * flameScale, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#FFFDF5'
      ctx.beginPath()
      ctx.arc(ffx, ffy, 3.2 * flameScale, 0, Math.PI * 2)
      ctx.fill()

      // Tilted orbit ring + depth-sorted glowing pearl
      const orbAng = t * 0.82
      const rx = 68 * flameScale
      const ry = 24 * flameScale
      const tilt = -0.26
      const pearlLocalX = Math.cos(orbAng) * rx
      const pearlLocalY = Math.sin(orbAng) * ry
      const pearlFront = Math.sin(orbAng) >= 0

      const drawPearl = () => {
        ctx.save()
        ctx.translate(cx, cy + 12 * flameScale)
        ctx.rotate(tilt)
        const pg = ctx.createRadialGradient(pearlLocalX, pearlLocalY, 0.5, pearlLocalX, pearlLocalY, 13 * flameScale)
        pg.addColorStop(0, 'rgba(255, 253, 245, 0.98)')
        pg.addColorStop(0.4, 'rgba(255, 214, 122, 0.68)')
        pg.addColorStop(1, 'rgba(245, 166, 66, 0)')
        ctx.fillStyle = pg
        ctx.beginPath()
        ctx.arc(pearlLocalX, pearlLocalY, 13 * flameScale, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = 'rgba(255, 253, 245, 1)'
        ctx.beginPath()
        ctx.arc(pearlLocalX, pearlLocalY, 3.6 * flameScale, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      if (!pearlFront) drawPearl()

      ctx.save()
      ctx.translate(cx, cy + 12 * flameScale)
      ctx.rotate(tilt)
      ctx.beginPath()
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
      ctx.strokeStyle = 'rgba(255, 214, 122, 0.44)'
      ctx.lineWidth = 1.3
      ctx.stroke()
      ctx.restore()

      drawAnimatedFlame(cx, cy, t, flameScale)

      if (pearlFront) drawPearl()

      ctx.restore()
      rafId = requestAnimationFrame(drawFrame)
    }

    rafId = requestAnimationFrame(drawFrame)
    return () => {
      cancelAnimationFrame(rafId)
      if (ro) ro.disconnect()
      else if (typeof window !== 'undefined') window.removeEventListener('resize', resize)
    }
  }, [isEmbedded])

  return (
    <div
      data-homeos-hearth-canvas="true"
      className="pointer-events-auto relative flex h-full w-full flex-col items-center justify-between overflow-hidden bg-[#0A0604] text-[#FAF2E9]"
    >
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />

      {/* Centered Hearth Header & Warm Personal Capability Pills */}
      <header className="relative z-10 flex w-full max-w-3xl flex-col items-center px-4 pt-6 text-center sm:pt-9">
        <h1 className="text-xl font-semibold tracking-tight text-[#FAF2E9] sm:text-2xl">
          HomeOS · Personal &amp; Family Seed.
        </h1>
        <p className="mt-1 text-[11.5px] text-[#C7B29C]">
          Personal services &amp; apps · Hearth · Private &amp; local-first
        </p>

        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              onRunAiPrompt('Search the live web and synthesize a personal daily briefing with sources', 'research')
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-[#22150C]/85 px-3 py-1.5 text-[11px] font-medium text-amber-100 shadow-sm backdrop-blur-md transition hover:border-amber-300 hover:bg-amber-500/20"
          >
            <Search className="h-3 w-3 text-amber-300" />
            <span>Ask &amp; Search</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onRunAiPrompt(
                'Create a warm Family Hearth board with shared household spaces, weekly meal plan, and family reminders',
                'create',
              )
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#160F0A]/85 px-3 py-1.5 text-[11px] font-medium text-[#EFE1D2] backdrop-blur-md transition hover:border-amber-400/45 hover:text-white"
          >
            <Sparkles className="h-3 w-3 text-amber-300" />
            <span>Family Hearth</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenWindow('proton')}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#160F0A]/85 px-3 py-1.5 text-[11px] font-medium text-[#EFE1D2] backdrop-blur-md transition hover:border-amber-400/45 hover:text-white"
          >
            <Mail className="h-3 w-3 text-amber-300" />
            <span>Personal Mail</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onRunAiPrompt('Open an interactive personal daily notes, checklists, and calm calendar planner', 'create')
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#160F0A]/85 px-3 py-1.5 text-[11px] font-medium text-[#EFE1D2] backdrop-blur-md transition hover:border-amber-400/45 hover:text-white"
          >
            <NotebookPen className="h-3 w-3 text-amber-300" />
            <span>Notes &amp; Calendar</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenWindow('files')}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#160F0A]/85 px-3 py-1.5 text-[11px] font-medium text-[#EFE1D2] backdrop-blur-md transition hover:border-amber-400/45 hover:text-white"
          >
            <FolderOpen className="h-3 w-3 text-amber-300" />
            <span>Files &amp; Homestead</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onRunAiPrompt('Create a calm focus soundscape and personal media player dashboard', 'create')
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#160F0A]/85 px-3 py-1.5 text-[11px] font-medium text-[#EFE1D2] backdrop-blur-md transition hover:border-amber-400/45 hover:text-white"
          >
            <Music2 className="h-3 w-3 text-amber-300" />
            <span>Media &amp; Sound</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenWindow('openaw')}
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/12 px-3 py-1.5 text-[11px] font-medium text-amber-200 backdrop-blur-md transition hover:border-amber-300 hover:bg-amber-500/22"
          >
            <Globe2 className="h-3 w-3 text-amber-300" />
            <span>OpenAW Commons</span>
          </button>
          <button
            type="button"
            onClick={onOpenOnboarding}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.10] bg-[#160F0A]/78 px-3 py-1.5 text-[11px] font-medium text-[#C7B29C] backdrop-blur-md transition hover:border-amber-400/45 hover:text-amber-100"
          >
            <ShieldCheck className="h-3 w-3 text-amber-300" />
            <span>Guide Me Safely</span>
          </button>
        </div>
      </header>

      {/* Subtle Bottom Local-First Status Badge (never clips or duplicates Ask bar) */}
      <footer className="relative z-10 flex items-center justify-center px-4 pb-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-[#140D08]/80 px-3 py-1 font-mono text-[10px] text-[#C7B29C] backdrop-blur-md">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
          <span>On this PC · Local-first &amp; private</span>
        </div>
      </footer>
    </div>
  )
}
