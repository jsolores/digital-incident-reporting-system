import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@supabase/supabase-js'

type DamagedItem = {
  inventory_id?: string
  item_name: string
  control_id?: string
  quantity: number
  damage_notes?: string
}

type StudentIncidentPayload = {
  name: string
  studentNo: string
  courseCode: string
  instructor: string
  designation?: string
  dateTime: string
  location: string
  contactDetail: string
  witness?: string
  description: string
  injuryDetails?: string
  emergencyPersonnel?: string
  emergencyResponse?: string
  reportedBy: string
  damagedItems?: DamagedItem[]
}

// UUID validation helper
function isValidUUID(str: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  return uuidRegex.test(str)
}

export async function POST(request: Request) {
  const requestId = `req-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
    const ownerUserId = process.env.STUDENT_REPORT_OWNER_USER_ID

    if (!url || !serviceRoleKey) {
      console.error(`[${requestId}] Missing Supabase configuration`)
      return NextResponse.json(
        { error: 'Missing Supabase server configuration (set SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEY).' },
        { status: 500 }
      )
    }

    if (!ownerUserId) {
      console.error(`[${requestId}] Missing STUDENT_REPORT_OWNER_USER_ID`)
      return NextResponse.json(
        { error: 'Missing STUDENT_REPORT_OWNER_USER_ID in environment variables.' },
        { status: 500 }
      )
    }

    // Validate owner user ID is a proper UUID
    if (!isValidUUID(ownerUserId)) {
      console.error(`[${requestId}] Invalid STUDENT_REPORT_OWNER_USER_ID format: ${ownerUserId}`)
      return NextResponse.json(
        { error: 'Invalid STUDENT_REPORT_OWNER_USER_ID configuration.' },
        { status: 500 }
      )
    }

    const body = (await request.json()) as StudentIncidentPayload

    if (
      !body?.name?.trim() ||
      !body?.studentNo?.trim() ||
      !body?.courseCode?.trim() ||
      !body?.instructor?.trim() ||
      !body?.dateTime?.trim() ||
      !body?.location?.trim() ||
      !body?.contactDetail?.trim() ||
      !body?.description?.trim() ||
      !body?.reportedBy?.trim()
    ) {
      console.warn(`[${requestId}] Missing required fields`)
      return NextResponse.json({ error: 'Please fill in all required fields.' }, { status: 400 })
    }

    const damagedItems = (body.damagedItems || []).filter((item) => item.item_name && Number(item.quantity) > 0)

    // Validate all damaged items have inventory_id
    const hasInvalidDamagedItem = damagedItems.some((item) => !item.inventory_id)
    if (hasInvalidDamagedItem) {
      console.warn(`[${requestId}] Damaged items missing inventory_id`)
      return NextResponse.json(
        { error: 'Please select damaged items from the inventory suggestions.' },
        { status: 400 }
      )
    }

    // Validate all inventory_ids are proper UUIDs
    const invalidUUIDs = damagedItems.filter((item) => !isValidUUID(item.inventory_id!))
    if (invalidUUIDs.length > 0) {
      console.error(`[${requestId}] Invalid UUID format in damaged items:`, invalidUUIDs.map(i => i.inventory_id))
      return NextResponse.json(
        { error: 'Invalid inventory item reference. Please reselect items from suggestions.' },
        { status: 400 }
      )
    }

    const damageCount = damagedItems.reduce((total, item) => total + Math.max(0, Number(item.quantity || 0)), 0)

    const supabaseAdmin = createClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    // Verify all inventory items exist before proceeding
    if (damagedItems.length > 0) {
      const inventoryIds = damagedItems.map(item => item.inventory_id!)
      
      const { data: existingItems, error: verifyError } = await supabaseAdmin
        .from('inventory_items')
        .select('id, item_name')
        .in('id', inventoryIds)
      
      if (verifyError) {
        console.error(`[${requestId}] Error verifying inventory items:`, verifyError)
        return NextResponse.json(
          { error: 'Failed to verify inventory items. Please try again.' },
          { status: 500 }
        )
      }

      const foundIds = new Set((existingItems || []).map(item => item.id))
      const missingIds = inventoryIds.filter(id => !foundIds.has(id))
      
      if (missingIds.length > 0) {
        console.error(`[${requestId}] Inventory items not found:`, missingIds)
        return NextResponse.json(
          { error: 'Some selected items are no longer available. Please refresh and reselect items.' },
          { status: 400 }
        )
      }
    }

    const { data: incident, error: incidentError } = await supabaseAdmin
      .from('incident_reports')
      .insert({
        user_id: ownerUserId,
        name: body.name,
        student_no: body.studentNo,
        course_code: body.courseCode,
        instructor: body.instructor || '',
        designation: body.designation || 'Student',
        date_time: body.dateTime,
        location: body.location,
        contact_detail: body.contactDetail || '',
        witness: body.witness || '',
        description: body.description,
        injury_details: body.injuryDetails || '',
        emergency_personnel: body.emergencyPersonnel || '',
        emergency_response: body.emergencyResponse || '',
        reported_by: body.reportedBy,
        damaged_items: damagedItems,
        damage_count: damageCount,
        status: 'Pending',
      })
      .select('id')
      .single()

    if (incidentError || !incident) {
      console.error(`[${requestId}] Failed to insert incident report:`, incidentError)
      return NextResponse.json(
        { error: incidentError?.message || 'Failed to save incident report.' },
        { status: 500 }
      )
    }

    if (damagedItems.length > 0) {
      const brokenRows = damagedItems.map((item, index) => ({
        user_id: ownerUserId,
        item_id: item.inventory_id!,
        item_name: item.item_name,
        control_id: item.control_id || 'N/A',
        category: 'Damaged',
        quantity_broken: Number(item.quantity),
        remarks: item.damage_notes || 'Damaged during incident',
        incident_report_id: incident.id,
      }))

      const { data: brokenInserted, error: brokenError } = await supabaseAdmin
        .from('broken_items')
        .insert(brokenRows)
        .select('id')
      
      if (brokenError) {
        console.error(`[${requestId}] Failed to insert broken items:`, {
          error: brokenError,
          code: brokenError.code,
          details: brokenError.details,
          hint: brokenError.hint,
          message: brokenError.message
        })
        
        return NextResponse.json(
          { error: `Report saved but damaged items sync failed: ${brokenError.message}. Please contact administrator.` },
          { status: 500 }
        )
      }
    }

    revalidatePath('/reports')
    revalidatePath('/dashboard')

    return NextResponse.json({ ok: true, id: incident.id })
  } catch (error) {
    console.error(`[${requestId}] Unhandled error in student report submission:`, error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Submission failed.' },
      { status: 500 }
    )
  }
}
