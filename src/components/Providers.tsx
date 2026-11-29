'use client'

import { SessionProvider } from 'next-auth/react'
import { AppProgressBar as ProgressBar } from 'next-nprogress-bar'
interface ProvidersProps {
  children: React.ReactNode
}

export function Providers({ children }: ProvidersProps) {
  return (
    <SessionProvider refetchOnWindowFocus refetchInterval={0}>
      {children}
      <ProgressBar
        height="2px"
        color="#000000"
        options={{ showSpinner: false }}
        shallowRouting
      />
    </SessionProvider>
  )
}
