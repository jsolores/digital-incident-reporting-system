'use client'

// PLACEHOLDER ONLY not linked yet 

export default function DoughnutPlaceholder({
  total,
  label = 'TOTAL',
}: {
  total: number
  label?: string
}) {
  return (
    <div className="mx-auto flex h-72 w-72 items-center justify-center">
      <div className="relative h-full w-full">
        <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(56,80,130,0.12)_0%,rgba(0,0,0,0)_62%)]" />
        <div className="absolute inset-[12%] rounded-full border-24 border-white/8" />
        {/* Center */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="text-4xl font-extrabold leading-none text-white">{total}</div>
          <div className="mt-2 text-xs leading-none tracking-[0.22em] text-white/60">{label}</div>
        </div>
      </div>
    </div>
  )
}