'use client'

import { useState, useEffect } from 'react'
import Modal from '@/components/ui/Modal'
import Input from '@/components/ui/Input'
import { ChevronDown, ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react'
import { getInventoryItems } from '@/lib/actions/inventory'

type DamagedItem = {
  item_id: string
  item_name: string
  control_id: string
  quantity: number
  damage_notes: string
}

type IncidentReport = {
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
  damagedItems: DamagedItem[]
}

type Props = {
  open: boolean
  onClose: () => void
  onSubmit?: (data: IncidentReport) => void | Promise<void>
  editingReport?: IncidentReport | null
}

const STEPS = [
  { title: 'Personal Information', fields: ['name', 'studentNo', 'courseCode', 'designation', 'contactDetail'], required: ['name', 'studentNo', 'courseCode', 'contactDetail'] },
  { title: 'Incident Details', fields: ['dateTime', 'location', 'witness', 'instructor'], required: ['dateTime', 'location', 'instructor'] },
  { title: 'Description', fields: ['description', 'injuryDetails'], required: ['description'] },
  { title: 'Response', fields: ['emergencyPersonnel', 'emergencyResponse', 'reportedBy'], required: ['reportedBy'] },
]

export default function IncidentReportDialog({ open, onClose, onSubmit, editingReport }: Props) {
  const [step, setStep] = useState(0)
  const [formData, setFormData] = useState<IncidentReport>({
    name: '',
    studentNo: '',
    courseCode: '',
    instructor: '',
    designation: '',
    dateTime: '',
    location: '',
    contactDetail: '',
    witness: '',
    description: '',
    injuryDetails: '',
    emergencyPersonnel: '',
    emergencyResponse: '',
    reportedBy: '',
    damagedItems: [],
  })

  const [itemsDamaged, setItemsDamaged] = useState(false)
  const [inventoryItems, setInventoryItems] = useState<any[]>([])
  const [selectedItemId, setSelectedItemId] = useState('')
  const [itemSearch, setItemSearch] = useState('')
  const [showItemDropdown, setShowItemDropdown] = useState(false)
  const [damagedQuantityInput, setDamagedQuantityInput] = useState('1')
  const [damageNotes, setDamageNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Fetch inventory items for the dropdown
  useEffect(() => {
    const fetchItems = async () => {
      try {
        const items = await getInventoryItems()
        setInventoryItems(items)
      } catch (err) {
        console.error('Failed to fetch inventory:', err)
      }
    }
    if (open) fetchItems()
  }, [open])

  useEffect(() => {
    if (!open) return

    if (editingReport) {
      // Normalize dateTime format for datetime-local input
      let normalizedDateTime = editingReport.dateTime
      if (normalizedDateTime) {
        // Remove seconds and timezone info, keep only YYYY-MM-DDTHH:mm format
        normalizedDateTime = normalizedDateTime.substring(0, 16)
      }
      
      setFormData({
        ...editingReport,
        dateTime: normalizedDateTime
      })
      setItemsDamaged(editingReport.damagedItems.length > 0)
    } else {
      setStep(0)
      setFormData({
        name: '',
        studentNo: '',
        courseCode: '',
        instructor: '',
        designation: '',
        dateTime: '',
        location: '',
        contactDetail: '',
        witness: '',
        description: '',
        injuryDetails: '',
        emergencyPersonnel: '',
        emergencyResponse: '',
        reportedBy: '',
        damagedItems: [],
      })
      setItemsDamaged(false)
    }

    setSelectedItemId('')
    setItemSearch('')
    setShowItemDropdown(false)
    setDamagedQuantityInput('1')
    setDamageNotes('')
  }, [open, editingReport])

  const handleInputChange = (key: keyof IncidentReport, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }))
  }

  const getNormalizedDamagedQuantity = (value: string, remainingStock?: number) => {
    const parsedValue = Number(value)
    if (!Number.isFinite(parsedValue)) return 1

    const normalizedValue = Math.max(1, Math.floor(parsedValue))
    if (remainingStock === undefined) {
      return normalizedValue
    }

    return Math.min(normalizedValue, Math.max(1, remainingStock))
  }

  const handleAddDamagedItem = () => {
    if (!selectedItemId) return
    if (!damagedQuantityInput.trim()) return
    
    const item = inventoryItems.find(i => i.id === selectedItemId)
    if (!item) return

    const itemStock = Math.max(0, Number(item.qty ?? 0))
    const alreadyDamagedQty = formData.damagedItems.find(d => d.item_id === selectedItemId)?.quantity ?? 0
    const remainingStock = Math.max(0, itemStock - alreadyDamagedQty)

    const quantityToAdd = getNormalizedDamagedQuantity(damagedQuantityInput, remainingStock)
    if (quantityToAdd > remainingStock) {
      alert(`Only ${remainingStock} unit${remainingStock === 1 ? '' : 's'} available to mark as damaged for this item.`)
      return
    }

    const notesToUse = damageNotes.trim() || 'Damaged during incident'
    const existingIndex = formData.damagedItems.findIndex(d => d.item_id === selectedItemId)

    if (existingIndex >= 0) {
      setFormData(prev => ({
        ...prev,
        damagedItems: prev.damagedItems.map((damaged, idx) =>
          idx === existingIndex
            ? {
                ...damaged,
                quantity: damaged.quantity + quantityToAdd,
                damage_notes: notesToUse !== 'Damaged during incident' ? notesToUse : damaged.damage_notes,
              }
            : damaged
        )
      }))
    } else {
      const newDamagedItem: DamagedItem = {
        item_id: item.id,
        item_name: item.item_name,
        control_id: item.control_id,
        quantity: quantityToAdd,
        damage_notes: notesToUse,
      }

      setFormData(prev => ({
        ...prev,
        damagedItems: [...prev.damagedItems, newDamagedItem]
      }))
    }
    
    // Reset selection
    setSelectedItemId('')
    setItemSearch('')
    setShowItemDropdown(false)
    setDamagedQuantityInput('1')
    setDamageNotes('')
  }

  const handleSelectInventoryItem = (item: any) => {
    setSelectedItemId(item.id)
    setItemSearch(`${item.item_name} (#${item.control_id})`)
    setShowItemDropdown(false)
  }

  const handleRemoveDamagedItem = (itemId: string) => {
    setFormData(prev => ({
      ...prev,
      damagedItems: prev.damagedItems.filter(d => d.item_id !== itemId)
    }))
  }

  const handleNext = (e?: React.MouseEvent) => {
    e?.preventDefault()
    e?.stopPropagation()
    if (step < STEPS.length - 1) setStep(step + 1)
  }

  const handlePrev = (e?: React.MouseEvent) => {
    e?.preventDefault()
    e?.stopPropagation()
    if (step > 0) setStep(step - 1)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    // Only submit if we're on the last step
    if (step !== STEPS.length - 1) {
      return
    }

    try {
      setIsSubmitting(true)
      if (onSubmit) await onSubmit(formData)

      // Reset and close
      setStep(0)
      setFormData({
        name: '',
        studentNo: '',
        courseCode: '',
        instructor: '',
        designation: '',
        dateTime: '',
        location: '',
        contactDetail: '',
        witness: '',
        description: '',
        injuryDetails: '',
        emergencyPersonnel: '',
        emergencyResponse: '',
        reportedBy: '',
        damagedItems: [],
      })
      setItemsDamaged(false)
      setSelectedItemId('')
      setItemSearch('')
      setShowItemDropdown(false)
      setDamagedQuantityInput('1')
      setDamageNotes('')
      onClose()
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClose = () => {
    if (isSubmitting) return
    setStep(0)
    setItemsDamaged(false)
    setSelectedItemId('')
    setItemSearch('')
    setShowItemDropdown(false)
    setDamagedQuantityInput('1')
    setDamageNotes('')
    onClose()
  }

  const currentStep = STEPS[step]
  const isFirstStep = step === 0
  const isLastStep = step === STEPS.length - 1

  // Check if current step's required fields are filled
  const isCurrentStepValid = currentStep.required.every((field) => {
    const value = formData[field as keyof IncidentReport]
    if (typeof value === 'string') {
      return value.trim() !== ''
    }
    return true // For non-string fields like damagedItems array
  })

  const normalizedItemSearch = itemSearch.trim().toLowerCase()

  const getItemRemainingStock = (itemId: string) => {
    const item = inventoryItems.find((inventoryItem) => inventoryItem.id === itemId)
    if (!item) return 0

    const stock = Math.max(0, Number(item.qty ?? 0))
    const alreadyDamaged = formData.damagedItems.find((damagedItem) => damagedItem.item_id === itemId)?.quantity ?? 0

    return Math.max(0, stock - alreadyDamaged)
  }

  const filteredInventoryItems = inventoryItems.filter((item) => {
    if (getItemRemainingStock(item.id) <= 0) return false

    if (!normalizedItemSearch) return true

    const itemName = String(item.item_name ?? '').toLowerCase()
    const controlId = String(item.control_id ?? '').toLowerCase()

    return itemName.includes(normalizedItemSearch) || controlId.includes(normalizedItemSearch)
  })

  const selectedItemRemainingStock = selectedItemId ? getItemRemainingStock(selectedItemId) : 0

  const totalDamagedQuantity = formData.damagedItems.reduce(
    (total, item) => total + item.quantity,
    0
  )

  return (
    <Modal open={open} onClose={handleClose} title={editingReport ? `Edit Incident Report - ${currentStep.title}` : currentStep.title} className="max-w-2xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Step 1: Personal Information */}
        {step === 0 && (
          <div className="space-y-3">
            <div>
              <label className="mb-0.5 block text-xs font-medium text-white/60">NAME <span className="text-red-500">*</span></label>
              <Input
                placeholder="Full name"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-0.5 block text-xs font-medium text-white/60">STUDENT NO / EMPLOYEE NO <span className="text-red-500">*</span></label>
              <Input
                placeholder="ID number"
                value={formData.studentNo}
                onChange={(e) => handleInputChange('studentNo', e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-0.5 block text-xs font-medium text-white/60">COURSE AND COURSE CODE <span className="text-red-500">*</span></label>
              <Input
                placeholder="e.g., Chemistry For Engineers (NASC2011)"
                value={formData.courseCode}
                onChange={(e) => handleInputChange('courseCode', e.target.value)}
              />
            </div>
            <div>
              <label className="mb-0.5 block text-xs font-medium text-white/60">DESIGNATION</label>
              <Input
                placeholder="e.g., Student, Professor, Technician"
                value={formData.designation}
                onChange={(e) => handleInputChange('designation', e.target.value)}
              />
            </div>
            <div>
              <label className="mb-0.5 block text-xs font-medium text-white/60">CONTACT DETAIL <span className="text-red-500">*</span></label>
              <Input
                placeholder="Phone or email"
                value={formData.contactDetail}
                onChange={(e) => handleInputChange('contactDetail', e.target.value)}
                required
              />
            </div>
          </div>
        )}

        {/* Step 2: Incident Details */}
        {step === 1 && (
          <div className="space-y-3">
            <div>
              <label className="mb-0.5 block text-xs font-medium text-white/60">DATE AND TIME <span className="text-red-500">*</span></label>
              <Input
                type="datetime-local"
                value={formData.dateTime}
                onChange={(e) => handleInputChange('dateTime', e.target.value)}
              />
            </div>
            <div>
              <label className="mb-0.5 block text-xs font-medium text-white/60">LOCATION <span className="text-red-500">*</span></label>
              <Input
                placeholder="Where did the incident occur?"
                value={formData.location}
                onChange={(e) => handleInputChange('location', e.target.value)}
              />
            </div>
            <div>
              <label className="mb-0.5 block text-xs font-medium text-white/60">WITNESS</label>
              <Input
                placeholder="Other people present (optional)"
                value={formData.witness}
                onChange={(e) => handleInputChange('witness', e.target.value)}
              />
            </div>
            <div>
              <label className="mb-0.5 block text-xs font-medium text-white/60">INSTRUCTOR <span className="text-red-500">*</span></label>
              <Input
                placeholder="If instructor is not present n/a"
                value={formData.instructor}
                onChange={(e) => handleInputChange('instructor', e.target.value)}
                required
              />
            </div>
          </div>
        )}

        {/* Step 3: Description */}
        {step === 2 && (
          <div className="space-y-3">
            <div>
              <label className="mb-0.5 block text-xs font-medium text-white/60">DESCRIPTION OF INCIDENT <span className="text-red-500">*</span></label>
              <textarea
                placeholder="Detailed description of what happened"
                value={formData.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-white/30 focus:outline-none"
                rows={4}
              />
            </div>
            <div>
              <label className="mb-0.5 block text-xs font-medium text-white/60">DID THE INCIDENT RESULT IN INJURY? (If yes, describe)</label>
              <textarea
                placeholder="Describe any injuries or 'No injuries'"
                value={formData.injuryDetails}
                onChange={(e) => handleInputChange('injuryDetails', e.target.value)}
                className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-white/30 focus:outline-none"
                rows={3}
              />
            </div>

            {/* Damaged Items Section */}
            <div className="pt-2 border-t border-white/10">
              <label className="flex items-center gap-2 mb-2 text-sm text-white/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={itemsDamaged}
                  onChange={(e) => {
                    setItemsDamaged(e.target.checked)
                    if (!e.target.checked) {
                      setSelectedItemId('')
                      setItemSearch('')
                      setShowItemDropdown(false)
                      setDamagedQuantityInput('1')
                    }
                  }}
                  className="rounded"
                />
                Were any items/equipment damaged in this incident?
              </label>

              {itemsDamaged && (
                <div className="space-y-3 mt-3 p-3 rounded-lg bg-white/5 border border-white/10">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <div>
                      <label className="mb-0.5 block text-xs font-medium text-white/60">SELECT ITEM</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={itemSearch}
                          onChange={(e) => {
                            setItemSearch(e.target.value)
                            setSelectedItemId('')
                            setShowItemDropdown(true)
                          }}
                          onFocus={() => setShowItemDropdown(true)}
                          onBlur={() => {
                            setTimeout(() => setShowItemDropdown(false), 120)
                          }}
                          placeholder="Search by item name or control #"
                          className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 pr-9 text-sm text-white placeholder:text-white/40 focus:border-white/30 focus:outline-none"
                        />

                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => setShowItemDropdown((prev) => !prev)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-white/60 hover:text-white"
                          aria-label="Toggle item options"
                        >
                          <ChevronDown size={14} />
                        </button>

                        {showItemDropdown && (
                          <div className="absolute z-20 mt-1 max-h-44 w-full overflow-y-auto rounded-lg border border-white/10 bg-neutral-900/95 p-1 shadow-[0_10px_30px_rgba(0,0,0,.45)]">
                            {filteredInventoryItems.length === 0 ? (
                              <div className="px-2 py-2 text-xs text-white/50">No matching items found</div>
                            ) : (
                              filteredInventoryItems.map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault()
                                    handleSelectInventoryItem(item)
                                  }}
                                  className="flex w-full items-start justify-between gap-2 rounded-md px-2 py-2 text-left hover:bg-white/10"
                                >
                                  <span className="text-sm text-white">{item.item_name}</span>
                                  <span className="text-xs text-white/50">#{item.control_id}</span>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="mb-0.5 block text-xs font-medium text-white/60">QUANTITY DAMAGED</label>
                      <Input
                        type="number"
                        min={1}
                        max={selectedItemId ? selectedItemRemainingStock : undefined}
                        step={1}
                        value={damagedQuantityInput}
                        onChange={(e) => {
                          const nextValue = e.target.value

                          if (nextValue === '') {
                            setDamagedQuantityInput('')
                            return
                          }

                          if (!/^\d+$/.test(nextValue)) {
                            return
                          }

                          setDamagedQuantityInput(nextValue)
                        }}
                        onBlur={() => {
                          const normalizedValue = getNormalizedDamagedQuantity(
                            damagedQuantityInput,
                            selectedItemId ? selectedItemRemainingStock : undefined
                          )
                          setDamagedQuantityInput(String(normalizedValue))
                        }}
                      />
                      {selectedItemId && (
                        <div className="mt-1 text-xs text-white/60">Remaining stock available: {selectedItemRemainingStock}</div>
                      )}
                    </div>
                    <div className="md:col-span-3">
                      <label className="mb-0.5 block text-xs font-medium text-white/60">DAMAGE NOTES (Optional)</label>
                      <Input
                        placeholder="e.g., Glass shattered"
                        value={damageNotes}
                        onChange={(e) => setDamageNotes(e.target.value)}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddDamagedItem}
                    disabled={!selectedItemId}
                    className="text-xs px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed text-white"
                  >
                    Add Item
                  </button>

                  {/* List of added damaged items */}
                  {formData.damagedItems.length > 0 && (
                    <div className="mt-3 space-y-2">
                      <div className="text-xs font-medium text-white/60">
                        DAMAGED ITEMS ({formData.damagedItems.length} item type{formData.damagedItems.length > 1 ? 's' : ''} / {totalDamagedQuantity} unit{totalDamagedQuantity > 1 ? 's' : ''})
                      </div>
                      <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                        {formData.damagedItems.map((item, idx) => (
                          <div
                            key={`${item.item_id}-${idx}`}
                            className="flex items-start justify-between gap-2 p-2 rounded bg-white/5 border border-white/10"
                          >
                            <div className="flex-1">
                              <div className="text-sm text-white">{item.item_name}</div>
                              <div className="text-xs text-white/50">#{item.control_id}</div>
                              <div className="text-xs text-orange-300 mt-1">Quantity damaged: {item.quantity}</div>
                              {item.damage_notes && (
                                <div className="text-xs text-white/60 mt-1">{item.damage_notes}</div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveDamagedItem(item.item_id)}
                              className="text-red-400 hover:text-red-300 p-1"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Step 4: Response */}
        {step === 3 && (
          <div className="space-y-3">
            <div>
              <label className="mb-0.5 block text-xs font-medium text-white/60">EMERGENCY PERSONNEL NOTIFIED</label>
              <Input
                placeholder="N/A if none"
                value={formData.emergencyPersonnel}
                onChange={(e) => handleInputChange('emergencyPersonnel', e.target.value)}
              />
            </div>
            <div>
              <label className="mb-0.5 block text-xs font-medium text-white/60">EMERGENCY RESPONSE INFORMATION</label>
              <textarea
                placeholder="Response details or N/A if none"
                value={formData.emergencyResponse}
                onChange={(e) => handleInputChange('emergencyResponse', e.target.value)}
                className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-white/30 focus:outline-none"
                rows={3}
              />
            </div>
            <div>
              <label className="mb-0.5 block text-xs font-medium text-white/60">INCIDENT REPORTED BY <span className="text-red-500">*</span></label>
              <Input
                placeholder="Name of person submitting this report"
                value={formData.reportedBy}
                onChange={(e) => handleInputChange('reportedBy', e.target.value)}
              />
            </div>
          </div>
        )}

        {/* Navigation and Submit */}
        <div className="flex items-center justify-between gap-3 pt-4 border-t border-white/10">
          <button
            type="button"
            onClick={(e) => handlePrev(e)}
            disabled={isFirstStep || isSubmitting}
            className="flex items-center gap-1 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-50 disabled:cursor-not-allowed px-3 py-2 text-sm text-white"
          >
            <ChevronLeft size={16} />
            Previous
          </button>

          <div className="flex items-center gap-1">
            {STEPS.map((_, idx) => (
              <div
                key={idx}
                className={`h-2 rounded-full transition-all ${
                  idx === step ? 'bg-orange-500 w-8' : 'bg-white/20 w-2'
                }`}
              />
            ))}
          </div>

          {isLastStep ? (
            <button
              type="submit"
              disabled={!isCurrentStepValid || isSubmitting}
              className={`rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 ${isSubmitting ? 'bg-orange-500 scale-105 shadow-lg shadow-orange-500/30' : 'bg-orange-600 hover:bg-orange-700'}`}
            >
              <span className="inline-flex items-center gap-2">
                {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : null}
                {isSubmitting ? 'Saving...' : editingReport ? 'Save Changes' : 'Submit Report'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => handleNext(e)}
              disabled={!isCurrentStepValid || isSubmitting}
              className="flex items-center gap-1 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed px-3 py-2 text-sm text-white font-medium"
            >
              Next
              <ChevronRight size={16} />
            </button>
          )}
        </div>
      </form>
    </Modal>
  )
}
