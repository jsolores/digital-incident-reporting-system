'use client'

import { useEffect, useState } from 'react'
import { AlertOctagon, FileText, Search } from 'lucide-react'
import BrokenItemsTable from './BrokenItemsTable'
import IncidentReportsTable from './IncidentReportsTable'
import IncidentReportDialog from './IncidentReportDialog'
import {
  addIncidentReport,
  deleteIncidentReport,
  getIncidentReports,
  updateIncidentReport,
  updateIncidentReportStatus,
} from '@/lib/actions/incidentReports'
import { getBrokenItems, deleteBrokenItemsByIncidentId, addBrokenItem } from '@/lib/actions/brokenItems'

type TabType = 'damaged' | 'incidents'
type PrintMode = 'incident-report' | 'incident-ticket' | 'both'
type AccessMode = 'admin' | 'personnel'

interface ReportsTabProps {
  onBrokenItemsUpdate?: (count: number) => void
}

export default function ReportsTab({ onBrokenItemsUpdate }: ReportsTabProps) {
  const [activeTab, setActiveTab] = useState<TabType>('damaged')
  const [incidentReports, setIncidentReports] = useState<any[]>([])
  const [brokenItems, setBrokenItems] = useState<any[]>([])
  const [openIncidentDialog, setOpenIncidentDialog] = useState(false)
  const [editingReport, setEditingReport] = useState<any | null>(null)
  const [incidentSearch, setIncidentSearch] = useState('')
  const [accessMode, setAccessMode] = useState<AccessMode>('admin')

  const resolveAccessMode = (): AccessMode => {
    const storedMode = window.localStorage.getItem('cdm_access_mode')
    if (storedMode === 'admin' || storedMode === 'personnel') {
      return storedMode
    }

    const cookieMode = document.cookie
      .split('; ')
      .find((entry) => entry.startsWith('cdm_access_mode='))
      ?.split('=')[1]

    if (cookieMode === 'admin' || cookieMode === 'personnel') {
      return cookieMode
    }

    return 'admin'
  }

  useEffect(() => {
    const syncAccessMode = () => {
      setAccessMode(resolveAccessMode())
    }

    syncAccessMode()
    window.addEventListener('storage', syncAccessMode)
    window.addEventListener('cdm-access-mode-change', syncAccessMode as EventListener)

    return () => {
      window.removeEventListener('storage', syncAccessMode)
      window.removeEventListener('cdm-access-mode-change', syncAccessMode as EventListener)
    }
  }, [])

  const loadIncidentReports = async () => {
    try {
      const reports = await getIncidentReports()
      setIncidentReports(
        reports.map((report) => ({
          id: report.id,
          name: report.name || '',
          studentNo: report.student_no || '',
          courseCode: report.course_code || '',
          instructor: report.instructor || '',
          designation: report.designation || '',
          dateTime: report.date_time,
          location: report.location,
          contactDetail: report.contact_detail || '',
          witness: report.witness || '',
          description: report.description,
          injuryDetails: report.injury_details || '',
          emergencyPersonnel: report.emergency_personnel || '',
          emergencyResponse: report.emergency_response || '',
          damagedItems: (report.damaged_items || []).map((item: any) => ({
            item_id: item.inventory_id || item.item_id || '',
            item_name: item.item_name || '',
            control_id: item.control_id || '',
            quantity: item.quantity || 0,
            damage_notes: item.damage_notes || item.remarks || ''
          })),
          damageCount: report.damage_count || 0,
          reportedBy: report.reported_by || '—',
          status: report.status === 'In Review' ? 'Approved' : (report.status || 'Pending'),
        }))
      )
    } catch (error) {
      console.error('Failed to load incident reports:', error)
      setIncidentReports([])
    }
  }

  const loadBrokenItems = async () => {
    try {
      const items = await getBrokenItems()
      setBrokenItems(items)
    } catch (error) {
      console.error('Failed to load broken items:', error)
      setBrokenItems([])
    }
  }

  useEffect(() => {
    loadIncidentReports()
    loadBrokenItems()

    const handleCreated = () => {
      void Promise.all([loadIncidentReports(), loadBrokenItems()])
    }

    const handleOpenDialog = () => {
      setEditingReport(null)
      setOpenIncidentDialog(true)
    }

    window.addEventListener('incident-report-created', handleCreated)
    window.addEventListener('open-incident-dialog', handleOpenDialog)
    return () => {
      window.removeEventListener('incident-report-created', handleCreated)
      window.removeEventListener('open-incident-dialog', handleOpenDialog)
    }
  }, [])

  // Update parent component with broken items count
  useEffect(() => {
    if (onBrokenItemsUpdate) {
      onBrokenItemsUpdate(brokenItems.length)
    }
  }, [brokenItems, onBrokenItemsUpdate])

  const handleIncidentStatusChange = async (
    id: string,
    status: 'Pending' | 'Approved' | 'Rejected' | 'Resolved'
  ) => {
    if (accessMode !== 'admin') {
      alert('Only admins can change incident report status.')
      return
    }

    try {
      // Find the incident report to get its current status and damaged items
      const report = incidentReports.find(r => r.id === id)
      if (!report) {
        console.error('[ReportsTab] Report not found:', id)
        return
      }

      const previousStatus = report.status
      
      await updateIncidentReportStatus(id, status)
      
      // If status is Resolved, remove associated broken items
      if (status === 'Resolved') {
        await deleteBrokenItemsByIncidentId(id)
        await loadBrokenItems()
      }
      // If status changes away from Resolved, restore broken items
      else if (previousStatus === 'Resolved') {
        // Re-add broken items from the incident's damaged items
        if (report.damagedItems && report.damagedItems.length > 0) {
          for (const item of report.damagedItems) {
            try {
              await addBrokenItem({
                item_id: item.item_id,
                item_name: item.item_name,
                control_id: item.control_id,
                category: 'Equipment', // Default category
                quantity_broken: item.quantity,
                remarks: item.damage_notes || '',
                incident_report_id: id,
              })
            } catch (error) {
              console.error('[ReportsTab] Failed to restore broken item:', error)
            }
          }
          
          await loadBrokenItems()
        }
      }
      
      await loadIncidentReports()
    } catch (error) {
      console.error('[ReportsTab] Failed to update status:', error)
      const message = error instanceof Error ? error.message : 'Failed to update status'
      alert(message)
    }
  }

  const handleEditIncident = (report: any) => {
    setEditingReport(report)
    setOpenIncidentDialog(true)
  }

  const handleDeleteIncident = async (id: string) => {
    const previousIncidentReports = incidentReports
    const previousBrokenItems = brokenItems

    const nextIncidentReports = incidentReports.filter((report) => report.id !== id)
    const nextBrokenItems = brokenItems.filter((item) => item.incident_report_id !== id)

    setIncidentReports(nextIncidentReports)
    setBrokenItems(nextBrokenItems)

    try {
      await deleteIncidentReport(id)

      // Refresh in the background so delete UI returns immediately
      void Promise.all([loadIncidentReports(), loadBrokenItems()])
    } catch (error) {
      setIncidentReports(previousIncidentReports)
      setBrokenItems(previousBrokenItems)

      console.error('[ReportsTab] Failed to delete incident:', error)
      const message = error instanceof Error ? error.message : 'Failed to delete incident report'
      alert(message)
    }
  }

  const handlePrintIncident = (report: any, mode: PrintMode = 'both') => {
    const normalizedStatus = String(report?.status || '').toLowerCase()
    const canPrintTicket = normalizedStatus === 'approved' || normalizedStatus === 'resolved'
    if ((mode === 'incident-ticket' || mode === 'both') && !canPrintTicket) {
      alert('Ticket printing is available only for approved or resolved incident reports.')
      return
    }

    const printWindow = window.open('', '_blank', 'width=900,height=700')
    if (!printWindow) return
    const logoUrl = `${window.location.origin}/logo.png`

    const escapeHtml = (value: unknown) =>
      String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;')

    const formatDateTime = (value: string) => {
      if (!value) return '—'
      try {
        return new Date(value).toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      } catch {
        return value
      }
    }

    const formatDate = (value: string) => {
      if (!value) return '—'
      try {
        return new Date(value).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      } catch {
        return value
      }
    }

    const injuryDetailsValue = String(report.injuryDetails || '').trim()
    const hasInjury = Boolean(
      injuryDetailsValue && 
      injuryDetailsValue.toLowerCase() !== 'n/a'
    )
    const emergencyPersonnelValue = String(report.emergencyPersonnel || '').trim()
    const emergencyNotified = Boolean(
      emergencyPersonnelValue && 
      emergencyPersonnelValue.toLowerCase() !== 'n/a'
    )
    const damagedItemsText = report.damagedItems?.length
      ? report.damagedItems
          .map((item: any) => `${item.item_name} (#${item.control_id}) — Qty ${item.quantity}${item.damage_notes ? `, ${item.damage_notes}` : ''}`)
          .join('\n')
      : 'None'

    const descriptionBlock = [
      report.description || '',
      '',
      'Damaged Items/Equipment:',
      damagedItemsText,
    ]
      .join('\n')
      .trim()

    const primaryName = String(report.name || '').trim()
    const reportedByName = String(report.reportedBy || '').trim()
    const ticketStudentName =
      primaryName.split(/\s+/).length === 1 && reportedByName.split(/\s+/).length > 1
        ? reportedByName
        : (primaryName || reportedByName)

    const getTicketSequence = () => {
      if (!report?.id) return 1

      const sortedReports = [...incidentReports].sort((a, b) => {
        const timeA = new Date(a.dateTime || '').getTime()
        const timeB = new Date(b.dateTime || '').getTime()

        if (Number.isNaN(timeA) && Number.isNaN(timeB)) {
          return String(a.id || '').localeCompare(String(b.id || ''))
        }
        if (Number.isNaN(timeA)) return 1
        if (Number.isNaN(timeB)) return -1
        if (timeA !== timeB) return timeA - timeB

        return String(a.id || '').localeCompare(String(b.id || ''))
      })

      const index = sortedReports.findIndex((entry) => entry.id === report.id)
      return index >= 0 ? index + 1 : 1
    }

    const ticketYear = (() => {
      const timestamp = new Date(report.dateTime || '').getTime()
      if (Number.isNaN(timestamp)) return new Date().getFullYear()
      return new Date(timestamp).getFullYear()
    })()

    const ticketNumber = String(getTicketSequence()).padStart(5, '0')
    const ticketCode = `IR-${ticketYear}-${ticketNumber}`

    const documentTitle =
      mode === 'incident-report'
        ? 'Incident Report Form'
        : mode === 'incident-ticket'
          ? 'Incident Report Ticket'
          : 'Incident Report Form and Ticket'

    const incidentReportSection = `
            <div class="top">
              <div class="brand">
                <img src="${logoUrl}" alt="Colegio de Muntinlupa Logo" class="logo" />
                <div>
                  <div class="title-1">Colegio de Muntinlupa</div>
                  <div class="title-2">Incident Report Form</div>
                  <div class="title-3">Laboratory</div>
                </div>
              </div>

              <table class="meta">
                <tr><th class="head" colspan="3">Document Code</th></tr>
                <tr>
                  <th>Effective Date</th>
                  <th>Revision No.</th>
                  <th>Revision Date</th>
                </tr>
                <tr>
                  <td>&nbsp;</td>
                  <td>&nbsp;</td>
                  <td>&nbsp;</td>
                </tr>
              </table>
            </div>

            <table class="form">
              <tr>
                <td><span class="label">Name:</span> <span class="value">${escapeHtml(report.name || '')}</span></td>
                <td><span class="label">Designation:</span> <span class="value">${escapeHtml(report.designation || '')}</span></td>
              </tr>
              <tr>
                <td><span class="label">Student No./Employee No.:</span> <span class="value">${escapeHtml(report.studentNo || '')}</span></td>
                <td><span class="label">Date and Time:</span> <span class="value">${escapeHtml(formatDateTime(report.dateTime || ''))}</span></td>
              </tr>
              <tr>
                <td><span class="label">Course and Course Code:</span> <span class="value">${escapeHtml(report.courseCode || '')}</span></td>
                <td><span class="label">Location:</span> <span class="value">${escapeHtml(report.location || '')}</span></td>
              </tr>
              <tr>
                <td><span class="label">Instructor:</span> <span class="value">${escapeHtml(report.instructor || '')}</span></td>
                <td><span class="label">Contact Detail/s:</span> <span class="value">${escapeHtml(report.contactDetail || '')}</span></td>
              </tr>
              <tr>
                <td class="h-witness" colspan="2"><span class="label">Witness(es):</span> <span class="value">${escapeHtml(report.witness || '')}</span></td>
              </tr>

              <tr>
                <td class="h-desc" colspan="2">
                  <span class="label">Description of Incident:</span>
                  <div class="value">${escapeHtml(descriptionBlock)}</div>
                </td>
              </tr>

              <tr>
                <td class="h-injury" colspan="2">
                  <span class="label">Did the incident result in an injury? (Yes/No)</span>
                  <div class="value">${hasInjury ? 'Yes' : 'No'}</div>
                  <span class="label">Description of Injury:</span>
                  <div class="value">${escapeHtml(report.injuryDetails || '')}</div>
                </td>
              </tr>

              <tr>
                <td class="h-emergency" colspan="2">
                  <span class="label">Was an emergency personnel notified? (Yes/No)</span>
                  <div class="value">${emergencyNotified ? 'Yes' : 'No'}</div>
                  <span class="label">Name of personnel:</span>
                  <div class="value">${escapeHtml(report.emergencyPersonnel || '')}</div>
                  <span class="label">Date and Time:</span>
                  <div class="value">${escapeHtml(formatDateTime(report.dateTime || ''))}</div>
                </td>
              </tr>

              <tr>
                <td class="h-response" colspan="2">
                  <span class="label">Emergency Response Information:</span>
                  <div class="value">${escapeHtml(report.emergencyResponse || '')}</div>
                </td>
              </tr>
            </table>

            <div class="sign-row">
              <div>
                <div class="sign-label">Incident Reported by:</div>
                <div class="line"></div>
                <div class="small">${escapeHtml(report.reportedBy || '')}</div>
              </div>
              <div>
                <div class="sign-label">Witnessed by:</div>
                <div class="line"></div>
                <div class="small">${escapeHtml(report.witness || '')}</div>
              </div>
              <div>
                <div class="sign-label">Noted by:</div>
                <div class="line"></div>
                <div class="small">Engr. John Daniel Salbon</div>
                <div class="small" style="margin-top: 2px; color: #666;">Laboratory Head/Program Chair</div>
              </div>
            </div>

            <div class="sign-row" style="margin-top: 8px;">
              <div style="font-size: 10px;">
                <span style="font-weight: 700;">Date:</span> ${escapeHtml(formatDate(report.dateTime || ''))}
              </div>
              <div style="font-size: 10px;">
                <span style="font-weight: 700;">Date:</span> ${escapeHtml(formatDate(report.dateTime || ''))}
              </div>
              <div style="font-size: 10px;">
                <span style="font-weight: 700;">Date:</span> ${escapeHtml(formatDate(report.dateTime || ''))}
              </div>
            </div>
    `

    const ticketSection = `
            <div class="ticket-block" style="border: 1px solid #000; padding: 5mm; text-align: center; font-size: 10px;">
              <div style="font-size: 7px; color: #666; margin-bottom: 2px; text-transform: uppercase; letter-spacing: 0.4px;">Incident Report Ticket</div>
              <div style="font-size: 14px; font-weight: bold; font-family: monospace; margin-bottom: 4px; letter-spacing: 0.8px;">${escapeHtml(ticketCode)}</div>

              <table style="width: 100%; border-collapse: collapse; border-top: 1px solid #ccc; border-bottom: 1px solid #ccc; margin: 4px 0; font-size: 9px;">
                <tr style="border-bottom: 1px solid #ccc;">
                  <td style="width: 50%; padding: 3px; text-align: left; border-right: 1px solid #ccc;">
                    <div style="font-size: 7px; font-weight: bold; color: #666; text-transform: uppercase;">Student Name</div>
                    <div style="font-size: 9px; margin-top: 1px;">${escapeHtml(ticketStudentName)}</div>
                  </td>
                  <td style="width: 50%; padding: 3px; text-align: left;">
                    <div style="font-size: 7px; font-weight: bold; color: #666; text-transform: uppercase;">Date & Time</div>
                    <div style="font-size: 9px; margin-top: 1px;">${escapeHtml(formatDateTime(report.dateTime || ''))}</div>
                  </td>
                </tr>
              </table>

              <div style="text-align: left; padding: 2px 0; border-bottom: 1px solid #ccc; font-size: 9px;">
                <div style="font-size: 7px; font-weight: bold; color: #666; text-transform: uppercase;">Location</div>
                <div style="font-size: 9px; margin-top: 1px;">${escapeHtml(report.location || '')}</div>
              </div>

              <div style="text-align: left; padding: 2px 0; border-bottom: 1px solid #ccc; font-size: 9px;">
                <div style="font-size: 7px; font-weight: bold; color: #666; text-transform: uppercase;">Incident</div>
                <div style="font-size: 8px; margin-top: 1px; max-height: 18px; overflow: hidden;">${escapeHtml((report.description || '').substring(0, 60))}</div>
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-top: 3px;">
                <div style="text-align: left; padding: 3px; border: 1px solid #ddd; border-radius: 2px; font-size: 9px;">
                  <div style="font-size: 7px; font-weight: bold; color: #666; text-transform: uppercase;">Items</div>
                  <div style="font-size: 12px; font-weight: bold; color: #d32f2f; margin-top: 1px;">${report.damageCount || 0}</div>
                </div>
                <div style="text-align: left; padding: 3px; border: 1px solid #ddd; border-radius: 2px; font-size: 9px;">
                  <div style="font-size: 7px; font-weight: bold; color: #666; text-transform: uppercase;">Approved</div>
                  <div style="font-size: 8px; margin-top: 1px;">${escapeHtml(formatDate(new Date().toISOString()))}</div>
                </div>
              </div>

              <div style="font-size: 7px; color: #666; margin-top: 4px; text-align: center;">Keep this ticket for records</div>
            </div>
    `

    const bodyContent =
      mode === 'incident-report'
        ? incidentReportSection
        : mode === 'incident-ticket'
          ? ticketSection
          : `${incidentReportSection}
            <div style="border-top: 2px dashed #999; margin: 112px 0 22px; padding: 4px 0 0 0;"></div>
            ${ticketSection}`

    printWindow.document.write(`
      <html>
        <head>
          <title>${documentTitle}</title>
          <style>
            * { box-sizing: border-box; }
            body { margin: 0; background: #fff; color: #111; font-family: Arial, sans-serif; }
            .page { width: 210mm; min-height: 297mm; margin: 0 auto; padding: 10mm 14mm 8mm; }
            .top { display: grid; grid-template-columns: 1fr 230px; gap: 10px; align-items: start; margin-bottom: 10px; }
            .brand { display: flex; align-items: flex-start; gap: 10px; }
            .logo { width: 42px; height: 42px; object-fit: contain; }
            .title-1 { font-size: 18px; font-weight: 700; letter-spacing: .2px; line-height: 1.15; text-transform: uppercase; }
            .title-2 { font-size: 18px; font-weight: 700; line-height: 1.15; text-transform: uppercase; }
            .title-3 { font-size: 13px; font-weight: 700; margin-top: 2px; text-transform: uppercase; }

            table { width: 100%; border-collapse: collapse; }
            .meta th, .meta td { border: 1px solid #000; padding: 4px 6px; font-size: 11px; text-align: left; }
            .meta .head { background: #000; color: #fff; font-weight: 700; font-size: 12px; }

            .form { border: 2px solid #000; margin-top: 8px; }
            .form td { border: 1px solid #000; padding: 3px 5px; font-size: 11px; vertical-align: top; }
            .label { font-weight: 700; }
            .value { white-space: pre-wrap; word-break: break-word; overflow: hidden; }
            .h-witness { height: 58px; }
            .h-desc { height: 168px; }
            .h-injury { height: 58px; }
            .h-emergency { height: 74px; }
            .h-response { height: 82px; }

            .sign-row { margin-top: 6px; display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; font-size: 11px; }
            .sign-label { font-weight: 700; margin-bottom: 12px; }
            .line { border-bottom: 1px solid #000; height: 14px; margin-bottom: 4px; }
            .small { font-weight: 700; }
            .ticket-block { break-inside: avoid; page-break-inside: avoid; }

            @media print {
              .page { margin: 0; width: auto; min-height: auto; padding: 10mm 14mm 8mm; }
              @page { 
                size: A4 portrait; 
                margin: 0;
              }
              body { margin: 0; }
            }
          </style>
        </head>
        <body>
          <div class="page">
            ${bodyContent}
          </div>
        </body>
      </html>
    `)

    printWindow.document.close()
    printWindow.focus()
    printWindow.print()
  }

  const handleIncidentSubmit = async (data: any) => {
    try {
      if (editingReport) {
        await updateIncidentReport(editingReport.id, data)
      } else {
        await addIncidentReport(data)
      }

      setEditingReport(null)
      setOpenIncidentDialog(false)

      await Promise.all([loadIncidentReports(), loadBrokenItems()])
    } catch (error) {
      console.error('[ReportsTab] Failed to submit incident:', error)
      const message = error instanceof Error ? error.message : 'Failed to save incident report'
      alert(message)
    }
  }

  const tabs: { id: TabType; label: string; icon: React.ReactNode; count: number }[] = [
    {
      id: 'damaged',
      label: 'Damaged / Broken Items',
      icon: <AlertOctagon size={16} className="text-red-400" />,
      count: brokenItems.length,
    },
    {
      id: 'incidents',
      label: 'Incident Reports',
      icon: <FileText size={16} className="text-blue-400" />,
      count: incidentReports.length,
    },
  ]


  // Search for incident reports by matching search query against multiple fields
  const normalizedIncidentSearch = incidentSearch.trim().toLowerCase()
  const filteredIncidentReports = normalizedIncidentSearch
    ? incidentReports.filter((report) => {
        const haystack = [
          report.name,
          report.studentNo,
          report.courseCode,
          report.instructor,
          report.location,
          report.reportedBy,
          report.description,
          report.witness,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()

        return normalizedIncidentSearch
          .split(/\s+/)
          .every((token) => haystack.includes(token))
      })
    : incidentReports

  return (
    <section className="space-y-0">
      {/* Segmented Control */}
      <div className="flex items-center gap-1 rounded-t-2xl border border-white/10 bg-white/5 px-1 py-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 flex-1 rounded-lg px-4 py-2.5 text-sm font-medium transition-all ${
              activeTab === tab.id
                ? tab.id === 'damaged'
                  ? 'bg-red-500/30 border border-red-500/50 text-white'
                  : 'bg-blue-500/30 border border-blue-500/50 text-white'
                : 'text-white/60 hover:text-white/80'
            }`}
          >
            {tab.icon}
            <span className="font-bold">{tab.label}</span>
            <span className={`ml-auto rounded-full text-xs px-2 py-0.5 ${
              activeTab === tab.id
                ? 'bg-white/20 text-white'
                : 'bg-white/10 text-white/70'
            }`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="rounded-b-2xl border border-t-0 border-white/10 bg-white/5 overflow-visible">
        {activeTab === 'damaged' && <BrokenItemsTable items={brokenItems} />}
        {activeTab === 'incidents' && (
          <div className="space-y-3">
            <div className="flex flex-col gap-2 px-4 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="w-full sm:max-w-md">
                <label className="sr-only" htmlFor="incident-search">
                  Search incident reports
                </label>
                <div className="relative">
                  <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/50" />
                  <input
                    id="incident-search"
                    value={incidentSearch}
                    onChange={(e) => setIncidentSearch(e.target.value)}
                    placeholder="Search by name, course, instructor, location, reported by..."
                    className="h-10 w-full rounded-md border border-white/15 bg-white/5 pl-9 pr-3 text-sm text-white outline-none focus:border-white/35"
                  />
                </div>
              </div>
              <div className="text-xs text-white/60">
                Showing {filteredIncidentReports.length} of {incidentReports.length}
              </div>
            </div>

            <IncidentReportsTable
              items={filteredIncidentReports}
              onStatusChange={handleIncidentStatusChange}
              onEdit={handleEditIncident}
              onDelete={handleDeleteIncident}
              onPrint={handlePrintIncident}
              canChangeStatus={accessMode === 'admin'}
            />
          </div>
        )}
      </div>

      <IncidentReportDialog
        open={openIncidentDialog}
        onClose={() => {
          setOpenIncidentDialog(false)
          setEditingReport(null)
        }}
        onSubmit={handleIncidentSubmit}
        editingReport={editingReport}
      />
    </section>
  )
}
