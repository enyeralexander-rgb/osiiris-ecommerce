import Image from 'next/image'
import Link from 'next/link'

export interface EditorialItem {
  id: string
  imageUrl: string
  alt?: string
  linkUrl?: string
  linkText?: string
  isExternal?: boolean
}

interface HomeEditorialGridProps {
  layout: 'symmetric' | 'asymmetric'
  items: EditorialItem[]
}

function EditorialCell({ item, sizes }: { item: EditorialItem; sizes: string }) {
  const image = (
    <div className="group relative w-full h-full overflow-hidden bg-zinc-100 cursor-pointer">
      <Image
        src={item.imageUrl}
        alt={item.alt || 'Editorial'}
        fill
        sizes={sizes}
        className="object-cover transition-all duration-700 ease-out group-hover:brightness-75 group-hover:scale-[1.02]"
      />
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <span className="border border-white text-white text-[11px] uppercase tracking-[0.35em] px-8 py-4 translate-y-3 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-400 ease-out">
          {item.linkText || 'VER COLECCIÓN'}
        </span>
      </div>
    </div>
  )

  if (!item.linkUrl) return image

  if (item.isExternal) {
    return (
      <a href={item.linkUrl} target="_blank" rel="noopener noreferrer" className="block w-full h-full">
        {image}
      </a>
    )
  }

  return (
    <Link href={item.linkUrl} className="block w-full h-full">
      {image}
    </Link>
  )
}

export function HomeEditorialGrid({ layout, items }: HomeEditorialGridProps) {
  if (!items || items.length === 0) return null

  if (layout === 'symmetric') {
    const [left, right] = items.slice(0, 2)
    if (!left) return null
    return (
      <section className="flex w-full" style={{ minHeight: '70vh' }}>
        <div className="flex-1 relative" style={{ minHeight: '70vh' }}>
          <EditorialCell item={left} sizes="50vw" />
        </div>
        {right && (
          <div className="flex-1 relative border-l border-white/10" style={{ minHeight: '70vh' }}>
            <EditorialCell item={right} sizes="50vw" />
          </div>
        )}
      </section>
    )
  }

  // asymmetric: left = 2/3, right = 1/3 stacked (top + bottom)
  const [main, top, bottom] = items.slice(0, 3)
  if (!main) return null

  return (
    <section className="flex w-full" style={{ minHeight: '70vh' }}>
      <div className="relative" style={{ flex: '2', minHeight: '70vh', minWidth: 0 }}>
        <EditorialCell item={main} sizes="66vw" />
      </div>
      {(top || bottom) && (
        <div className="flex flex-col border-l border-white/10" style={{ flex: '1', minWidth: 0 }}>
          {top && (
            <div className="relative flex-1" style={{ minHeight: '35vh' }}>
              <EditorialCell item={top} sizes="33vw" />
            </div>
          )}
          {bottom && (
            <div className="relative flex-1 border-t border-white/10" style={{ minHeight: '35vh' }}>
              <EditorialCell item={bottom} sizes="33vw" />
            </div>
          )}
        </div>
      )}
    </section>
  )
}
