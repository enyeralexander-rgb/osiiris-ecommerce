import { Metadata } from 'next'
import { getLegalDocument } from '@/actions/legal.actions'
import { Card, CardContent } from '@/components/ui'

export const metadata: Metadata = {
  title: 'Política de Privacidad | OSIIRIS',
  description: 'Política de privacidad de OSIIRIS. Conoce cómo recopilamos, usamos y protegemos tus datos personales.',
  alternates: {
    canonical: 'https://osiiris.com/privacidad',
  },
  openGraph: {
    title: 'Política de Privacidad | OSIIRIS',
    description: 'Política de privacidad y protección de datos personales de OSIIRIS.',
    url: 'https://osiiris.com/privacidad',
    type: 'website',
  },
  robots: {
    index: true,
    follow: false,
  },
}

export const dynamic = 'force-dynamic'

export default async function PrivacyPage() {
  const { data: legalDoc } = await getLegalDocument('privacy')

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold mb-4">Política de Privacidad</h1>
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
                <h2 className="text-2xl font-bold mb-4">1. Información que Recopilamos</h2>
                <p className="text-[--color-muted] leading-relaxed mb-4">
                  Recopilamos información que usted nos proporciona directamente, incluyendo:
                </p>
                <ul className="list-disc list-inside text-[--color-muted] space-y-2 ml-4">
                  <li>Nombre completo y datos de contacto</li>
                  <li>Dirección de envío</li>
                  <li>Información de pago (cédula, teléfono, banco)</li>
                  <li>Historial de compras</li>
                  <li>Preferencias y lista de deseos</li>
                </ul>
              </section>

              <section>
                <h2 className="text-2xl font-bold mb-4">2. Uso de la Información</h2>
                <p className="text-[--color-muted] leading-relaxed mb-4">
                  Utilizamos su información para:
                </p>
                <ul className="list-disc list-inside text-[--color-muted] space-y-2 ml-4">
                  <li>Procesar y entregar sus pedidos</li>
                  <li>Verificar pagos y prevenir fraudes</li>
                  <li>Enviar actualizaciones sobre el estado de su pedido</li>
                  <li>Mejorar nuestros productos y servicios</li>
                  <li>Enviar promociones (solo con su consentimiento)</li>
                </ul>
              </section>

              <section>
                <h2 className="text-2xl font-bold mb-4">3. Protección de Datos</h2>
                <p className="text-[--color-muted] leading-relaxed">
                  Implementamos medidas de seguridad técnicas y organizativas para proteger 
                  su información personal contra acceso no autorizado, alteración, divulgación 
                  o destrucción.
                </p>
              </section>

              <section>
                <h2 className="text-2xl font-bold mb-4">4. Compartir Información</h2>
                <p className="text-[--color-muted] leading-relaxed">
                  No vendemos ni alquilamos su información personal a terceros. Podemos compartir 
                  información limitada con proveedores de servicios que nos ayudan a operar el 
                  negocio (como empresas de envío), siempre bajo estrictos acuerdos de confidencialidad.
                </p>
              </section>

              <section>
                <h2 className="text-2xl font-bold mb-4">5. Cookies y Tecnologías Similares</h2>
                <p className="text-[--color-muted] leading-relaxed">
                  Utilizamos cookies para mejorar su experiencia de navegación, recordar sus 
                  preferencias y analizar el tráfico del sitio. Puede configurar su navegador 
                  para rechazar cookies, aunque esto puede afectar algunas funcionalidades.
                </p>
              </section>

              <section>
                <h2 className="text-2xl font-bold mb-4">6. Sus Derechos</h2>
                <p className="text-[--color-muted] leading-relaxed mb-4">
                  Usted tiene derecho a:
                </p>
                <ul className="list-disc list-inside text-[--color-muted] space-y-2 ml-4">
                  <li>Acceder a sus datos personales</li>
                  <li>Rectificar información incorrecta</li>
                  <li>Solicitar la eliminación de sus datos</li>
                  <li>Oponerse al procesamiento de sus datos</li>
                  <li>Retirar su consentimiento en cualquier momento</li>
                </ul>
              </section>

              <section>
                <h2 className="text-2xl font-bold mb-4">7. Retención de Datos</h2>
                <p className="text-[--color-muted] leading-relaxed">
                  Conservamos su información personal mientras sea necesario para cumplir con 
                  los fines para los que fue recopilada, incluyendo obligaciones legales, 
                  contables o de informes.
                </p>
              </section>

              <section>
                <h2 className="text-2xl font-bold mb-4">8. Cambios a esta Política</h2>
                <p className="text-[--color-muted] leading-relaxed">
                  Nos reservamos el derecho de actualizar esta política de privacidad en 
                  cualquier momento. Le notificaremos sobre cambios significativos publicando 
                  la nueva política en esta página.
                </p>
              </section>

              <section>
                <h2 className="text-2xl font-bold mb-4">9. Contacto</h2>
                <p className="text-[--color-muted] leading-relaxed">
                  Si tiene preguntas sobre esta política de privacidad o sobre cómo manejamos 
                  su información personal, contáctenos a través de nuestros canales oficiales.
                </p>
              </section>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
