import { Metadata } from 'next'
import { getLegalDocument } from '@/actions/legal.actions'
import { Card, CardContent } from '@/components/ui'

export const metadata: Metadata = {
  title: 'Términos y Condiciones | OSIIRIS',
  description: 'Lee los términos y condiciones de uso de OSIIRIS. Conoce tus derechos y obligaciones al comprar en nuestra tienda online.',
  alternates: {
    canonical: 'https://osiiris.com/terminos',
  },
  openGraph: {
    title: 'Términos y Condiciones | OSIIRIS',
    description: 'Términos y condiciones de uso de la tienda online OSIIRIS.',
    url: 'https://osiiris.com/terminos',
    type: 'website',
  },
  robots: {
    index: true,
    follow: false,
  },
}

export const dynamic = 'force-dynamic'

export default async function TermsPage() {
  const { data: legalDoc } = await getLegalDocument('terms')

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold mb-4">Términos y Condiciones</h1>
        <p className="text-[--color-muted]">
          Última actualización: {legalDoc?.updatedAt 
            ? new Date(legalDoc.updatedAt).toLocaleDateString('es-VE', { 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
              })
            : 'Enero 2026'
          }
        </p>
      </div>

      <Card variant="glass">
        <CardContent className="py-8">
          {legalDoc?.content ? (
            <div 
              className="prose prose-lg max-w-none
                prose-headings:text-[--color-foreground]
                prose-p:text-[--color-muted]
                prose-strong:text-[--color-foreground]
                prose-ul:text-[--color-muted]
                prose-ol:text-[--color-muted]
                prose-li:text-[--color-muted]"
              dangerouslySetInnerHTML={{ __html: legalDoc.content }}
            />
          ) : (
            <div className="space-y-8">
              <section>
                <h2 className="text-2xl font-bold mb-4">1. Aceptación de los Términos</h2>
                <p className="text-[--color-muted] leading-relaxed">
                  Al acceder y utilizar el sitio web de OSIIRIS, usted acepta estar sujeto a estos 
                  Términos y Condiciones de Uso. Si no está de acuerdo con alguno de estos términos, 
                  le rogamos que no utilice nuestro sitio.
                </p>
              </section>

              <section>
                <h2 className="text-2xl font-bold mb-4">2. Uso del Sitio</h2>
                <p className="text-[--color-muted] leading-relaxed">
                  Este sitio web está destinado a usuarios mayores de 18 años. Al realizar una compra, 
                  usted declara tener la capacidad legal para celebrar contratos vinculantes.
                </p>
              </section>

              <section>
                <h2 className="text-2xl font-bold mb-4">3. Productos y Precios</h2>
                <p className="text-[--color-muted] leading-relaxed">
                  Todos los precios están expresados en Dólares Estadounidenses (USD) y su equivalente 
                  en Bolívares Venezolanos (VES) según la tasa de cambio vigente. Nos reservamos el 
                  derecho de modificar los precios sin previo aviso.
                </p>
              </section>

              <section>
                <h2 className="text-2xl font-bold mb-4">4. Proceso de Compra</h2>
                <p className="text-[--color-muted] leading-relaxed">
                  Al realizar un pedido, usted está realizando una oferta para comprar un producto. 
                  La confirmación del pedido se enviará una vez que hayamos verificado el pago y la 
                  disponibilidad del producto.
                </p>
              </section>

              <section>
                <h2 className="text-2xl font-bold mb-4">5. Métodos de Pago</h2>
                <p className="text-[--color-muted] leading-relaxed">
                  Aceptamos los siguientes métodos de pago: Pago Móvil, Transferencia Bancaria,
                  Zelle y Efectivo. Todos los pagos deben ser verificados antes del
                  despacho del producto.
                </p>
              </section>

              <section>
                <h2 className="text-2xl font-bold mb-4">6. Envíos</h2>
                <p className="text-[--color-muted] leading-relaxed">
                  Los envíos se realizan a través de empresas de encomiendas a nivel nacional. 
                  Los tiempos de entrega pueden variar según la ubicación del destinatario.
                </p>
              </section>

              <section>
                <h2 className="text-2xl font-bold mb-4">7. Devoluciones y Cambios</h2>
                <p className="text-[--color-muted] leading-relaxed">
                  Aceptamos devoluciones y cambios dentro de los 7 días posteriores a la recepción 
                  del producto, siempre que el artículo se encuentre en su estado original con 
                  todas sus etiquetas.
                </p>
              </section>

              <section>
                <h2 className="text-2xl font-bold mb-4">8. Propiedad Intelectual</h2>
                <p className="text-[--color-muted] leading-relaxed">
                  Todo el contenido de este sitio web, incluyendo textos, imágenes, logotipos y 
                  diseños, son propiedad de OSIIRIS y están protegidos por las leyes de 
                  propiedad intelectual.
                </p>
              </section>

              <section>
                <h2 className="text-2xl font-bold mb-4">9. Contacto</h2>
                <p className="text-[--color-muted] leading-relaxed">
                  Para cualquier consulta sobre estos términos, puede contactarnos a través de 
                  nuestros canales oficiales de atención al cliente.
                </p>
              </section>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
