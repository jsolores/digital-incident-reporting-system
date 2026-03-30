'use client'

import { useMemo, useState, useEffect, useRef } from 'react'

type DamagedItem = {
  inventory_id?: string
  item_name: string
  control_id: string
  quantity: number
  damage_notes: string
}

type StudentIncidentPayload = {
  name: string
  studentNo: string
  courseCode: string
  instructor: string
  designation: string
  date: string
  time: string
  location: string
  contactDetail: string
  witness: string
  description: string
  injuryDetails: string
  emergencyPersonnel: string
  emergencyResponse: string
  reportedBy: string
  damagedItems: DamagedItem[]
}

const initialForm: StudentIncidentPayload = {
  name: '',
  studentNo: '',
  courseCode: '',
  instructor: '',
  designation: 'Student',
  date: '',
  time: '',
  location: '',
  contactDetail: '',
  witness: '',
  description: '',
  injuryDetails: '',
  emergencyPersonnel: '',
  emergencyResponse: '',
  reportedBy: '',
  damagedItems: [],
}

const initialDamagedItem: DamagedItem = {
  inventory_id: '',
  item_name: '',
  control_id: '',
  quantity: 0,
  damage_notes: '',
}

type InventoryItem = {
  id: string
  item_name: string
  control_id: string
  qty: number
}

export default function StudentIncidentReportForm() {
  const [formData, setFormData] = useState<StudentIncidentPayload>(initialForm)
  const [damagedItemDraft, setDamagedItemDraft] = useState<DamagedItem>(initialDamagedItem)
  const [itemsDamaged, setItemsDamaged] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitWarning, setSubmitWarning] = useState('')
  const [logoError, setLogoError] = useState(false)
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [filteredSuggestions, setFilteredSuggestions] = useState<InventoryItem[]>([])
  const [qtyWarning, setQtyWarning] = useState('')
  const itemNameInputRef = useRef<HTMLDivElement>(null)
  const formTopRef = useRef<HTMLDivElement>(null)

  const canAddDamagedItem = useMemo(() => {
    return Boolean(damagedItemDraft.inventory_id && damagedItemDraft.item_name.trim() && damagedItemDraft.quantity > 0 && !qtyWarning)
  }, [damagedItemDraft, qtyWarning])

  const isFormValid = useMemo(() => {
    const hasRequiredDetails =
      formData.name.trim() &&
      formData.studentNo.trim() &&
      formData.courseCode.trim() &&
      formData.instructor.trim() &&
      formData.date.trim() &&
      formData.time.trim() &&
      formData.location.trim() &&
      formData.contactDetail.trim() &&
      formData.description.trim() &&
      formData.reportedBy.trim()

    const hasDamagedItemsIfChecked = !itemsDamaged || formData.damagedItems.length > 0

    return Boolean(hasRequiredDetails && hasDamagedItemsIfChecked)
  }, [formData, itemsDamaged])

  useEffect(() => {
    fetch('/api/inventory-items')
      .then((res) => res.json())
      .then((data) => {
        if (data.items) {
          setInventoryItems(data.items)
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (damagedItemDraft.item_name.trim()) {
      const filtered = inventoryItems.filter((item) =>
        item.item_name.toLowerCase().includes(damagedItemDraft.item_name.toLowerCase())
      )
      setFilteredSuggestions(filtered)
      setShowSuggestions(filtered.length > 0)
    } else {
      setShowSuggestions(false)
    }
  }, [damagedItemDraft.item_name, inventoryItems])

  useEffect(() => {
    if (isSuccess) {
      // Use requestAnimationFrame to ensure DOM is updated before scrolling
      requestAnimationFrame(() => {
        setTimeout(() => {
          formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }, 100)
      })
    }
  }, [isSuccess])

  useEffect(() => {
    if (submitError) {
      // Scroll to top when there's a submission error
      requestAnimationFrame(() => {
        setTimeout(() => {
          formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }, 100)
      })
    }
  }, [submitError])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (itemNameInputRef.current && !itemNameInputRef.current.contains(e.target as Node)) {
        setShowSuggestions(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleChange = (key: keyof StudentIncidentPayload, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }))
  }

  const handleItemNameChange = (value: string) => {
    setDamagedItemDraft((prev) => ({ ...prev, item_name: value, inventory_id: '' }))
    setQtyWarning('')
  }

  const handleQuantityChange = (value: string) => {
    const qty = value === '' ? 0 : Number(value)
    setDamagedItemDraft((prev) => ({ ...prev, quantity: qty }))
    
    // Check against inventory only if value is entered
    if (qty > 0) {
      const matchedItem = inventoryItems.find(
        (item) => item.item_name.toLowerCase() === damagedItemDraft.item_name.toLowerCase()
      )
      if (matchedItem && qty > matchedItem.qty) {
        setQtyWarning(`Only ${matchedItem.qty} available in inventory`)
      } else {
        setQtyWarning('')
      }
    } else {
      setQtyWarning('')
    }
  }

  const handleSelectSuggestion = (item: InventoryItem) => {
    setDamagedItemDraft((prev) => ({
      ...prev,
      inventory_id: item.id,
      item_name: item.item_name,
      control_id: item.control_id || '',
      quantity: prev.quantity > 0 ? Math.min(prev.quantity, item.qty) : 0
    }))
    setShowSuggestions(false)
    setQtyWarning('')
  }

  const handleAddDamagedItem = () => {
    if (!canAddDamagedItem) return

    const matchedItem = inventoryItems.find(
      (item) => item.item_name.toLowerCase() === damagedItemDraft.item_name.trim().toLowerCase()
    )

    if (matchedItem && damagedItemDraft.quantity > matchedItem.qty) {
      setQtyWarning(`Only ${matchedItem.qty} available in inventory`)
      return
    }

    setFormData((prev) => ({
      ...prev,
      damagedItems: [
        ...prev.damagedItems,
        {
          inventory_id: damagedItemDraft.inventory_id,
          item_name: damagedItemDraft.item_name.trim(),
          control_id: damagedItemDraft.control_id.trim(),
          quantity: Math.max(1, Number(damagedItemDraft.quantity || 1)),
          damage_notes: damagedItemDraft.damage_notes.trim(),
        },
      ],
    }))

    setDamagedItemDraft(initialDamagedItem)
    setQtyWarning('')
  }

  const handleRemoveDamagedItem = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      damagedItems: prev.damagedItems.filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitError('')
    setSubmitWarning('')

    if (!isFormValid) {
      setSubmitWarning('Complete required fields to enable submit.')
      // Use requestAnimationFrame to ensure DOM is updated before scrolling
      requestAnimationFrame(() => {
        setTimeout(() => {
          formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }, 100)
      })
      return
    }

    // Additional validation: Check all damaged items have inventory_id
    if (itemsDamaged && formData.damagedItems.length > 0) {
      const invalidItems = formData.damagedItems.filter(item => !item.inventory_id)
      if (invalidItems.length > 0) {
        console.error('[StudentForm] Invalid damaged items without inventory_id:', invalidItems)
        setSubmitError('Some damaged items are invalid. Please remove and reselect them from suggestions.')
        return
      }
    }

    setIsSubmitting(true)

    try {
      const payload = {
        ...formData,
        dateTime: `${formData.date}T${formData.time}`,
        designation: formData.designation || 'Student',
        damagedItems: itemsDamaged ? formData.damagedItems : [],
      }

      const response = await fetch('/api/student-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const responseData = await response.json().catch(() => ({}))

      if (!response.ok) {
        console.error('[StudentForm] Submission failed:', response.status, responseData)
        throw new Error(responseData?.error || 'Failed to submit report.')
      }

      setIsSuccess(true)
      setSubmitWarning('')
      setSubmitError('')
      setFormData(initialForm)
      setDamagedItemDraft(initialDamagedItem)
      setItemsDamaged(false)
    } catch (error) {
      console.error('[StudentForm] Submission error:', error)
      setSubmitError(error instanceof Error ? error.message : 'Submission failed.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div ref={formTopRef} className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-white/10 bg-white/5 p-5 sm:p-6">
        <div className="mb-4 rounded-xl border border-white/10 bg-white/5 p-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="h-8 w-8 sm:h-10 sm:w-10 shrink-0 flex items-center justify-center">
              {logoError ? (
                <div className="h-full w-full flex items-center justify-center rounded-lg bg-orange-500/20 border border-orange-500/30">
                  <span className="text-xl sm:text-2xl">🔬</span>
                </div>
              ) : (
                <img 
                  src="/logo.png" 
                  alt="CDM Logo" 
                  className="h-full w-full object-contain" 
                  onError={() => setLogoError(true)}
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-base sm:text-xl font-semibold text-white leading-tight">CDM Laboratory Incident Report Form</h1>
              <p className="mt-0.5 text-[11.5px] sm:text-sm text-white/70 leading-tight">Report lab incidents and damaged equipment</p>
            </div>
          </div>
        </div>

        {isSuccess && (
          <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            Report submitted successfully. Thank you.
          </div>
        )}

        {submitError && (
          <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {submitError}
          </div>
        )}

        {submitWarning && (
          <div className="mb-4 rounded-xl border border-yellow-500/30 bg-yellow-500/10 px-4 py-3 text-sm text-yellow-200">
            {submitWarning}
          </div>
        )}

        {/* Printable-style form body */}
        <form noValidate onSubmit={handleSubmit} className="space-y-4 rounded-xl border-2 border-white/20 bg-black/20 p-4">
          <p className="text-xs text-white/60">Fields marked with <span className="text-red-400">*</span> are required.</p>

          {/* Section: Reporter details */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input required value={formData.name} onChange={(e) => handleChange('name', e.target.value)} placeholder="Name *" className="h-10 rounded-md border border-white/15 bg-white/5 px-3 text-sm text-white outline-none focus:border-white/35" />
            <input required value={formData.studentNo} onChange={(e) => handleChange('studentNo', e.target.value)} placeholder="Student No. *" className="h-10 rounded-md border border-white/15 bg-white/5 px-3 text-sm text-white outline-none focus:border-white/35" />
            <input required value={formData.courseCode} onChange={(e) => handleChange('courseCode', e.target.value)} placeholder="Course / Course Code *" className="h-10 rounded-md border border-white/15 bg-white/5 px-3 text-sm text-white outline-none focus:border-white/35" />
            <input required value={formData.instructor} onChange={(e) => handleChange('instructor', e.target.value)} placeholder="Instructor *" className="h-10 rounded-md border border-white/15 bg-white/5 px-3 text-sm text-white outline-none focus:border-white/35" />
            
            {/* Date & Time side-by-side */}
            <div className="col-span-1 sm:col-span-2 grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-white/60">Date <span className="text-red-400">*</span></label>
                <input required type="date" value={formData.date || ''} onChange={(e) => handleChange('date', e.target.value)} className="h-10 w-full rounded-md border border-white/15 bg-white/5 px-3 text-sm text-white outline-none focus:border-white/35" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-white/60">Time <span className="text-red-400">*</span></label>
                <input required type="time" value={formData.time || ''} onChange={(e) => handleChange('time', e.target.value)} className="h-10 w-full rounded-md border border-white/15 bg-white/5 px-3 text-sm text-white outline-none focus:border-white/35" />
              </div>
            </div>
            
            <input required value={formData.location} onChange={(e) => handleChange('location', e.target.value)} placeholder="Location *" className="h-10 rounded-md border border-white/15 bg-white/5 px-3 text-sm text-white outline-none focus:border-white/35" />
            <input required value={formData.contactDetail} onChange={(e) => handleChange('contactDetail', e.target.value)} placeholder="Contact Detail *" className="h-10 rounded-md border border-white/15 bg-white/5 px-3 text-sm text-white outline-none focus:border-white/35" />
            <input value={formData.witness} onChange={(e) => handleChange('witness', e.target.value)} placeholder="Witness(es)" className="h-10 rounded-md border border-white/15 bg-white/5 px-3 text-sm text-white outline-none focus:border-white/35" />
          </div>

          {/* Section: Incident narrative */}
          <textarea required value={formData.description} onChange={(e) => handleChange('description', e.target.value)} placeholder="Description of Incident *" rows={5} className="w-full rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-white/35" />

          {/* Section: Damaged items */}
          <div className="rounded-lg border border-white/15 bg-white/5 p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-medium text-white/90">Damaged Items / Equipment</p>
              <label className="flex items-center gap-2 text-xs text-white/80">
                <input type="checkbox" checked={itemsDamaged} onChange={(e) => setItemsDamaged(e.target.checked)} />
                Items damaged
              </label>
            </div>

            {itemsDamaged && (
              <>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <div className="relative" ref={itemNameInputRef}>
                    <input 
                      value={damagedItemDraft.item_name} 
                      onChange={(e) => handleItemNameChange(e.target.value)} 
                      placeholder="Item name" 
                      className="h-9 w-full rounded-md border border-white/15 bg-white/5 px-3 text-xs text-white outline-none focus:border-white/35" 
                    />
                    {showSuggestions && (
                      <div className="absolute z-10 mt-1 w-full rounded-md border border-white/15 bg-black/95 shadow-lg max-h-40 overflow-y-auto">
                        {filteredSuggestions.map((item, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleSelectSuggestion(item)}
                            className="w-full px-3 py-2 text-left text-xs text-white hover:bg-white/10 border-b border-white/5 last:border-0"
                          >
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="font-medium">{item.item_name}</div>
                                {item.control_id && <div className="text-white/50 text-[10px]">#{item.control_id}</div>}
                              </div>
                              <div className="text-white/40 text-[10px]">Qty: {item.qty}</div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                    {!!damagedItemDraft.item_name.trim() && !damagedItemDraft.inventory_id && (
                      <div className="mt-1 text-[10px] text-yellow-400">Select a valid item from suggestions.</div>
                    )}
                  </div>
                  <input value={damagedItemDraft.control_id} onChange={(e) => setDamagedItemDraft((prev) => ({ ...prev, control_id: e.target.value }))} placeholder="Control ID (Optional)" className="h-9 rounded-md border border-white/15 bg-white/5 px-3 text-xs text-white outline-none focus:border-white/35" />
                  <div>
                    <input 
                      type="number" 
                      min={1} 
                      value={damagedItemDraft.quantity === 0 ? '' : damagedItemDraft.quantity} 
                      onChange={(e) => handleQuantityChange(e.target.value)} 
                      placeholder="Quantity" 
                      className="h-9 w-full rounded-md border border-white/15 bg-white/5 px-3 text-xs text-white outline-none focus:border-white/35" 
                    />
                    {qtyWarning && <div className="text-[10px] text-yellow-400 mt-0.5">{qtyWarning}</div>}
                  </div>
                  <button type="button" onClick={handleAddDamagedItem} disabled={!canAddDamagedItem} className="h-9 rounded-md border border-white/20 bg-white/10 px-3 text-xs text-white disabled:opacity-50">
                    Add Item
                  </button>
                </div>
                <input value={damagedItemDraft.damage_notes} onChange={(e) => setDamagedItemDraft((prev) => ({ ...prev, damage_notes: e.target.value }))} placeholder="Damage notes" className="mt-2 h-9 w-full rounded-md border border-white/15 bg-white/5 px-3 text-xs text-white outline-none focus:border-white/35" />

                {formData.damagedItems.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {formData.damagedItems.map((item, index) => (
                      <div key={`${item.item_name}-${index}`} className="flex items-center justify-between rounded-md border border-white/10 bg-black/20 px-3 py-2 text-xs text-white/90">
                        <span>{item.item_name} {item.control_id ? `(#${item.control_id})` : ''} — Qty {item.quantity}</span>
                        <button type="button" onClick={() => handleRemoveDamagedItem(index)} className="text-red-300 hover:text-red-200">Remove</button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Section: Injury and emergency */}
          <textarea value={formData.injuryDetails} onChange={(e) => handleChange('injuryDetails', e.target.value)} placeholder="Injury details (use N/A if none)" rows={3} className="w-full rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-white/35" />
          <input value={formData.emergencyPersonnel} onChange={(e) => handleChange('emergencyPersonnel', e.target.value)} placeholder="Emergency personnel notified (use N/A if none)" className="h-10 w-full rounded-md border border-white/15 bg-white/5 px-3 text-sm text-white outline-none focus:border-white/35" />
          <textarea value={formData.emergencyResponse} onChange={(e) => handleChange('emergencyResponse', e.target.value)} placeholder="Emergency response information" rows={3} className="w-full rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-white/35" />

          {/* Section: Signature field equivalent */}
          <input required value={formData.reportedBy} onChange={(e) => handleChange('reportedBy', e.target.value)} placeholder="Reported by *" className="h-10 w-full rounded-md border border-white/15 bg-white/5 px-3 text-sm text-white outline-none focus:border-white/35" />

          <button type="submit" disabled={isSubmitting} className="h-10 w-full rounded-md border border-white/20 bg-white/10 text-sm font-medium text-white disabled:opacity-50">
            {isSubmitting ? 'Submitting...' : 'Submit Report'}
          </button>
        </form>
      </div>
    </div>
  )
}
