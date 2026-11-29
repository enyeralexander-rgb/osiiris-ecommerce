import { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Envíos y Entregas | OSIIRIS',
  description: 'Información sobre nuestros métodos y tiempos de envío. OSIIRIS envía a todo Venezuela con las principales empresas de encomiendas.',
  alternates: {
    canonical: 'https://osiiris.com/envios',
  },
  openGraph: {
    title: 'Envíos y Entregas | OSIIRIS',
    description: 'Hacemos envíos a todo Venezuela. Conoce nuestros métodos y tiempos de entrega.',
    url: 'https://osiiris.com/envios',
    type: 'website',
  },
}

export default function EnviosPage() {
  return (
    <div className="container mx-auto px-4 py-24 min-h-[60vh] flex flex-col items-center justify-center text-center">
      <h1 className="text-4xl md:text-5xl font-serif uppercase tracking-widest mb-6 text-black">Envíos y Entregas</h1>
      <p className="text-black/60 max-w-lg mx-auto mb-8">
        Hacemos envíos a todo el país. Los tiempos de entrega varían según tu ubicación. Toda la información detallada estará disponible pronto.
      </p>
    </div>
  )
}
