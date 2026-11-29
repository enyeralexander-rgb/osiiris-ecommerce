'use client'

import { forwardRef, type InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
}

/** Deriva autocomplete por defecto según type y name */
function getDefaultAutocomplete(type: string, name?: string): string {
  if (name) {
    const n = name.toLowerCase()
    if (n.includes('email')) return 'email'
    if (n.includes('password')) return name.includes('confirm') ? 'new-password' : 'current-password'
    if (n.includes('name') && n.includes('first')) return 'given-name'
    if (n.includes('name') && n.includes('last')) return 'family-name'
    if (n.includes('phone') || n.includes('tel')) return 'tel'
    if (n.includes('address')) return 'street-address'
  }
  if (type === 'email') return 'email'
  if (type === 'password') return 'current-password'
  if (type === 'tel') return 'tel'
  return 'on'
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, hint, type = 'text', id, name, autoComplete: autoCompleteProp, ...props }, ref) => {
    const inputId = id || label?.toLowerCase().replace(/\s+/g, '-')
    const autoComplete = autoCompleteProp ?? getDefaultAutocomplete(type, name)

    return (
      <div className="w-full">
        {label && (
          <label 
            htmlFor={inputId}
            className="block text-sm font-medium text-[--color-foreground] mb-1.5"
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          type={type}
          name={name}
          autoComplete={autoComplete}
          className={cn(
            'input-flat w-full h-12 px-4 bg-white text-black placeholder:text-gray-400 border border-gray-300',
            error && 'border-[--color-error] focus:border-[--color-error] text-[--color-error]',
            className
          )}
          {...props}
        />
        {error && (
          <p className="mt-1.5 text-sm text-[--color-error]">{error}</p>
        )}
        {hint && !error && (
          <p className="mt-1.5 text-sm text-[--color-muted]">{hint}</p>
        )}
      </div>
    )
  }
)

Input.displayName = 'Input'

export { Input }
