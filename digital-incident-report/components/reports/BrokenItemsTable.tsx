'use client'

type BrokenItem = {
  id: string
  item_name: string
  control_id: string
  category: string
  remarks: string
  quantity_broken: number
  date_reported: string
}

export default function BrokenItemsTable({ items }: { items: BrokenItem[] }) {
  const hasData = items && items.length > 0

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

  return (
    <div className="overflow-hidden rounded-b-2xl border border-t-0 border-white/12 bg-white/2 backdrop-blur-sm">
      {/* Head */}
      <div className="hidden lg:grid grid-cols-[1.2fr_1fr_2fr_1.2fr] gap-3 border-b border-white/10 px-5 py-4 text-[11px] font-medium uppercase tracking-[0.08em] text-white/55">
        <div>Item Name</div>
        <div>Control ID</div>
        <div>Category</div>
        <div>Remarks</div>
      </div>

      {/* Body */}
      {!hasData ? (
        <div className="px-5 py-10 text-center text-white/60 text-sm">
          No broken items reported. Good job!
        </div>
      ) : (
        <div className="divide-y divide-white/10">
          {items.map((row) => (
            <div key={row.id} className="grid grid-cols-[1.2fr_1fr_2fr_1.2fr] gap-3 px-5 py-4 items-start">
              <div className="text-white/80 text-sm truncate" title={row.item_name}>
                {row.item_name}
              </div>
              <div className="text-white/80 text-sm truncate" title={row.control_id}>
                {row.control_id}
              </div>
              <div className="text-white/70 text-sm truncate" title={row.category || '—'}>
                {row.category || '—'}
              </div>
              <div className="text-white/70 text-sm truncate" title={row.remarks || '—'}>
                {row.remarks || '—'}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Footer */}
      {hasData && (
        <div className="border-t border-white/10 px-5 py-3 text-xs text-white/60">
          Showing {items.length} broken item{items.length !== 1 ? 's' : ''}
        </div>
      )}
    </div>
  )
}