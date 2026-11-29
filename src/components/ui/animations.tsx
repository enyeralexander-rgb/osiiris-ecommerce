'use client'

import { motion } from 'framer-motion'
import type { HTMLMotionProps } from 'framer-motion'

// ── Easing Vogue — "heavy" cubic bezier editorial ─────────────────────────
export const VOGUE_EASE = [0.16, 1, 0.3, 1] as const
export const VOGUE_DURATION = 1.2

// ─────────────────────────────────────────────────────────────────────────────
// 1. VogueReveal — Scroll reveal con fade-up y easing editorial
// ─────────────────────────────────────────────────────────────────────────────

interface VogueRevealProps {
  children: React.ReactNode
  delay?: number
  className?: string
  /** Eje de entrada: 'up' (por defecto) | 'left' | 'right' | 'none' */
  direction?: 'up' | 'left' | 'right' | 'none'
}

export function VogueReveal({
  children,
  delay = 0,
  className = '',
  direction = 'up',
}: VogueRevealProps) {
  const variants = {
    hidden: {
      opacity: 0,
      y: direction === 'up' ? 24 : 0,
      x: direction === 'left' ? -24 : direction === 'right' ? 24 : 0,
    },
    visible: {
      opacity: 1,
      y: 0,
      x: 0,
      transition: {
        duration: VOGUE_DURATION,
        delay,
        ease: VOGUE_EASE,
      },
    },
  }

  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-40px' }}
      variants={variants}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. VogueButton — Botón con whileTap scale y feedback táctil
// ─────────────────────────────────────────────────────────────────────────────

interface VogueButtonProps extends HTMLMotionProps<'button'> {
  children: React.ReactNode
  className?: string
  tapScale?: number
}

export function VogueButton({
  children,
  className = '',
  tapScale = 0.98,
  ...props
}: VogueButtonProps) {
  return (
    <motion.button
      whileTap={{ scale: tapScale }}
      transition={{ duration: 0.1 }}
      className={className}
      {...props}
    >
      {children}
    </motion.button>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. VogueInput — Input con transición de borde inferior al focus
// ─────────────────────────────────────────────────────────────────────────────

interface VogueInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
}

export function VogueInput({ label, className = '', id, ...props }: VogueInputProps) {
  return (
    <div className="relative group">
      {label && (
        <label
          htmlFor={id}
          className="block text-[10px] uppercase font-semibold tracking-widest text-black/40 mb-1"
        >
          {label}
        </label>
      )}
      <input
        id={id}
        className={`
          w-full bg-transparent border-b border-black/20
          py-2 px-0 text-sm text-black placeholder:text-black/30
          outline-none
          transition-[border-color] duration-300
          focus:border-black
          ${className}
        `}
        {...props}
      />
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. Skeleton — Shimmer loader para cards y tablas
// ─────────────────────────────────────────────────────────────────────────────

interface SkeletonProps {
  className?: string
  /** 'card' | 'row' | 'text' | 'image' */
  variant?: 'card' | 'row' | 'text' | 'image' | 'custom'
  count?: number
}

function SkeletonBase({ className = '', style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div
      className={`rounded-none overflow-hidden ${className}`}
      style={{
        background: 'linear-gradient(90deg, #f3f3f3 25%, #e8e8e8 50%, #f3f3f3 75%)',
        backgroundSize: '400% 100%',
        animation: 'osiiris-shimmer 1.8s linear infinite',
        ...style,
      }}
    />
  )
}

export function SkeletonCard() {
  return (
    <div className="space-y-3 border border-black/5 p-4">
      <SkeletonBase className="h-2 w-1/3" />
      <SkeletonBase className="h-40 w-full" />
      <SkeletonBase className="h-2 w-2/3" />
      <SkeletonBase className="h-2 w-1/2" />
    </div>
  )
}

export function SkeletonRow() {
  return (
    <div className="flex items-center gap-4 py-3 border-b border-black/5">
      <SkeletonBase className="w-10 h-10 shrink-0" />
      <div className="flex-1 space-y-2">
        <SkeletonBase className="h-2 w-1/4" />
        <SkeletonBase className="h-2 w-2/3" />
      </div>
      <SkeletonBase className="h-6 w-16" />
    </div>
  )
}

export function SkeletonText({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: lines }).map((_, i) => (
        <SkeletonBase
          key={i}
          className="h-2"
          style={{ width: i === lines - 1 ? '60%' : '100%' } as React.CSSProperties}
        />
      ))}
    </div>
  )
}

export function Skeleton({ variant = 'card', count = 1, className }: SkeletonProps) {
  const items = Array.from({ length: count })
  if (variant === 'row') return <>{items.map((_, i) => <SkeletonRow key={i} />)}</>
  if (variant === 'text') return <SkeletonText lines={count} />
  if (variant === 'image') return <SkeletonBase className={`w-full h-40 ${className}`} />
  if (variant === 'custom') return <SkeletonBase className={className} />
  return <>{items.map((_, i) => <SkeletonCard key={i} />)}</>
}
