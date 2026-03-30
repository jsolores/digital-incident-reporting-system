'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'

export type DamagedItemPayload = {
  item_id: string
  item_name: string
  control_id: string
  quantity: number
  damage_notes: string
}

export type IncidentReportPayload = {
  name: string
  studentNo: string
  courseCode: string
  instructor: string
  designation: string
  dateTime: string
  location: string
  contactDetail: string
  witness: string
  description: string
  injuryDetails: string
  emergencyPersonnel: string
  emergencyResponse: string
  reportedBy: string
  damagedItems: DamagedItemPayload[]
}

export type IncidentReportRow = {
  id: string
  name: string
  student_no: string
  course_code: string
  instructor: string
  designation: string
  date_time: string
  location: string
  contact_detail: string | null
  witness: string | null
  description: string
  injury_details: string | null
  emergency_personnel: string | null
  emergency_response: string | null
  reported_by: string
  damaged_items: DamagedItemPayload[] | null
  damage_count: number
  status: string
  created_at: string
}

export type IncidentStatus = 'Pending' | 'Approved' | 'Rejected' | 'Resolved'

type InventoryQtyRow = {
  id: string
  qty: number
}

function toDamagedItemMap(items: DamagedItemPayload[] = []) {
  return items.reduce<Record<string, number>>((acc, item) => {
    const itemId = String(item.item_id || '').trim()
    if (!itemId) return acc

    const quantity = Math.max(0, Number(item.quantity || 0))
    if (quantity <= 0) return acc

    acc[itemId] = (acc[itemId] || 0) + quantity
    return acc
  }, {})
}

function getInventoryDeltas(previousItems: DamagedItemPayload[] = [], nextItems: DamagedItemPayload[] = []) {
  const previousMap = toDamagedItemMap(previousItems)
  const nextMap = toDamagedItemMap(nextItems)

  const itemIds = new Set([...Object.keys(previousMap), ...Object.keys(nextMap)])
  const deltas: Record<string, number> = {}

  for (const itemId of itemIds) {
    const previousQty = previousMap[itemId] || 0
    const nextQty = nextMap[itemId] || 0
    const delta = nextQty - previousQty
    if (delta !== 0) {
      deltas[itemId] = delta
    }
  }

  return deltas
}

async function fetchInventoryQtyMap(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  itemIds: string[]
) {
  if (itemIds.length === 0) {
    return {} as Record<string, number>
  }

  const { data, error } = await supabase
    .from('inventory_items')
    .select('id, qty')
    .eq('user_id', userId)
    .in('id', itemIds)

  if (error) {
    throw new Error(`Failed to verify inventory stock: ${error.message}`)
  }

  const qtyMap: Record<string, number> = {}
  for (const row of (data || []) as InventoryQtyRow[]) {
    qtyMap[row.id] = Math.max(0, Number(row.qty || 0))
  }

  return qtyMap
}

async function applyInventoryDeltas(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  deltas: Record<string, number>
) {
  const itemIds = Object.keys(deltas)
  if (itemIds.length === 0) return

  const qtyMap = await fetchInventoryQtyMap(supabase, userId, itemIds)

  for (const itemId of itemIds) {
    if (!(itemId in qtyMap)) {
      throw new Error('One or more inventory items no longer exist. Please refresh and try again.')
    }

    const currentQty = qtyMap[itemId]
    const delta = deltas[itemId]
    const nextQty = currentQty - delta

    if (nextQty < 0) {
      throw new Error('Not enough stock for one or more damaged items. Please reduce quantity and try again.')
    }
  }

  for (const itemId of itemIds) {
    const currentQty = qtyMap[itemId]
    const delta = deltas[itemId]
    const nextQty = currentQty - delta

    const { error: updateError } = await supabase
      .from('inventory_items')
      .update({ qty: nextQty })
      .eq('id', itemId)
      .eq('user_id', userId)

    if (updateError) {
      throw new Error(`Failed to update inventory quantity: ${updateError.message}`)
    }
  }
}

export async function addIncidentReport(data: IncidentReportPayload) {
  if (!data.instructor?.trim() || !data.contactDetail?.trim()) {
    throw new Error('Instructor and Contact Detail are required.')
  }

  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    throw new Error('Not authenticated')
  }

  const normalizedDamagedItems = (data.damagedItems || []).map((item) => ({
    ...item,
    quantity: Math.max(0, Number(item.quantity || 0)),
  }))

  const damageCount = normalizedDamagedItems.reduce(
    (total, item) => total + Math.max(0, Number(item.quantity || 0)),
    0
  )

  const addDeltas = getInventoryDeltas([], normalizedDamagedItems)
  await applyInventoryDeltas(supabase, user.id, addDeltas)

  const payload = {
    user_id: user.id,
    name: data.name,
    student_no: data.studentNo,
    course_code: data.courseCode,
    instructor: data.instructor,
    designation: data.designation,
    date_time: data.dateTime,
    location: data.location,
    contact_detail: data.contactDetail,
    witness: data.witness,
    description: data.description,
    injury_details: data.injuryDetails,
    emergency_personnel: data.emergencyPersonnel,
    emergency_response: data.emergencyResponse,
    reported_by: data.reportedBy,
    damaged_items: normalizedDamagedItems,
    damage_count: damageCount,
    status: 'Pending',
  }

  const { data: report, error } = await supabase
    .from('incident_reports')
    .insert(payload)
    .select('*')
    .single()

  if (error) {
    throw new Error(`Failed to add incident report: ${error.message}`)
  }

  // Record broken items
  if (normalizedDamagedItems.length > 0) {
    try {
      const brokenRows = normalizedDamagedItems.map((damagedItem) => ({
        user_id: user.id,
        item_id: damagedItem.item_id,
        item_name: damagedItem.item_name,
        control_id: damagedItem.control_id,
        category: 'Damaged',
        quantity_broken: damagedItem.quantity,
        remarks: damagedItem.damage_notes,
        incident_report_id: report.id,
      }))

      const { error: brokenInsertError } = await supabase
        .from('broken_items')
        .insert(brokenRows)

      if (brokenInsertError) {
        throw brokenInsertError
      }
    } catch (error) {
      console.error('[addIncidentReport] Error recording broken items:', error)
      console.warn('[addIncidentReport] Warning: Incident created but there was an issue recording broken items')
    }
  }

  revalidatePath('/reports')
  revalidatePath('/dashboard')
  return report
}

export async function getIncidentReports() {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    throw new Error('Not authenticated')
  }

  const { data: reports, error } = await supabase
    .from('incident_reports')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(`Failed to fetch incident reports: ${error.message}`)
  }

  return (reports || []) as IncidentReportRow[]
}

export async function updateIncidentReport(id: string, data: IncidentReportPayload) {
  if (!data.instructor?.trim() || !data.contactDetail?.trim()) {
    throw new Error('Instructor and Contact Detail are required.')
  }

  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    console.error('[updateIncidentReport] Auth error:', authError)
    throw new Error('Not authenticated')
  }

  const normalizedDamagedItems = (data.damagedItems || []).map((item) => ({
    ...item,
    quantity: Math.max(0, Number(item.quantity || 0)),
  }))

  const { data: existingReport, error: existingReportError } = await supabase
    .from('incident_reports')
    .select('damaged_items')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (existingReportError || !existingReport) {
    throw new Error('Incident report not found or access denied.')
  }

  const previousDamagedItems = Array.isArray(existingReport.damaged_items)
    ? (existingReport.damaged_items as DamagedItemPayload[])
    : []

  const updateDeltas = getInventoryDeltas(previousDamagedItems, normalizedDamagedItems)
  await applyInventoryDeltas(supabase, user.id, updateDeltas)

  const damageCount = normalizedDamagedItems.reduce(
    (total, item) => total + Math.max(0, Number(item.quantity || 0)),
    0
  )

  const payload = {
    name: data.name,
    student_no: data.studentNo,
    course_code: data.courseCode,
    instructor: data.instructor,
    designation: data.designation,
    date_time: data.dateTime,
    location: data.location,
    contact_detail: data.contactDetail,
    witness: data.witness,
    description: data.description,
    injury_details: data.injuryDetails,
    emergency_personnel: data.emergencyPersonnel,
    emergency_response: data.emergencyResponse,
    reported_by: data.reportedBy,
    damaged_items: normalizedDamagedItems,
    damage_count: damageCount,
  }

  const { data: updated, error } = await supabase
    .from('incident_reports')
    .update(payload)
    .eq('id', id)
    .eq('user_id', user.id)
    .select('*')
    .single()

  if (error) {
    console.error('[updateIncidentReport] Update error:', error)
    throw new Error(`Failed to update incident report: ${error.message}`)
  }

  if (!updated) {
    console.error('[updateIncidentReport] No data returned - may be RLS or record not found')
    throw new Error('Update failed - record not found or access denied')
  }
  
  // Sync broken_items table with updated damaged items
  try {
    // Delete existing broken items for this incident
    const { error: brokenDeleteError } = await supabase
      .from('broken_items')
      .delete()
      .eq('incident_report_id', id)
      .eq('user_id', user.id)

    if (brokenDeleteError) {
      throw brokenDeleteError
    }
    
    // Add new broken items if any
    if (normalizedDamagedItems.length > 0 && updated.status !== 'Resolved') {
      const brokenRows = normalizedDamagedItems.map((damagedItem) => ({
        user_id: user.id,
        item_id: damagedItem.item_id,
        item_name: damagedItem.item_name,
        control_id: damagedItem.control_id,
        category: 'Damaged',
        quantity_broken: damagedItem.quantity,
        remarks: damagedItem.damage_notes,
        incident_report_id: id,
      }))

      const { error: brokenInsertError } = await supabase
        .from('broken_items')
        .insert(brokenRows)

      if (brokenInsertError) {
        throw brokenInsertError
      }
    }
  } catch (syncError) {
    console.error('[updateIncidentReport] Error syncing broken items:', syncError)
    console.warn('[updateIncidentReport] Warning: Incident updated but there was an issue syncing broken items')
  }
  
  revalidatePath('/reports')
  revalidatePath('/dashboard')
  return updated as IncidentReportRow
}

export async function deleteIncidentReport(id: string) {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    console.error('[deleteIncidentReport] Auth error:', authError)
    throw new Error('Not authenticated')
  }

  const { data: existingReport, error: existingReportError } = await supabase
    .from('incident_reports')
    .select('damaged_items')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (existingReportError || !existingReport) {
    throw new Error('Incident report not found or access denied.')
  }

  const previousDamagedItems = Array.isArray(existingReport.damaged_items)
    ? (existingReport.damaged_items as DamagedItemPayload[])
    : []

  const deleteDeltas = getInventoryDeltas(previousDamagedItems, [])
  await applyInventoryDeltas(supabase, user.id, deleteDeltas)

  const { error: brokenDeleteError } = await supabase
    .from('broken_items')
    .delete()
    .eq('incident_report_id', id)
    .eq('user_id', user.id)

  if (brokenDeleteError) {
    console.error('[deleteIncidentReport] Failed to delete associated broken items:', brokenDeleteError)
    throw new Error(`Failed to delete associated broken items: ${brokenDeleteError.message}`)
  }

  const { error: incidentDeleteError } = await supabase
    .from('incident_reports')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)

  if (incidentDeleteError) {
    console.error('[deleteIncidentReport] Failed to delete incident report:', incidentDeleteError)
    throw new Error(`Failed to delete incident report: ${incidentDeleteError.message}`)
  }

  revalidatePath('/reports')
  revalidatePath('/dashboard')
  
  return true
}

export async function updateIncidentReportStatus(id: string, status: IncidentStatus) {
  const cookieStore = await cookies()
  const accessMode = cookieStore.get('cdm_access_mode')?.value

  if (accessMode === 'personnel') {
    throw new Error('Only admins can change incident report status.')
  }

  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    throw new Error('Not authenticated')
  }

  const { data: updated, error } = await supabase
    .from('incident_reports')
    .update({ status })
    .eq('id', id)
    .eq('user_id', user.id)
    .select('id, status')
    .single()

  if (error) {
    throw new Error(`Failed to update incident status: ${error.message}`)
  }

  revalidatePath('/reports')
  revalidatePath('/dashboard')
  return updated
}
