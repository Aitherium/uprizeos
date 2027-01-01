"use client"

import React, { useEffect, useId, useRef } from "react"
import { ArrowUpRight, Pencil, Plus, Trash2, X } from "lucide-react"
import { registerGestureDismissHandler } from "../../lib/uprize-gestures"

export interface DrilldownMetaField {
  label: string
  value: string
  mono?: boolean
}

export interface DrilldownSubItem {
  id: string
  title: string
  subtitle?: string
  badge?: string
  onRemove?: () => void
}

export interface DrilldownChildWindowAction {
  id: string
  label: string
  onClick: () => void
}

interface OsDrilldownModalProps {
  open: boolean
  title: string
  subtitle?: string
  statusBadge?: string
  metadata?: DrilldownMetaField[]
  description?: string
  subItemsTitle?: string
  subItems?: DrilldownSubItem[]
  childWindowActions?: DrilldownChildWindowAction[]
  onClose: () => void
  onEdit?: () => void
  onRemove?: () => void
  onAddSubItem?: () => void
  addSubItemLabel?: string
  hasNestedModal?: boolean
  children?: React.ReactNode
}

export function OsDrilldownModal({
  open,
  title,
  subtitle,
  statusBadge,
  metadata = [],
  description,
  subItemsTitle = "Nested Items & Activity",
  subItems,
  childWindowActions = [],
  onClose,
  onEdit,
  onRemove,
  onAddSubItem,
  addSubItemLabel = "Add Item",
  hasNestedModal = false,
  children,
}: OsDrilldownModalProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement | null>(null)
  const prevFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    prevFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    panelRef.current?.focus({ preventScroll: true })
    return () => {
      prevFocusRef.current?.focus?.({ preventScroll: true })
      prevFocusRef.current = null
    }
  }, [open])

  useEffect(() => {
    if (!open || hasNestedModal) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener("keydown", handleKey)
    const unregisterGesture = registerGestureDismissHandler(`os-drilldown:${titleId}`, 70, () => {
      onClose()
      return true
    })
    return () => {
      window.removeEventListener("keydown", handleKey)
      unregisterGesture()
    }
  }, [open, hasNestedModal, onClose, titleId])

  if (!open) return null

  const hasSecondaryActions = Boolean(onEdit || onRemove)

  return (
    <div
      data-drilldown-backdrop="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && !hasNestedModal) onClose()
      }}
      className="dg-modal-backdrop absolute inset-0 z-[45] flex items-stretch justify-center bg-[#04060a]/62 p-2 backdrop-blur-sm sm:p-4"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        data-drilldown-modal="true"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "color-mix(in srgb, var(--dg-bg-deep, #07080b) 95%, transparent)",
          borderColor: "var(--dg-glass-border, rgba(255, 255, 255, 0.09))",
          boxShadow: "var(--dg-shadow-lg, inset 0 1px 0 rgba(255,255,255,0.08), 0 24px 80px rgba(0,0,0,0.85))",
          borderRadius: "var(--dg-radius-lg, 16px)",
        }}
        className="dg-modal-surface relative flex w-full flex-col overflow-hidden border outline-none"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px"
          style={{
            background:
              "radial-gradient(52% 100% at 50% 0%, color-mix(in srgb, var(--dg-accent, #38bdf8) 46%, transparent), transparent 100%)",
          }}
        />

        {/* Uncluttered Modal Header */}
        <div
          style={{
            background: "color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 94%, transparent)",
            borderColor: "var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.06))",
          }}
          className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-4 py-3"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 id={titleId} className="truncate text-[14px] font-semibold tracking-tight text-[var(--dg-fg,#f1f5f9)]">
                {title}
              </h3>
              {statusBadge ? (
                <span className="rounded-full border border-[color-mix(in_srgb,var(--dg-accent,#38bdf8)_35%,transparent)] bg-[color-mix(in_srgb,var(--dg-accent,#38bdf8)_12%,transparent)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--dg-accent,#38bdf8)]">
                  {statusBadge}
                </span>
              ) : null}
            </div>
            {subtitle ? (
              <div className="mt-0.5 truncate font-mono text-[11px] text-[var(--dg-fg-dim,#94a3b8)]">
                {subtitle}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {childWindowActions.map((act) => (
              <button
                key={act.id}
                type="button"
                data-spawn-child-window="true"
                onClick={act.onClick}
                className="inline-flex items-center gap-1 rounded-[var(--dg-radius-sm,8px)] border border-[color-mix(in_srgb,var(--dg-accent,#38bdf8)_38%,transparent)] bg-[color-mix(in_srgb,var(--dg-accent,#38bdf8)_12%,transparent)] px-2.5 py-1 font-mono text-[10.5px] font-medium text-[var(--dg-accent,#38bdf8)] transition-colors duration-[140ms] hover:bg-[color-mix(in_srgb,var(--dg-accent,#38bdf8)_22%,transparent)]"
              >
                <ArrowUpRight className="h-3 w-3" />
                <span>{act.label}</span>
              </button>
            ))}

            {childWindowActions.length > 0 && hasSecondaryActions ? (
              <span className="mx-0.5 h-4 w-px bg-white/10" aria-hidden="true" />
            ) : null}

            {onEdit ? (
              <button
                type="button"
                data-drill-edit="true"
                onClick={onEdit}
                className="inline-flex items-center gap-1 rounded-[var(--dg-radius-sm,8px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-elevated,#141824)]/70 px-2.5 py-1 font-mono text-[10.5px] text-[var(--dg-fg,#f1f5f9)] transition-colors duration-[140ms] hover:border-[var(--dg-glass-border-hover,rgba(255,255,255,0.18))] hover:text-[var(--dg-accent,#38bdf8)]"
              >
                <Pencil className="h-3 w-3" />
                <span>Edit</span>
              </button>
            ) : null}

            {onRemove ? (
              <button
                type="button"
                data-drill-remove="true"
                onClick={onRemove}
                className="inline-flex items-center gap-1 rounded-[var(--dg-radius-sm,8px)] border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 font-mono text-[10.5px] text-rose-300 transition-colors duration-[140ms] hover:bg-rose-500/20"
              >
                <Trash2 className="h-3 w-3" />
                <span>Remove</span>
              </button>
            ) : null}

            <button
              type="button"
              data-drill-close="true"
              onClick={onClose}
              title="Close (Esc)"
              aria-label="Close drill-down"
              className="ml-0.5 inline-flex h-7 w-7 items-center justify-center rounded-[var(--dg-radius-sm,8px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-elevated,#141824)]/60 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-[var(--dg-glass-border-hover,rgba(255,255,255,0.18))] hover:text-[var(--dg-fg,#f1f5f9)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {metadata.length > 0 ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {metadata.map((m) => (
                <div
                  key={m.label}
                  style={{
                    background: "color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 90%, transparent)",
                    borderColor: "var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.06))",
                    borderRadius: "var(--dg-radius-md, 12px)",
                  }}
                  className="border px-3 py-2.5"
                >
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--dg-muted,#7b8ba1)]">
                    {m.label}
                  </div>
                  <div
                    className={`mt-1 break-words text-[12.5px] text-[var(--dg-fg,#f1f5f9)] ${
                      m.mono ? "font-mono text-[11.5px]" : ""
                    }`}
                  >
                    {m.value || "—"}
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {description ? (
            <div
              style={{
                background: "color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 90%, transparent)",
                borderColor: "var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.06))",
                borderRadius: "var(--dg-radius-md, 12px)",
              }}
              className="border p-3.5"
            >
              <div className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--dg-muted,#7b8ba1)]">
                Summary
              </div>
              <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-[var(--dg-fg,#f1f5f9)]/90">
                {description}
              </p>
            </div>
          ) : null}

          {children}

          {subItems !== undefined ? (
            <div
              style={{
                background: "color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 90%, transparent)",
                borderColor: "var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.06))",
                borderRadius: "var(--dg-radius-md, 12px)",
              }}
              className="border p-3.5"
            >
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--dg-fg-dim,#94a3b8)]">
                  {subItemsTitle} <span className="dg-tabular">({subItems.length})</span>
                </div>
                {onAddSubItem ? (
                  <button
                    type="button"
                    data-drill-add-subitem="true"
                    onClick={onAddSubItem}
                    className="inline-flex items-center gap-1 rounded-[var(--dg-radius-sm,8px)] border border-[color-mix(in_srgb,var(--dg-accent,#38bdf8)_38%,transparent)] bg-[color-mix(in_srgb,var(--dg-accent,#38bdf8)_12%,transparent)] px-2.5 py-1 font-mono text-[10.5px] font-medium text-[var(--dg-accent,#38bdf8)] transition-colors duration-[140ms] hover:bg-[color-mix(in_srgb,var(--dg-accent,#38bdf8)_22%,transparent)]"
                  >
                    <Plus className="h-3 w-3" />
                    <span>{addSubItemLabel}</span>
                  </button>
                ) : null}
              </div>
              {subItems.length === 0 ? (
                <div className="rounded-[var(--dg-radius-sm,8px)] border border-dashed border-[var(--dg-glass-border,rgba(255,255,255,0.09))] px-3 py-4 text-center font-mono text-[11px] text-[var(--dg-muted,#7b8ba1)]">
                  No nested items yet.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {subItems.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        background: "color-mix(in srgb, var(--dg-bg-elevated, #141824) 68%, transparent)",
                        borderColor: "var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.06))",
                        borderRadius: "var(--dg-radius-sm, 8px)",
                      }}
                      className="flex items-start justify-between gap-2 border px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[12.5px] font-medium text-[var(--dg-fg,#f1f5f9)]">{item.title}</span>
                          {item.badge ? (
                            <span className="rounded-[var(--dg-radius-xs,6px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-surface,#0c0e13)] px-1.5 py-0.5 font-mono text-[9.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                              {item.badge}
                            </span>
                          ) : null}
                        </div>
                        {item.subtitle ? (
                          <div className="mt-0.5 whitespace-pre-wrap font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                            {item.subtitle}
                          </div>
                        ) : null}
                      </div>
                      {item.onRemove ? (
                        <button
                          type="button"
                          onClick={item.onRemove}
                          title={`Remove ${item.title}`}
                          aria-label={`Remove ${item.title}`}
                          className="shrink-0 rounded-[var(--dg-radius-xs,6px)] border border-rose-500/25 bg-rose-500/10 p-1 text-rose-300 transition-colors duration-[140ms] hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}

interface OsSmallActionModalProps {
  open: boolean
  title: string
  subtitle?: string
  onClose: () => void
  children: React.ReactNode
}

export function OsSmallActionModal({
  open,
  title,
  subtitle,
  onClose,
  children,
}: OsSmallActionModalProps) {
  const titleId = useId()
  const cardRef = useRef<HTMLDivElement | null>(null)
  const prevFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    prevFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    cardRef.current?.focus({ preventScroll: true })
    return () => {
      prevFocusRef.current?.focus?.({ preventScroll: true })
      prevFocusRef.current = null
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener("keydown", handleKey, true)
    const unregisterGesture = registerGestureDismissHandler(`os-action-modal:${titleId}`, 90, () => {
      onClose()
      return true
    })
    return () => {
      window.removeEventListener("keydown", handleKey, true)
      unregisterGesture()
    }
  }, [open, onClose, titleId])

  if (!open) return null

  return (
    <div
      data-action-modal="true"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="dg-modal-backdrop absolute inset-0 z-[65] flex items-center justify-center bg-[#04060a]/68 p-3 backdrop-blur-sm"
    >
      <div
        ref={cardRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "color-mix(in srgb, var(--dg-bg-surface, #0c0e13) 96%, transparent)",
          borderColor: "var(--dg-glass-border, rgba(255, 255, 255, 0.10))",
          boxShadow: "var(--dg-shadow-popover, inset 0 1px 0 rgba(255,255,255,0.08), 0 20px 60px rgba(0,0,0,0.85))",
          borderRadius: "var(--dg-radius-md, 12px)",
        }}
        className="dg-modal-surface relative w-full max-w-md overflow-hidden border outline-none"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px"
          style={{
            background:
              "radial-gradient(55% 100% at 50% 0%, color-mix(in srgb, var(--dg-accent, #38bdf8) 50%, transparent), transparent 100%)",
          }}
        />
        <div
          style={{
            background: "color-mix(in srgb, var(--dg-bg-elevated, #141824) 75%, transparent)",
            borderColor: "var(--dg-glass-border-subtle, rgba(255, 255, 255, 0.06))",
          }}
          className="flex items-center justify-between gap-2 border-b px-4 py-2.5"
        >
          <div className="min-w-0">
            <h4 id={titleId} className="truncate text-[13px] font-semibold text-[var(--dg-fg,#f1f5f9)]">
              {title}
            </h4>
            {subtitle ? (
              <div className="mt-0.5 truncate font-mono text-[10.5px] text-[var(--dg-fg-dim,#94a3b8)]">
                {subtitle}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            title="Close (Esc)"
            aria-label="Close modal"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--dg-radius-sm,8px)] border border-[var(--dg-glass-border,rgba(255,255,255,0.09))] bg-[var(--dg-bg-surface,#0c0e13)]/80 text-[var(--dg-fg-dim,#94a3b8)] transition-colors duration-[140ms] hover:border-[var(--dg-glass-border-hover,rgba(255,255,255,0.18))] hover:text-[var(--dg-fg,#f1f5f9)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  )
}
