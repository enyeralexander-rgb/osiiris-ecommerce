'use client'

import { motion } from 'framer-motion'
import { ReactNode } from 'react'

interface VogueRevealProps {
  children: ReactNode
  className?: string
  delay?: number
  duration?: number
}

export function VogueReveal({ 
  children, 
  className = '', 
  delay = 0,
  duration = 0.8 
}: VogueRevealProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30, filter: 'blur(10px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ 
        duration, 
        delay, 
        ease: [0.16, 1, 0.3, 1] // Liquid Ease
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
