'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useEffect, useMemo, useState } from 'react'
import {
  Home, Package, ListChecks, FileText, History, Settings, LogOut, ChevronRight
} from 'lucide-react'
import { twMerge } from 'tailwind-merge'

type NavItem = {
  label: string
  href: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  access: 'admin' | 'all'
}

type AccessMode = 'admin' | 'personnel'

const ACCESS_MODE_KEY = 'cdm_access_mode'
const ACCESS_MODE_COOKIE = 'cdm_access_mode'

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', href: '/dashboard', icon: Home, access: 'admin' },
  { label: 'Inventory', href: '/inventory', icon: Package, access: 'admin' },
  { label: 'Tracking', href: '/tracking', icon: ListChecks, access: 'admin' },
  { label: 'Reports', href: '/reports', icon: FileText, access: 'all' },
  { label: 'Update Logs', href: '/update-logs', icon: History, access: 'admin' },
  { label: 'Settings', href: '/settings', icon: Settings, access: 'admin' },
]

export default function Sidebar({ email }: { email: string }) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()
  const [accessMode, setAccessMode] = useState<AccessMode>('admin')

  useEffect(() => {
    const storedMode = typeof window !== 'undefined'
      ? window.localStorage.getItem(ACCESS_MODE_KEY)
      : null

    if (storedMode === 'admin' || storedMode === 'personnel') {
      setAccessMode(storedMode)
      return
    }

    setAccessMode('admin')
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(ACCESS_MODE_KEY, accessMode)
    document.cookie = `${ACCESS_MODE_COOKIE}=${accessMode}; path=/; max-age=31536000; samesite=lax`
    window.dispatchEvent(new CustomEvent('cdm-access-mode-change', { detail: accessMode }))

    if (accessMode === 'personnel' && pathname !== '/reports') {
      router.push('/reports')
    }
  }, [accessMode, pathname, router])

  const visibleNavItems = useMemo(() => {
    if (accessMode === 'admin') return NAV_ITEMS
    return NAV_ITEMS.filter((item) => item.access === 'all')
  }, [accessMode])

  const signOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <aside className="glass h-full w-full p-4">
      {/* Header / Logo */}
      <div className="flex items-center gap-3 px-2">
        <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full ring-1 ring-white/15">
          <Image src="/logo.png" alt="CDM" fill className="object-cover" />
        </div>
        <div className="leading-tight">
          <div className="font-semibold">
            <span className="text-white">CDM</span>{' '}
            <span className="text-brand-500">LabTrack</span>
          </div>
          <div className="text-xs text-white/50">v1.1.2</div>
        </div>
      </div>

      {/* “Preview as” / user */}
      <div className="mt-4 rounded-xl border border-white/10 bg-white/5 px-3 py-3">
        <div className="text-[10px] font-semibold tracking-wide text-white/50">
          PREVIEW AS
        </div>
        <div className="mt-1 text-sm text-white/80 truncate">{email}</div>

        <div className="mt-3 rounded-lg border border-white/10 bg-black/20 p-1">
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => setAccessMode('admin')}
              className={twMerge(
                'rounded-md px-2 py-1.5 text-xs font-medium transition-colors',
                accessMode === 'admin'
                  ? 'bg-white text-black'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
              )}
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => setAccessMode('personnel')}
              className={twMerge(
                'rounded-md px-2 py-1.5 text-xs font-medium transition-colors',
                accessMode === 'personnel'
                  ? 'bg-white text-black'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
              )}
            >
              Personnel
            </button>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="mt-4 grid gap-1">
        {visibleNavItems.map(({ href, label, icon: Icon }) => {
          const isActive =
            href === '/dashboard'
              ? pathname === '/dashboard'
              : pathname.startsWith(href)

          return (
            <Link
              key={href}
              href={href}
              className={twMerge(
                'group flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition',
                'text-white/80 hover:bg-white/10 hover:text-white',
                isActive && 'bg-white/10 text-white'
              )}
            >
              <Icon size={18} className="shrink-0 text-white/70 group-hover:text-white" />
              <span className="flex-1">{label}</span>
              <ChevronRight
                size={16}
                className={twMerge(
                  'opacity-0 transition group-hover:opacity-100',
                  isActive && 'opacity-100'
                )}
              />
            </Link>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="mt-4 border-t border-white/10 pt-4">
        <button
          onClick={signOut}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-white/80 hover:bg-white/10 hover:text-white"
        >
          <LogOut size={18} />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  )
}