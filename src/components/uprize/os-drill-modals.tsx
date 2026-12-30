"use client"

import React, { useEffect } from "react"
import { ArrowUpRight, Pencil, Plus, Trash2, X } from "lucide-react"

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
  useEffect(() => {
    if (!open || hasNestedModal) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [open, hasNestedModal, onClose])

  if (!open) return null

  return (
    <div
      data-drilldown-modal="true"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="absolute inset-2 sm:inset-4 z-[45] flex flex-col overflow-hidden rounded-xl border border-[#38BDF8]/30 bg-[#07080B]/95 shadow-[0_24px_80px_rgba(0,0,0,0.85)] backdrop-blur-xl"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#1E2330] bg-[#0C0E14] px-4 py-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-[13px] font-semibold text-[#E4E8F0]">{title}</h3>
            {statusBadge ? (
              <span className="rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                {statusBadge}
              </span>
            ) : null}
          </div>
          {subtitle ? <div className="truncate font-mono text-[10px] text-slate-400">{subtitle}</div> : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {childWindowActions.map((act) => (
            <button
              key={act.id}
              type="button"
              data-spawn-child-window="true"
              onClick={act.onClick}
              className="inline-flex items-center gap-1 rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2.5 py-1 font-mono text-[10px] text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/20"
            >
              <ArrowUpRight className="h-3 w-3" />
              <span>{act.label}</span>
            </button>
          ))}
          {onEdit ? (
            <button
              type="button"
              data-drill-edit="true"
              onClick={onEdit}
              className="inline-flex items-center gap-1 rounded-lg border border-[#1E2330] bg-[#11141B] px-2.5 py-1 font-mono text-[10px] text-[#E4E8F0] transition-colors hover:border-[#38BDF8]/40 hover:text-[#38BDF8]"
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
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 font-mono text-[10px] text-rose-300 transition-colors hover:bg-rose-500/20"
            >
              <Trash2 className="h-3 w-3" />
              <span>Remove</span>
            </button>
          ) : null}
          <button
            type="button"
            data-drill-close="true"
            onClick={onClose}
            aria-label="Close drill-down"
            className="inline-flex items-center gap-1 rounded-lg border border-[#1E2330] bg-[#11141B] px-2 py-1 font-mono text-[10px] text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {metadata.length > 0 ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {metadata.map((m) => (
              <div key={m.label} className="rounded-lg border border-[#1E2330] bg-[#0C0E14] px-3 py-2">
                <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-slate-500">{m.label}</div>
                <div className={`mt-0.5 break-words text-[12px] text-[#E4E8F0] ${m.mono ? "font-mono text-[11px]" : ""}`}>
                  {m.value || "—"}
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {description ? (
          <div className="rounded-lg border border-[#1E2330] bg-[#0C0E14] p-3">
            <div className="mb-1 font-mono text-[9px] uppercase tracking-[0.14em] text-slate-500">Summary / Payload</div>
            <p className="whitespace-pre-wrap text-[12px] leading-relaxed text-slate-200">{description}</p>
          </div>
        ) : null}

        {children}

        {subItems !== undefined ? (
          <div className="rounded-lg border border-[#1E2330] bg-[#0C0E14] p-3">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400">
                {subItemsTitle} ({subItems.length})
              </div>
              {onAddSubItem ? (
                <button
                  type="button"
                  data-drill-add-subitem="true"
                  onClick={onAddSubItem}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2.5 py-1 font-mono text-[10px] text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/20"
                >
                  <Plus className="h-3 w-3" />
                  <span>{addSubItemLabel}</span>
                </button>
              ) : null}
            </div>
            {subItems.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#1E2330] px-3 py-4 text-center font-mono text-[11px] text-slate-500">
                No nested items yet.
              </div>
            ) : (
              <div className="space-y-1.5">
                {subItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-2 rounded-lg border border-[#1E2330] bg-[#11141B] px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[12px] font-medium text-[#E4E8F0]">{item.title}</span>
                        {item.badge ? (
                          <span className="rounded border border-[#1E2330] bg-[#0C0E14] px-1.5 py-0.5 font-mono text-[9px] text-slate-300">
                            {item.badge}
                          </span>
                        ) : null}
                      </div>
                      {item.subtitle ? (
                        <div className="mt-0.5 whitespace-pre-wrap font-mono text-[10px] text-slate-400">
                          {item.subtitle}
                        </div>
                      ) : null}
                    </div>
                    {item.onRemove ? (
                      <button
                        type="button"
                        onClick={item.onRemove}
                        aria-label={`Remove ${item.title}`}
                        className="shrink-0 rounded border border-rose-500/25 bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/20"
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
  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener("keydown", handleKey, true)
    return () => window.removeEventListener("keydown", handleKey, true)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      data-action-modal="true"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="absolute inset-0 z-[65] flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-xl border border-[#38BDF8]/35 bg-[#0C0E14] shadow-[0_20px_60px_rgba(0,0,0,0.85)]"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#1E2330] bg-[#11141B] px-3.5 py-2.5">
          <div className="min-w-0">
            <h4 className="truncate text-[12px] font-semibold text-[#E4E8F0]">{title}</h4>
            {subtitle ? <div className="truncate font-mono text-[10px] text-slate-400">{subtitle}</div> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg border border-[#1E2330] bg-[#0C0E14] p-1 text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto p-3.5">{children}</div>
      </div>
    </div>
  )
}
