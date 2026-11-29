'use client'

import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

interface GlowOrbsProps {
  enabled?: boolean
  className?: string
}

export function GlowOrbs({ enabled = true, className }: GlowOrbsProps) {
  const [mounted, setMounted] = useState(false)

  // Avoid hydration mismatch
  useEffect(() => {
    setMounted(true)
  }, [])

  if (!enabled || !mounted) return null

  return (
    <div className={cn("fixed inset-0 pointer-events-none overflow-hidden -z-10", className)}>
      {/* Orb 1: Top Right */}
      <motion.div
        className="absolute top-[-10%] right-[-5%] w-[40vw] h-[40vw] rounded-full mix-blend-screen opacity-50 glow-orb"
        style={{
          background: 'var(--glow-orb-primary, rgba(0, 113, 227, 0.15))',
          filter: 'blur(100px)',
        }}
        animate={{
          x: [0, 50, 0, -50, 0],
          y: [0, 30, 0, -30, 0],
          scale: [1, 1.1, 1, 0.9, 1],
        }}
        transition={{
          duration: 15,
          repeat: Infinity,
          ease: "linear"
        }}
      />
      
      {/* Orb 2: Bottom Left */}
      <motion.div
        className="absolute bottom-[-10%] left-[-10%] w-[50vw] h-[50vw] rounded-full mix-blend-screen opacity-40 glow-orb-secondary"
        style={{
          background: 'var(--glow-orb-secondary, rgba(0, 113, 227, 0.08))',
          filter: 'blur(120px)',
        }}
        animate={{
          x: [0, -40, 0, 40, 0],
          y: [0, -50, 0, 50, 0],
          scale: [1, 0.8, 1, 1.2, 1],
        }}
        transition={{
          duration: 20,
          repeat: Infinity,
          ease: "linear",
          delay: 2
        }}
      />
      
      {/* Orb 3: Center */}
      <motion.div
        className="absolute top-[30%] left-[30%] w-[30vw] h-[30vw] rounded-full mix-blend-screen opacity-30 glow-orb"
        style={{
          background: 'var(--glow-orb-primary, rgba(0, 113, 227, 0.15))',
          filter: 'blur(100px)',
        }}
        animate={{
          x: [0, 30, -30, 0],
          y: [0, -30, 30, 0],
        }}
        transition={{
          duration: 18,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 5
        }}
      />
    </div>
  )
}
