import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'

// Rutas que siempre están permitidas incluso en modo mantenimiento
const ALLOWED_PATHS = [
  '/admin',
  '/api/auth',
  '/login',
  '/register',
  '/mantenimiento',
  '/_next',
  '/favicon.ico',
]

// Cache para evitar consultas constantes a la DB
let maintenanceMode: boolean | null = null
let lastCheck = 0
const CACHE_TTL = 60000 // 1 minuto

async function checkMaintenanceMode(): Promise<boolean> {
  const now = Date.now()

  if (maintenanceMode !== null && now - lastCheck < CACHE_TTL) {
    return maintenanceMode
  }

  try {
    const baseUrl =
      process.env.NEXTAUTH_URL ??
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000')

    const response = await fetch(`${baseUrl}/api/maintenance-status`, {
      cache: 'no-store',
    })

    if (response.ok) {
      const data = await response.json()
      maintenanceMode = data.maintenanceMode === true
      lastCheck = now
      return maintenanceMode
    }
  } catch (error) {
    console.error('Error checking maintenance mode:', error)
  }

  return false
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // ── Auth protection ──────────────────────────────────────────────────────
  if (pathname.startsWith('/account') || pathname.startsWith('/admin')) {
    // En HTTPS (producción) la cookie se llama __Secure-authjs.session-token
    const secureCookie = request.nextUrl.protocol === 'https:'
    const token = await getToken({
      req: request,
      secret: process.env.AUTH_SECRET,
      secureCookie,
    })

    if (!token) {
      const callbackUrl = encodeURIComponent(pathname)
      return NextResponse.redirect(new URL(`/login?callbackUrl=${callbackUrl}`, request.url))
    }

    if (pathname.startsWith('/admin')) {
      const role = token.role as string | undefined
      if (role !== 'ADMIN' && role !== 'STAFF') {
        return NextResponse.redirect(new URL('/?error=unauthorized', request.url))
      }
    }

    return NextResponse.next()
  }

  // ── Maintenance mode ─────────────────────────────────────────────────────
  const isAllowedPath = ALLOWED_PATHS.some(path => pathname.startsWith(path))

  if (isAllowedPath) {
    return NextResponse.next()
  }

  const isMaintenanceMode = await checkMaintenanceMode()

  if (isMaintenanceMode) {
    return NextResponse.redirect(new URL('/mantenimiento', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
