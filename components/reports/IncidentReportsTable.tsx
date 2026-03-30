'use client'

import { Edit2, FileText, MoreHorizontal, Printer, Trash2, ChevronDown, Ticket } from 'lucide-react'
import { useState, useRef, useEffect } from 'react'
import ConfirmDialog from '@/components/ui/ConfirmDialog'

type DamagedItem = {
  item_id: string
  item_name: string
  control_id: string
  quantity: number
  damage_notes: string
}

type IncidentReport = {
  id: string
  dateTime: string
  location: string
  description: string
  damagedItems?: DamagedItem[]
  damageCount: number
  injuryDetails?: string
  reportedBy?: string
  status?: string
}

type PrintMode = 'incident-report' | 'incident-ticket' | 'both'

type Props = {
  items?: IncidentReport[]
  onStatusChange?: (id: string, status: 'Pending' | 'Approved' | 'Rejected' | 'Resolved') => Promise<void> | void
  onEdit?: (report: IncidentReport) => void
  onDelete?: (id: string) => Promise<void> | void
  onPrint?: (report: IncidentReport, mode: PrintMode) => void
  canChangeStatus?: boolean
}

export default function IncidentReportsTable({
  items = [],
  onStatusChange,
  onEdit,
  onDelete,
  onPrint,
  canChangeStatus = true,
}: Props) {
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Approved' | 'Rejected' | 'Resolved'>('All')
  const [sortBy, setSortBy] = useState<'recent' | 'oldest'>('recent')
  const [openSortDropdown, setOpenSortDropdown] = useState(false)
  const [openStatusDropdown, setOpenStatusDropdown] = useState(false)
  const [openStatusDropdownId, setOpenStatusDropdownId] = useState<string | null>(null)
  const [printTargetReport, setPrintTargetReport] = useState<IncidentReport | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const sortDropdownRef = useRef<HTMLDivElement>(null)
  const statusDropdownRef = useRef<HTMLDivElement>(null)
  const statusDropdownRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const menuRefs = useRef<Map<string, HTMLDivElement>>(new Map())

  const itemsPerPage = 8

  const tableGridCols = 'grid-cols-[1.3fr_1.1fr_2.2fr_1fr_1fr_170px_44px]'

  const statusOptions: Array<'Pending' | 'Approved' | 'Rejected' | 'Resolved'> = ['Pending', 'Approved', 'Rejected', 'Resolved']

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(event.target as Node)) {
        setOpenSortDropdown(false)
      }
      if (statusDropdownRef.current && !statusDropdownRef.current.contains(event.target as Node)) {
        setOpenStatusDropdown(false)
      }
      // Check status dropdowns in rows
      if (openStatusDropdownId) {
        const dropdownElement = statusDropdownRefs.current.get(openStatusDropdownId)
        if (dropdownElement && !dropdownElement.contains(event.target as Node)) {
          setOpenStatusDropdownId(null)
        }
      }
      // Check action menus in rows
      if (openMenu) {
        const menuElement = menuRefs.current.get(openMenu)
        if (menuElement && !menuElement.contains(event.target as Node)) {
          setOpenMenu(null)
        }
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [openStatusDropdownId, openMenu])

  // Filter items based on selected status
  let filteredItems = statusFilter === 'All' 
    ? items 
    : items.filter(item => item.status === statusFilter)

  // Sort items based on selected sort option
  if (sortBy === 'recent') {
    filteredItems = [...filteredItems].sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime())
  } else {
    filteredItems = [...filteredItems].sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime())
  }

  // Pagination calculations
  const totalItems = filteredItems.length
  const totalPages = Math.ceil(totalItems / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems)
  const paginatedItems = filteredItems.slice(startIndex, endIndex)

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [statusFilter, sortBy])

  const formatDate = (dateString: string) => {
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    } catch {
      return dateString
    }
  }

  const getSubjectItem = (report: IncidentReport) => {
    if (report.damagedItems && report.damagedItems.length > 0) {
      const firstItem = report.damagedItems[0]
      if (report.damagedItems.length === 1) return firstItem.item_name
      return `${firstItem.item_name} +${report.damagedItems.length - 1} more`
    }

    if (report.damageCount > 0) return 'Damaged Equipment'
    return 'Injury'
  }

  const getStatusClasses = (status: string) => {
    const normalized = status.toLowerCase()
    if (normalized === 'approved') return 'bg-green-500/10 text-green-300/70'
    if (normalized === 'rejected') return 'bg-red-500/10 text-red-300/70'
    if (normalized === 'resolved') return 'bg-blue-500/10 text-blue-300/70'
    return 'bg-white/10 text-white/70'
  }

  const handleStatusChange = async (id: string, status: 'Pending' | 'Approved' | 'Rejected' | 'Resolved') => {
    if (!onStatusChange) return

    try {
      setUpdatingId(id)
      await onStatusChange(id, status)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update status'
      alert(message)
    } finally {
      setUpdatingId(null)
    }
  }

  const handleDelete = async (id: string) => {
    if (!onDelete) return
    
    // Close menu first to prevent UI issues
    setOpenMenu(null)
    
    // Show custom confirmation dialog
    setConfirmDeleteId(id)
  }

  const handleConfirmDelete = async () => {
    if (!confirmDeleteId || !onDelete) return

    try {
      setDeletingId(confirmDeleteId)
      setConfirmDeleteId(null)
      await onDelete(confirmDeleteId)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete report'
      console.error('Delete error:', error)
      alert(message)
    } finally {
      setDeletingId(null)
    }
  }

  const handleCancelDelete = () => {
    setConfirmDeleteId(null)
  }

  const handleOpenPrintDialog = (report: IncidentReport) => {
    setPrintTargetReport(report)
    setOpenMenu(null)
  }

  const handleClosePrintDialog = () => {
    setPrintTargetReport(null)
  }

  const handlePrintSelection = (mode: PrintMode) => {
    if (!printTargetReport) return

    const normalizedStatus = String(printTargetReport.status || '').toLowerCase()
    const canPrintTicket = normalizedStatus === 'approved' || normalizedStatus === 'resolved'
    if ((mode === 'incident-ticket' || mode === 'both') && !canPrintTicket) {
      alert('Ticket printing is available only for approved or resolved incident reports.')
      return
    }

    onPrint?.(printTargetReport, mode)
    setPrintTargetReport(null)
  }

  return (
    <div className="overflow-visible">
      {/* Head */}
      <div className={`hidden lg:grid ${tableGridCols} items-center gap-3 border-b border-white/10 px-5 py-4 text-[11px] font-medium uppercase tracking-[0.08em] text-white/55`}>
        {/* Sort Dropdown */}
        <div ref={sortDropdownRef} className="relative min-w-0">
          <button
            onClick={() => setOpenSortDropdown(!openSortDropdown)}
            className="flex w-full items-center justify-between gap-2 text-left text-white/60 hover:text-white transition-colors"
          >
            <span className="min-w-0 truncate whitespace-nowrap">DATE: {sortBy === 'recent' ? 'MOST RECENT' : 'OLDEST'}</span>
            <ChevronDown size={14} className="shrink-0" />
          </button>
          {openSortDropdown && (
            <div className="absolute top-full left-0 mt-1 bg-slate-900 border border-white/10 rounded-md overflow-hidden z-50">
              <button
                onClick={() => {
                  setSortBy('recent')
                  setOpenSortDropdown(false)
                }}
                className="w-full text-left px-4 py-2 text-xs text-white hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                MOST RECENT
              </button>
              <button
                onClick={() => {
                  setSortBy('oldest')
                  setOpenSortDropdown(false)
                }}
                className="w-full text-left px-4 py-2 text-xs text-white hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                OLDEST FIRST
              </button>
            </div>
          )}
        </div>
        <div className="min-w-0">Subject/Item</div>
        <div className="min-w-0">Description of Incident</div>
        <div className="min-w-0">Location</div>
        <div className="min-w-0">Reported By</div>
        {/* Status Dropdown */}
        <div ref={statusDropdownRef} className="relative min-w-0">
          <button
            onClick={() => setOpenStatusDropdown(!openStatusDropdown)}
            className="flex w-full items-center justify-between gap-2 text-left text-white/60 hover:text-white transition-colors"
          >
            <span className="min-w-0 truncate whitespace-nowrap">STATUS: {statusFilter.toUpperCase()}</span>
            <ChevronDown size={14} className="shrink-0" />
          </button>
          {openStatusDropdown && (
            <div className="absolute top-full left-0 mt-1 bg-slate-900 border border-white/10 rounded-md overflow-hidden z-50">
              <button
                onClick={() => {
                  setStatusFilter('All')
                  setOpenStatusDropdown(false)
                }}
                className="w-full text-left px-4 py-2 text-xs text-white hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                ALL
              </button>
              <button
                onClick={() => {
                  setStatusFilter('Pending')
                  setOpenStatusDropdown(false)
                }}
                className="w-full text-left px-4 py-2 text-xs text-white hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                PENDING
              </button>
              <button
                onClick={() => {
                  setStatusFilter('Approved')
                  setOpenStatusDropdown(false)
                }}
                className="w-full text-left px-4 py-2 text-xs text-white hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                APPROVED
              </button>
              <button
                onClick={() => {
                  setStatusFilter('Rejected')
                  setOpenStatusDropdown(false)
                }}
                className="w-full text-left px-4 py-2 text-xs text-white hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                REJECTED
              </button>
              <button
                onClick={() => {
                  setStatusFilter('Resolved')
                  setOpenStatusDropdown(false)
                }}
                className="w-full text-left px-4 py-2 text-xs text-white hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                RESOLVED
              </button>
            </div>
          )}
        </div>
        <div className="text-right">Actions</div>
      </div>

      {/* Body */}
      {totalItems === 0 ? (
        <div className="px-5 py-12 text-center text-white/50 text-sm flex flex-col items-center gap-2">
          <FileText size={32} className="text-white/20" />
          <span>{statusFilter === 'All' ? 'No incident reports yet' : `No ${statusFilter.toLowerCase()} reports`}</span>
        </div>
      ) : (
        <div className="divide-y divide-white/10">
          {paginatedItems.map((row) => (
            <div key={row.id} className={`grid ${tableGridCols} gap-3 px-5 py-4 items-center`}>
              <div className="min-w-0 text-white/80 text-sm truncate" title={formatDate(row.dateTime)}>
                {formatDate(row.dateTime)}
              </div>
              <div className="min-w-0 text-white/80 text-sm truncate" title={getSubjectItem(row)}>
                {getSubjectItem(row)}
              </div>
              <div className="min-w-0 text-white/70 text-sm">
                <p className="truncate" title={row.description}>
                  {row.description || '—'}
                </p>
              </div>
              <div className="min-w-0 text-white/80 text-sm truncate" title={row.location}>
                {row.location}
              </div>
              <div className="min-w-0 text-white/80 text-sm truncate" title={row.reportedBy || '—'}>
                {row.reportedBy || '—'}
              </div>
              <div
                ref={(el) => {
                  if (el) statusDropdownRefs.current.set(row.id, el)
                  else statusDropdownRefs.current.delete(row.id)
                }}
                className="relative"
              >
                <button
                  onClick={() => {
                    if (!canChangeStatus) return
                    setOpenStatusDropdownId(openStatusDropdownId === row.id ? null : row.id)
                  }}
                  disabled={updatingId === row.id || !canChangeStatus}
                  title={!canChangeStatus ? 'Only admin can change report status' : undefined}
                  className={`h-8 w-full rounded-md border border-white/10 px-2 py-1 text-xs font-medium outline-none focus:border-white/30 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-between ${getStatusClasses(row.status || 'Pending')}`}
                >
                  <span>{row.status || 'Pending'}</span>
                  <ChevronDown size={14} />
                </button>
                {openStatusDropdownId === row.id && canChangeStatus && (
                  <div className="absolute top-full left-0 mt-1 bg-slate-900 border border-white/10 rounded-md overflow-hidden z-50 min-w-full">
                    {statusOptions.map((status) => (
                      <button
                        key={status}
                        onClick={() => {
                          handleStatusChange(row.id, status)
                          setOpenStatusDropdownId(null)
                        }}
                        className="w-full text-left px-3 py-2 text-xs text-white hover:bg-white/10 transition-colors whitespace-nowrap"
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div
                ref={(el) => {
                  if (el) menuRefs.current.set(row.id, el)
                  else menuRefs.current.delete(row.id)
                }}
                className="flex justify-end relative"
              >
                <button
                  onClick={() => {
                    const nextOpenState = openMenu === row.id ? null : row.id
                    setOpenMenu(nextOpenState)
                  }}
                  className="h-8 w-8 rounded-md bg-white/5 hover:bg-white/10 p-0 inline-flex items-center justify-center"
                >
                  <MoreHorizontal size={16} />
                </button>

                {openMenu === row.id && (
                  <div className="absolute right-0 top-full mt-1 z-100 rounded-lg bg-slate-900 border border-white/20 shadow-xl min-w-36">
                    <button
                      onClick={() => {
                        onEdit?.(row)
                        setOpenMenu(null)
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs text-white/90 hover:bg-white/10 rounded-t-lg"
                    >
                      <Edit2 size={14} />
                      Edit
                    </button>
                    <button
                      onClick={() => {
                        handleOpenPrintDialog(row)
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs text-white/90 hover:bg-white/10"
                    >
                      <Printer size={14} />
                      Print...
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDelete(row.id)
                      }}
                      disabled={deletingId === row.id}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 rounded-b-lg disabled:opacity-50"
                    >
                      <Trash2 size={14} />
                      {deletingId === row.id ? 'Deleting...' : 'Delete'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Footer / Pagination */}
      <div className="flex items-center justify-between border-t border-white/10 px-5 py-3 text-xs text-white/60">
        <div>Showing {totalItems === 0 ? '0' : startIndex + 1}–{endIndex} of {totalItems} reports</div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setCurrentPage(prev => prev - 1)}
            disabled={currentPage === 1}
            className="rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>
          <span className="px-2">Page {currentPage} of {totalPages || 1}</span>
          <button 
            onClick={() => setCurrentPage(prev => prev + 1)}
            disabled={currentPage >= totalPages}
            className="rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        open={confirmDeleteId !== null}
        title="Delete Incident Report"
        message="Are you sure you want to delete this incident report? This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
      />

      {printTargetReport && (
        <div className="fixed inset-0 z-200 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={handleClosePrintDialog}
          />

          <div className="relative z-10 w-full max-w-sm rounded-2xl border border-white/10 bg-black p-6 shadow-2xl">
            <div className="flex flex-col items-center text-center">
              <div className="mb-4">
                <div className="rounded-full bg-blue-500/20 p-3">
                  <Printer size={32} className="text-blue-300" strokeWidth={1.5} />
                </div>
              </div>

              <h3 className="mb-2 text-xl font-bold text-white">Select Print Option</h3>
              <p className="mb-6 text-sm leading-relaxed text-white/60">
                Choose what to print for this incident report.
              </p>

              {!['approved', 'resolved'].includes(String(printTargetReport.status || '').toLowerCase()) && (
                <div className="mb-4 w-full rounded-lg border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-left text-xs text-amber-200">
                  Ticket printing is available only after this report is approved or resolved.
                </div>
              )}

              <div className="w-full space-y-2">
                <button
                  onClick={() => handlePrintSelection('incident-report')}
                  className="flex w-full items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/10"
                >
                  <FileText size={16} className="text-white/80" />
                  Print Full Incident Report
                </button>
                {['approved', 'resolved'].includes(String(printTargetReport.status || '').toLowerCase()) && (
                  <>
                    <button
                      onClick={() => handlePrintSelection('incident-ticket')}
                      className="flex w-full items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/10"
                    >
                      <Ticket size={16} className="text-white/80" />
                      Print Incident Ticket Only
                    </button>
                    <button
                      onClick={() => handlePrintSelection('both')}
                      className="flex w-full items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/10"
                    >
                      <Printer size={16} />
                      Print Both (Report + Ticket)
                    </button>
                  </>
                )}
                <button
                  onClick={handleClosePrintDialog}
                  className="mt-2 w-full rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/10"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
