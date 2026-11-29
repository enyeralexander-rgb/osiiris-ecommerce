'use client'

import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline' | 'glass' | 'danger' | 'white'
  size?: 'sm' | 'md' | 'lg'
  isLoading?: boolean
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', isLoading, disabled, children, ...props }, ref) => {
    const baseStyles = 'inline-flex items-center justify-center font-bold uppercase tracking-widest transition-fast focus:outline-none flex-shrink-0 disabled:opacity-50 disabled:pointer-events-none rounded-none w-full sm:w-auto min-h-[48px]'
    
    const variants: Record<string, string> = {
      primary: 'bg-black text-white hover:bg-neutral-800 border border-black shadow-none',
      secondary: 'bg-[#F2F2F2] text-black hover:bg-[#E5E5E5] border border-black/10 shadow-none',
      ghost: 'bg-transparent text-black hover:bg-black/5',
      outline: 'bg-transparent text-black border border-black hover:bg-black hover:text-white',
      // glass aliased to outline — flat industrial replacement
      glass: 'bg-transparent text-black border border-black hover:bg-black hover:text-white',
      danger: 'bg-[--color-error] text-white hover:opacity-90',
      white: 'bg-white text-black hover:bg-gray-100 border border-white/20 shadow-none',
    }
    
    const sizes = {
      sm: 'px-3 text-xs gap-1.5',
      md: 'px-5 text-sm gap-2',
      lg: 'px-8 text-base gap-2.5',
    }

    return (
      <button
        ref={ref}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading && (
          <svg 
            className="animate-spin -ml-1 mr-2 h-4 w-4" 
            xmlns="http://www.w3.org/2000/svg" 
            fill="none" 
            viewBox="0 0 24 24"
          >
            <circle 
              className="opacity-25" 
              cx="12" 
              cy="12" 
              r="10" 
              stroke="currentColor" 
              strokeWidth="4"
            />
            <path 
              className="opacity-75" 
              fill="currentColor" 
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        )}
        {children}
      </button>
    )
  }
)

Button.displayName = 'Button'

export { Button }
