/**
 * StructuredData — Inyecta JSON-LD en el head de la página.
 * Usar en Server Components directamente (no necesita 'use client').
 */

interface StructuredDataProps {
  data: Record<string, unknown>
}

export function StructuredData({ data }: StructuredDataProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  )
}
