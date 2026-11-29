'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Button, Input, Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui'
import { requestPasswordReset } from '@/actions/auth.actions'
import { toast } from 'sonner'
import { motion } from 'framer-motion'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) {
      toast.error('Por favor ingresa tu email')
      return
    }

    setIsLoading(true)
    const result = await requestPasswordReset(email)
    setIsLoading(false)

    if (result.success) {
      setIsSuccess(true)
    } else {
      toast.error(result.error || 'Error al procesar la solicitud')
    }
  }

  return (
    <div className="min-h-[calc(100vh-6rem)] flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-black text-white border-gray-800 animate-scale-in">
        <CardHeader className="text-center">
          <Link href="/" className="inline-block mb-4">
            <span className="text-2xl font-bold tracking-tight">OSIIRIS</span>
          </Link>
          <CardTitle className="text-2xl font-bold">Recuperar Contraseña</CardTitle>
          <CardDescription>Te enviaremos las instrucciones por correo</CardDescription>
        </CardHeader>
        
        <CardContent>
          {isSuccess ? (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center py-6"
            >
              <div className="w-16 h-16 bg-[--color-success]/10 text-[--color-success] rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h3 className="text-lg font-medium mb-2">¡Correo Enviado!</h3>
              <p className="text-white/70">
                Hemos enviado un enlace de recuperación a <strong>{email}</strong>. Revisa tu bandeja de entrada o buzón de spam.
              </p>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Email</label>
                <Input
                  type="email"
                  placeholder="tu@email.com"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <Button 
                type="submit" 
                className="w-full" 
                isLoading={isLoading}
              >
                Enviar enlace
              </Button>
            </form>
          )}
        </CardContent>

        <CardFooter className="justify-center border-t border-[--color-border] mt-6 pt-6">
          <p className="text-sm text-white/70">
            ¿Recordaste tu contraseña?{' '}
            <Link 
              href="/login" 
              className="text-[--color-accent] hover:underline font-medium"
            >
              Inicia sesión
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  )
}
