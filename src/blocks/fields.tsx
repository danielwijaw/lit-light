import type { ReactNode } from 'react'

export const inputClass = 'min-h-12 w-full rounded-xl border border-primary/40 bg-card px-4'

export function TextField(p: {
  name: string
  label: string
  value?: string
  max: number
  rows?: number
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-semibold">{p.label}</span>
      {p.rows ? (
        <textarea
          name={p.name}
          rows={p.rows}
          maxLength={p.max}
          defaultValue={p.value}
          className={inputClass}
        />
      ) : (
        <input name={p.name} maxLength={p.max} defaultValue={p.value} className={inputClass} />
      )}
    </label>
  )
}

export function Stack({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3">{children}</div>
}
