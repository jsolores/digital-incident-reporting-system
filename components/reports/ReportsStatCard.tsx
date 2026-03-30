'use client'

import { twMerge } from 'tailwind-merge'
import React from 'react'

export default function ReportsStatCard({
  icon,
  value,
  label,
  subtext,
  tone, // 'success' | 'info' | 'danger'
}: {
  icon?: React.ReactNode
  value: number | string
  label: string
  subtext?: string
  tone?: 'success' | 'info' | 'danger'
}) {
  const chipTone =
    tone === 'success'
      ? 'bg-emerald-400/15 ring-emerald-300/25 text-emerald-100'
      : tone === 'danger'
      ? 'bg-rose-400/15 ring-rose-300/25 text-rose-100'
      : tone === 'info'
      ? 'bg-sky-400/15 ring-sky-300/25 text-sky-100'
      : 'bg-blue-300/15 ring-blue-200/20 text-blue-50'

  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-blue-300/20 bg-linear-to-br from-black-600/35 via-black-700/30 to-black-700/35 px-4 py-3">
      <div className="min-w-0">
        <div className="text-[11px] font-medium uppercase tracking-wide text-blue-100/75">{label}</div>
        <div className="mt-1 text-2xl font-bold leading-none text-white">{value}</div>
        {subtext && <div className="mt-1 text-xs text-blue-100/70">{subtext}</div>}
      </div>

      {icon && (
        <div
          className={twMerge(
            'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1',
            chipTone
          )}
        >
          <span className="scale-90">{icon}</span>
        </div>
      )}
    </div>
  )
}