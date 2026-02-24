'use server'

import { createClient } from '@/lib/supabase/server'

export interface InventoryItem {
  id: string
  item_name: string
  control_id: string
  qty: number
  low_stock: number
  location: string
  supplier: string
  condition: string
  remarks: string
}

// Add a new inventory item
export async function addInventoryItem(data: Omit<InventoryItem, 'id'>) {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    throw new Error('Not authenticated')
  }

  const { data: item, error } = await supabase
    .from('inventory_items')
    .insert({
      user_id: user.id,
      item_name: data.item_name,
      control_id: data.control_id,
      qty: data.qty,
      low_stock: data.low_stock,
      location: data.location,
      supplier: data.supplier,
      condition: data.condition,
      remarks: data.remarks,
    })
    .select()
    .single()

  if (error) {
    throw new Error(`Failed to add item: ${error.message}`)
  }

  return item
}

// Get all inventory items for the logged-in user
export async function getInventoryItems() {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    throw new Error('Not authenticated')
  }

  const { data: items, error } = await supabase
    .from('inventory_items')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(`Failed to fetch items: ${error.message}`)
  }

  return items || []
}

// Update an inventory item
export async function updateInventoryItem(
  id: string,
  data: Partial<Omit<InventoryItem, 'id'>>
) {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    throw new Error('Not authenticated')
  }

  const { data: item, error } = await supabase
    .from('inventory_items')
    .update(data)
    .eq('id', id)
    .eq('user_id', user.id)
    .select()
    .single()

  if (error) {
    throw new Error(`Failed to update item: ${error.message}`)
  }

  return item
}

// Delete an inventory item
export async function deleteInventoryItem(id: string) {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    throw new Error('Not authenticated')
  }

  const { error } = await supabase
    .from('inventory_items')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) {
    throw new Error(`Failed to delete item: ${error.message}`)
  }
}
// Update inventory quantity (used when recording broken items)
export async function updateInventoryQty(id: string, qtyChange: number) {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    throw new Error('Not authenticated')
  }

  // First get current quantity
  const { data: item, error: getError } = await supabase
    .from('inventory_items')
    .select('qty')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (getError || !item) {
    console.error('[updateInventoryQty] Error fetching item:', getError)
    throw new Error('Item not found')
  }

  const newQty = Math.max(0, item.qty + qtyChange)

  const { data: updated, error } = await supabase
    .from('inventory_items')
    .update({ qty: newQty })
    .eq('id', id)
    .eq('user_id', user.id)
    .select()
    .single()

  if (error) {
    console.error('[updateInventoryQty] Error updating qty:', error)
    throw new Error(`Failed to update item quantity: ${error.message}`)
  }

  return updated
}