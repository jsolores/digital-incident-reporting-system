'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export type BrokenItem = {
  id: string
  item_id: string
  item_name: string
  control_id: string
  category: string
  quantity_broken: number
  remarks: string
  incident_report_id: string
  date_reported: string
}

export async function addBrokenItem(data: {
  item_id: string
  item_name: string
  control_id: string
  category: string
  quantity_broken: number
  remarks: string
  incident_report_id: string
}) {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    console.error('[addBrokenItem] Auth error:', authError)
    throw new Error('Not authenticated')
  }

  const { data: item, error } = await supabase
    .from('broken_items')
    .insert({
      user_id: user.id,
      item_id: data.item_id,
      item_name: data.item_name,
      control_id: data.control_id,
      category: data.category,
      quantity_broken: data.quantity_broken,
      remarks: data.remarks,
      incident_report_id: data.incident_report_id,
    })
    .select()
    .single()

  if (error) {
    console.error('[addBrokenItem] Error:', error)
    throw new Error(`Failed to record broken item: ${error.message}`)
  }

  revalidatePath('/reports')
  revalidatePath('/dashboard')

  return item
}

export async function getBrokenItems() {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    console.error('[getBrokenItems] Auth error:', authError)
    throw new Error('Not authenticated')
  }

  const { data: items, error } = await supabase
    .from('broken_items')
    .select('*')
    .order('date_reported', { ascending: false })

  if (error) {
    console.error('[getBrokenItems] Error:', error)
    throw new Error(`Failed to fetch broken items: ${error.message}`)
  }

  return (items || []) as BrokenItem[]
}

export async function deleteBrokenItem(id: string) {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    throw new Error('Not authenticated')
  }

  const { error } = await supabase
    .from('broken_items')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) {
    console.error('[deleteBrokenItem] Error:', error)
    throw new Error(`Failed to delete broken item: ${error.message}`)
  }

  revalidatePath('/reports')
  revalidatePath('/dashboard')
}

export async function deleteBrokenItemsByIncidentId(incident_report_id: string) {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    throw new Error('Not authenticated')
  }

  const { error } = await supabase
    .from('broken_items')
    .delete()
    .eq('incident_report_id', incident_report_id)
    .eq('user_id', user.id)

  if (error) {
    console.error('[deleteBrokenItemsByIncidentId] Error:', error)
    throw new Error(`Failed to delete broken items: ${error.message}`)
  }

  revalidatePath('/reports')
  revalidatePath('/dashboard')
}

export async function cleanupOrphanedBrokenItems() {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    throw new Error('Not authenticated')
  }

  // Delete broken items that don't have a matching incident report
  const { data: deletedCount, error } = await supabase
    .from('broken_items')
    .delete()
    .eq('user_id', user.id)
    .is('incident_report_id', null)

  if (error) {
    console.error('[cleanupOrphanedBrokenItems] Error:', error)
    throw new Error(`Failed to cleanup orphaned items: ${error.message}`)
  }

  revalidatePath('/reports')
  revalidatePath('/dashboard')
  
  return true
}
