'use client'

import { Download, ChevronDown, Plus } from 'lucide-react'

export default function ReportsHeaderActions() {
  const onNewIncident = () => {
    window.dispatchEvent(new Event('open-incident-dialog'))
  }


  // only placeholder to mirror it from the main site
  const onExport = () => {
    // Frontend placeholder
    alert('HAH! 67')
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onNewIncident}
        className="inline-flex items-center gap-2 rounded-xl bg-orange-700 hover:bg-orange-900 px-4 py-2 text-sm font-medium"
      >
        <Plus size={16} />
        <span>New Incident Report</span>
      </button>
      <button
        type="button"
        onClick={onExport}
        className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 px-4 py-2 text-sm"
      >
        <Download size={16} />
        <span>Export Report</span>
        <ChevronDown size={14} className="opacity-70" />
      </button>
    </div>
  )
}