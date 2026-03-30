import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Sidebar from '@/components/layout/Sidebar'
import ReportsPageClient from '@/components/reports/ReportsPageClient'

export default async function ReportsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  return (
    <div className="h-dvh overflow-hidden">
      <div className="mx-auto h-full w-full px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid h-[calc(100dvh-48px)] grid-cols-12 gap-6 items-stretch">
          {/* Sidebar */}
          <aside className="col-span-12 h-full md:col-span-3 lg:col-span-3">
            <Sidebar email={user.email ?? 'Tester'} />
          </aside>

          <ReportsPageClient />
        </div>
      </div>
    </div>
  )
}