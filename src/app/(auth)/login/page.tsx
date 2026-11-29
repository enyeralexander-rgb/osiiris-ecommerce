'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Button, Input, Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui'
import { loginWithCredentials, loginWithGoogle, checkEmailExists } from '@/actions/auth.actions'

function LoginForm() {
  const searchParams = useSearchParams()
  const rawCallback = searchParams.get('callbackUrl') || '/'
  const callbackUrl = rawCallback.startsWith('/') && !rawCallback.startsWith('//')
    ? rawCallback
    : '/'
  const [error, setError] = useState<string | null>(null)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState('')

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
    
    // Check if email exists
    const result = await checkEmailExists(email)
    if (result.success && !result.exists) {
      setEmailError('Este email no está registrado')
    } else {
      setEmailError(null)
    }
  }

  async function handleSubmit(formData: FormData) {
    setIsLoading(true)
    setError(null)

    try {
      const result = await loginWithCredentials(formData, callbackUrl)
      if (result?.error) {
        setError(result.error)
        setIsLoading(false)
      } else if (result?.success) {
        window.location.href = callbackUrl || '/'
      }
    } catch (e) {
      const err = e as Error & { digest?: string }
      // NEXT_REDIRECT es el comportamiento normal post-login exitoso
      if (err?.digest?.startsWith('NEXT_REDIRECT') || err?.message?.includes('NEXT_REDIRECT')) {
        window.location.href = callbackUrl || '/'
        return
      }
      setError('Error al iniciar sesión. Verifica tu conexión e intenta de nuevo.')
      setIsLoading(false)
    }
  }

  async function handleGoogleLogin() {
    setIsLoading(true)
    try {
      await loginWithGoogle(callbackUrl)
    } catch {
      setError('Error al iniciar sesión con Google')
      setIsLoading(false)
    }
  }

  return (
    <Card className="w-full max-w-md bg-black text-white border-gray-800 animate-scale-in">
      <CardHeader className="text-center">
        <Link href="/" className="inline-block mb-4">
          <span className="text-2xl font-bold tracking-tight">OSIIRIS</span>
        </Link>
        <CardTitle className="text-2xl font-bold">Bienvenido</CardTitle>
        <CardDescription>Inicia sesión en tu cuenta</CardDescription>
      </CardHeader>
      
      <CardContent>
        <form action={handleSubmit} className="space-y-4">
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
                autoComplete="current-password"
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
            <div className="flex justify-end mt-2">
              <Link
                href="/olvide-password"
                className="text-sm font-medium text-[--color-accent] hover:underline"
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </div>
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
            INICIAR SESIÓN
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
          ¿No tienes cuenta?{' '}
          <Link 
            href="/register" 
            className="text-[--color-accent] hover:underline font-medium"
          >
            Regístrate
          </Link>
        </p>
      </CardFooter>
    </Card>
  )
}

function LoginFormSkeleton() {
  return (
    <Card className="w-full max-w-md bg-black text-white border-gray-800">
      <CardHeader className="text-center">
        <div className="h-8 w-32 mx-auto bg-white/10 rounded skeleton-shimmer" />
        <div className="h-4 w-48 mx-auto mt-2 bg-white/10 rounded skeleton-shimmer" />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="h-12 bg-white/10 rounded skeleton-shimmer" />
        <div className="h-12 bg-white/10 rounded skeleton-shimmer" />
        <div className="h-12 bg-white/10 rounded skeleton-shimmer" />
      </CardContent>
    </Card>
  )
}

export default function LoginPage() {
  return (
    <div className="min-h-[calc(100vh-6rem)] flex items-center justify-center p-4">
      <Suspense fallback={<LoginFormSkeleton />}>
        <LoginForm />
      </Suspense>
    </div>
  )
}
