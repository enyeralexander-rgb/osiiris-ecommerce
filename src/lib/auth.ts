import NextAuth from 'next-auth'
import Google from 'next-auth/providers/google'
import Credentials from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { SqlAdapter } from '@/lib/auth-adapter-sql'
import { queryOne } from '@/lib/db'
import type { Role } from '@/types/auth'

// Extend NextAuth types
declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      email: string
      name?: string | null
      image?: string | null
      role: Role
      isBlacklisted: boolean
    }
  }
  
  interface User {
    role?: Role
    isBlacklisted?: boolean
  }
}

// JWT type extension via Session callback

if (process.env.NODE_ENV === 'development') {
  console.log('OSIIRIS Auth: Checking Secret...', !!process.env.AUTH_SECRET)
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  adapter: SqlAdapter(),
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60,
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      // Fix: explicitly declare PKCE + state checks to prevent InvalidCheck
      // error on Vercel ('pkceCodeVerifier could not be parsed').
      // trustHost: true (global) ensures cookies are parsed correctly.
      checks: ['pkce', 'state'],
      authorization: {
        params: {
          prompt: 'consent',
          access_type: 'offline',
          response_type: 'code',
        },
      },
    }),
    
    // Credentials (Email/Password)
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Email y contraseña son requeridos')
        }

        const email = credentials.email as string
        const password = credentials.password as string

        const user = await queryOne<{
          id: string
          email: string
          name: string | null
          image: string | null
          password: string | null
          role: Role
          isBlacklisted: boolean
        }>('SELECT id, email, name, image, password, role, "isBlacklisted" FROM "User" WHERE email = $1', [email])

        if (!user || !user.password) {
          throw new Error('Credenciales inválidas')
        }

        if (user.isBlacklisted) {
          throw new Error('Tu cuenta ha sido suspendida')
        }

        const isPasswordValid = await bcrypt.compare(password, user.password)

        if (!isPasswordValid) {
          throw new Error('Credenciales inválidas')
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          isBlacklisted: user.isBlacklisted,
        }
      },
    }),
  ],
  callbacks: {
    async signIn({ user }) {
      // Check if user is blacklisted
      if (user && 'isBlacklisted' in user && user.isBlacklisted) {
        return false
      }
      return true
    },
    
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id
        token.role = user.role
        token.isBlacklisted = user.isBlacklisted
      }
      
      // Fetch role from DB if not present (for OAuth users)
      if (token.id && !token.role) {
        const dbUser = await queryOne<{ role: Role; isBlacklisted: boolean }>(
          'SELECT role, "isBlacklisted" FROM "User" WHERE id = $1',
          [token.id as string]
        )
        if (dbUser) {
          token.role = dbUser.role
          token.isBlacklisted = dbUser.isBlacklisted
        }
      }
      
      // Handle session updates
      if (trigger === 'update' && session) {
        token.name = session.user?.name
        token.image = session.user?.image
      }
      
      return token
    },
    
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string
        session.user.role = (token.role as Role) || 'USER'
        session.user.isBlacklisted = (token.isBlacklisted as boolean) || false
      }
      return session
    },
  },
  cookies: {
    sessionToken: {
      options: { httpOnly: true, sameSite: 'lax' as const, path: '/', secure: process.env.NODE_ENV === 'production' },
    },
  },
  events: {
    // events.createUser is redundant because SqlAdapter already handles wishlist creation atomically.
  },
})
