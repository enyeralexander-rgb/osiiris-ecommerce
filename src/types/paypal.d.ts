/* eslint-disable @typescript-eslint/no-explicit-any */
import 'react'

declare global {
  interface Window {
    paypal: {
      createInstance: (config: {
        clientId: string
        currency?: string
        components?: string
        intent?: string
      }) => Promise<any>
    }
  }
}

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'paypal-button': React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & {
          id?: string
          style?: React.CSSProperties
        },
        HTMLElement
      >
      'paypal-pay-later-button': React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement>,
        HTMLElement
      >
    }
  }
}
