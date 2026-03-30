// components/ui/Input.tsx
import React from 'react'
import { twMerge } from 'tailwind-merge'

export default function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const { className, ...rest } = props
  return (
    <input
      {...rest}
      className={twMerge(
        'w-full rounded-xl bg-white/5 border border-white/10',
        'px-4 py-2 text-sm text-white placeholder-white/40 outline-none',
        'focus:border-white/30',
        className
      )}
    />
  )
}