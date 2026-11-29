'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Button, Input, Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui'
import { registerUser, loginWithGoogle, checkEmailExists, loginWithCredentials } from '@/actions/auth.actions'

export default function RegisterPage() {
  const [error, setError] = useState<string | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  
  // Form state
  const [email, setEmail] = useState('')
  const [cedula, setCedula] = useState('')
  const [cedulaError, setCedulaError] = useState<string | null>(null)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  
  // Password validation state
  const [passwordValidation, setPasswordValidation] = useState({
    minLength: false,
    hasNumber: false,
    hasSpecial: false,
  })
  const [passwordsMatch, setPasswordsMatch] = useState(true)
  const [acceptedTerms, setAcceptedTerms] = useState(false)

  const validateEmail = (value: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(value)
  }

  const handleEmailBlur = async () => {
    if (!email) {
      setEmailError('El email es requerido')
      return
    }
    if (!validateEmail(email)) {
      setEmailError('Email inválido')
      return
    }
    
    const result = await checkEmailExists(email)
    if (result.success && result.exists) {
      setEmailError('Este email ya está registrado')
    } else {
      setEmailError(null)
    }
  }

  // Validate password in real-time
  useEffect(() => {
    setPasswordValidation({
      minLength: password.length >= 8,
      hasNumber: /\d/.test(password),
      hasSpecial: /[@$!%*?&.]/.test(password),
    })
  }, [password])

  // Check passwords match
  useEffect(() => {
    if (confirmPassword) {
      setPasswordsMatch(password === confirmPassword)
    }
  }, [password, confirmPassword])

  const isPasswordValid = passwordValidation.minLength && passwordValidation.hasNumber && passwordValidation.hasSpecial

  async function handleSubmit(formData: FormData) {
    // Client-side validation first
    if (!acceptedTerms) {
      setError('Debes aceptar los Términos y Condiciones para continuar')
      return
    }
    if (!isPasswordValid) {
      setError('La contraseña no cumple con los requisitos')
      return
    }
    if (!passwordsMatch) {
      setError('Las contraseñas no coinciden')
      return
    }
    if (emailError) {
      return
    }
    if (!cedula || cedula.length < 6) {
      setCedulaError('La cédula es muy corta')
      return
    }
    if (cedulaError) {
      return
    }

    setIsLoading(true)
    setError(null)
    
    const result = await registerUser(formData)
    
    if (result.success) {
      // Auto login after registration
      try {
        await loginWithCredentials(formData)
        // Redirect to home page
        window.location.href = '/'
      } catch {
        // If auto-login fails, redirect to home anyway
        window.location.href = '/'
      }
    } else {
      setError(result.error || 'Error al crear la cuenta')
      setIsLoading(false)
    }
  }

  async function handleGoogleLogin() {
    setIsLoading(true)
    try {
      await loginWithGoogle()
    } catch {
      setError('Error al registrarse con Google')
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-[calc(100vh-6rem)] flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-black text-white border-gray-800 animate-scale-in">
        <CardHeader className="text-center">
          <Link href="/" className="inline-block mb-4">
            <span className="text-2xl font-bold tracking-tight">OSIIRIS</span>
          </Link>
          <CardTitle className="text-2xl font-bold">Crear Cuenta</CardTitle>
          <CardDescription>Únete a OSIIRIS y descubre la moda</CardDescription>
        </CardHeader>
        
        <CardContent>
          <form action={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Nombre</label>
                <Input
                  name="name"
                  type="text"
                  placeholder="Tu nombre"
                  required
                  autoComplete="given-name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Apellido</label>
                <Input
                  name="lastName"
                  type="text"
                  placeholder="Tu apellido"
                  required
                  autoComplete="family-name"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Cédula</label>
                <Input
                  name="cedula"
                  type="text"
                  placeholder="V-12345678"
                  required
                  value={cedula}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase().replace(/[^VEJ0-9-]/g, '')
                    setCedula(val)
                    setCedulaError(null)
                  }}
                  className={cedulaError ? 'border-[--color-error]' : ''}
                />
                {cedulaError && (
                  <p className="text-xs text-[--color-error] mt-1">{cedulaError}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Teléfono</label>
                <Input
                  name="phone"
                  type="tel"
                  placeholder="0414-1234567"
                  required
                  autoComplete="tel"
                />
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-2">Email</label>
              <Input
                name="email"
                type="email"
                placeholder="tu@email.com"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setEmailError(null)
                }}
                onBlur={handleEmailBlur}
                className={emailError ? 'border-[--color-error]' : ''}
              />
              {emailError && (
                <p className="text-xs text-[--color-error] mt-1">{emailError}</p>
              )}
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-2">Contraseña</label>
              <div className="relative">
                <Input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 transition-colors"
                >
                  {showPassword ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
              
              {/* Password Requirements */}
              <div className="mt-2 space-y-1 text-xs">
                <div className={`flex items-center gap-2 ${passwordValidation.minLength ? 'text-[--color-success]' : 'text-white/70'}`}>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    {passwordValidation.minLength ? (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    ) : (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    )}
                  </svg>
                  Mínimo 8 caracteres
                </div>
                <div className={`flex items-center gap-2 ${passwordValidation.hasNumber ? 'text-[--color-success]' : 'text-white/70'}`}>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    {passwordValidation.hasNumber ? (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    ) : (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    )}
                  </svg>
                  Al menos 1 número
                </div>
                <div className={`flex items-center gap-2 ${passwordValidation.hasSpecial ? 'text-[--color-success]' : 'text-white/70'}`}>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    {passwordValidation.hasSpecial ? (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    ) : (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    )}
                  </svg>
                  Al menos 1 carácter especial (@$!%*?&.)
                </div>
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-2">Confirmar contraseña</label>
              <div className="relative">
                <Input
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={`pr-12 ${confirmPassword && !passwordsMatch ? 'border-[--color-error]' : ''}`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 transition-colors"
                >
                  {showConfirmPassword ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
              {confirmPassword && !passwordsMatch && (
                <p className="text-xs text-[--color-error] mt-1">Las contraseñas no coinciden</p>
              )}
            </div>

            {/* Terms and Conditions Checkbox */}
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                id="terms"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-1 w-4 h-4 rounded border-subtle bg-black/5 text-[--color-accent] focus:ring-[--color-accent] focus:ring-offset-0"
              />
              <label htmlFor="terms" className="text-sm text-white/70">
                Acepto los{' '}
                <Link href="/terminos" className="text-[--color-accent] hover:underline" target="_blank">
                  Términos y Condiciones
                </Link>
                {' '}y la{' '}
                <Link href="/privacidad" className="text-[--color-accent] hover:underline" target="_blank">
                  Política de Privacidad
                </Link>
              </label>
            </div>

            {error && (
              <div className="p-3 rounded-none bg-[--color-error]/10 text-[--color-error] text-sm">
                {error}
              </div>
            )}

            <Button
              type="submit"
              variant="white"
              className="w-full text-center justify-center font-bold"
              isLoading={isLoading}
            >
              CREAR CUENTA
            </Button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t border-white/10" />
            </div>
            <div className="relative flex justify-center text-xs tracking-widest uppercase">
              <span className="px-4 bg-black text-white/50">
                O
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isLoading}
            className="w-full h-12 flex items-center justify-center gap-3 bg-white border border-black text-black font-sans uppercase tracking-widest text-xs font-medium hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg className="w-4 h-4 text-black grayscale opacity-80" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            CONTINUAR CON GOOGLE
          </button>
        </CardContent>

        <CardFooter className="justify-center">
          <p className="text-sm text-white/70">
            ¿Ya tienes cuenta?{' '}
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
