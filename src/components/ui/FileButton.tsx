import type { ReactNode } from 'react'

interface FileButtonProps {
  accept: string
  children: ReactNode
  className: string
  disabled?: boolean
  label: string
  onSelect: (file: File) => void
}

export function FileButton({ accept, children, className, disabled, label, onSelect }: FileButtonProps) {
  return (
    <label className={`${className} ${disabled ? 'pointer-events-none opacity-60' : 'cursor-pointer'} focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--primary)]`}>
      {children}
      <input
        type="file"
        accept={accept}
        aria-label={label}
        disabled={disabled}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) onSelect(file)
        }}
      />
    </label>
  )
}
