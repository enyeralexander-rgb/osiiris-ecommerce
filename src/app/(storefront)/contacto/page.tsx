import { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Contacto | OSIIRIS',
  description: 'Contáctanos para cualquier duda o consulta sobre pedidos, envíos o productos. El equipo de OSIIRIS está listo para ayudarte.',
  alternates: {
    canonical: 'https://osiiris.com/contacto',
  },
  openGraph: {
    title: 'Contacto | OSIIRIS',
    description: 'Contáctanos para cualquier duda o consulta. El equipo de OSIIRIS está listo para ayudarte.',
    url: 'https://osiiris.com/contacto',
    type: 'website',
  },
}

export default function ContactoPage() {
  return (
    <div className="container mx-auto px-4 py-24 min-h-[60vh] flex flex-col items-center justify-center text-center">
      <h1 className="text-4xl md:text-5xl font-serif uppercase tracking-widest mb-6 text-black">Contacto</h1>
      <p className="text-black/60 max-w-lg mx-auto mb-8">
        Nuestro equipo de atención al cliente está disponible para ayudarte. Envíanos un mensaje y te responderemos a la brevedad.
      </p>
      <a href="mailto:soporte@osiiris.com" className="bg-black text-white px-8 py-4 uppercase tracking-widest text-sm hover:bg-black/80 transition-colors">
        soporte@osiiris.com
      </a>
    </div>
  )
}
