import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import { Providers } from '@/components/Providers'
import { ThemeStyleProvider } from '@/components/providers/ThemeStyleProvider'
import { ExchangeRateInitializer } from '@/components/providers/ExchangeRateInitializer'
import { SplashScreen } from '@/components/ui/SplashScreen'
import { StructuredData } from '@/components/seo/StructuredData'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
})

const SITE_URL = 'https://osiiris.com'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'OSIIRIS | Tienda de Ropa en Venezuela',
    template: '%s | OSIIRIS',
  },
  description: 'Descubre piezas exclusivas de moda en OSIIRIS. Tienda online de ropa en Venezuela con las últimas tendencias en vestidos, blusas, pantalones y más.',
  keywords: [
    'moda venezolana',
    'ropa online Venezuela',
    'tienda de ropa Venezuela',
    'vestidos Venezuela',
    'OSIIRIS',
    'moda mujer Venezuela',
    'comprar ropa online',
    'fashion Venezuela',
    'ropa elegante Venezuela',
  ],
  authors: [{ name: 'OSIIRIS', url: SITE_URL }],
  creator: 'OSIIRIS',
  publisher: 'OSIIRIS',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    title: 'OSIIRIS | Tienda de Ropa en Venezuela',
    description: 'Descubre piezas exclusivas diseñadas para quienes buscan distinción. OSIIRIS redefine la moda contemporánea en Venezuela.',
    type: 'website',
    locale: 'es_VE',
    url: SITE_URL,
    siteName: 'OSIIRIS',
    images: [
      {
        url: '/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'OSIIRIS - Tienda de Ropa en Venezuela',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'OSIIRIS | Tienda de Ropa en Venezuela',
    description: 'Descubre piezas exclusivas de moda en OSIIRIS. Envíos a todo Venezuela.',
    images: ['/og-image.jpg'],
    site: '@osiiris',
    creator: '@osiiris',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-touch-icon.png',
    shortcut: '/favicon-32x32.png',
  },
  alternates: {
    canonical: SITE_URL,
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'OSIIRIS',
  url: SITE_URL,
  logo: `${SITE_URL}/logo.png`,
  description: 'Tienda online de ropa y moda en Venezuela.',
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'customer service',
    email: 'soporte@osiiris.com',
    availableLanguage: 'Spanish',
  },
  sameAs: [
    'https://instagram.com/osiiris',
    'https://twitter.com/osiiris',
  ],
}

const websiteSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'OSIIRIS',
  url: SITE_URL,
  potentialAction: {
    '@type': 'SearchAction',
    target: {
      '@type': 'EntryPoint',
      urlTemplate: `${SITE_URL}/catalogo?q={search_term_string}`,
    },
    'query-input': 'required name=search_term_string',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <ThemeStyleProvider />
        <StructuredData data={organizationSchema} />
        <StructuredData data={websiteSchema} />
      </head>
      <body className={`${inter.variable} font-sans antialiased`} suppressHydrationWarning>
        <Providers>
          <ExchangeRateInitializer />
          <SplashScreen />
          {children}
        </Providers>
      </body>
    </html>
  )
}
