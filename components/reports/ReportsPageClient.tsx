'use client'

import { useState } from 'react'
import ReportsHeaderActions from '@/components/reports/ReportsHeaderActions'
import ReportsStatCard from '@/components/reports/ReportsStatCard'
import DoughnutPlaceholder from '@/components/reports/DoughnutPlaceholder'
import ReportsTab from '@/components/reports/ReportsTab'
import { Package, Activity, ClipboardList, AlertOctagon } from 'lucide-react'

export default function ReportsPageClient() {
  const [brokenItemsCount, setBrokenItemsCount] = useState(0)
  const [totalItems] = useState(0)

  return (
    <main className="hide-scrollbar col-span-12 h-full space-y-6 overflow-y-auto pr-1 md:col-span-9">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold">Reports</h1>
        </div>
        <ReportsHeaderActions />
      </div>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ReportsStatCard icon={<Package />} value={totalItems} label="Total Items" />
        <ReportsStatCard icon={<Activity />} value={0} label="Available" />
        <ReportsStatCard icon={<ClipboardList />} value={0} label="In Use" />
        <ReportsStatCard icon={<AlertOctagon />} value={brokenItemsCount} label="Broken" />
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <div className="glass p-6 min-h-80">
          <h2 className="text-sm font-semibold text-white/80">Item Condition</h2>
          <div className="mt-6">
            <DoughnutPlaceholder total={totalItems} label="TOTAL" />
          </div>
        </div>

        <div className="glass p-6 min-h-80">
          <h2 className="text-sm font-semibold text-white/80">Inventory by Location</h2>
          <div className="mt-6 text-white/50">Connect to data later.</div>
        </div>
      </section>

      <ReportsTab onBrokenItemsUpdate={setBrokenItemsCount} />
    </main>
  )
}
