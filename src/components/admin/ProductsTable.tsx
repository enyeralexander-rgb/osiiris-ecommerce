'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Card, CardContent, Button } from '@/components/ui'
import { formatCurrency } from '@/lib/currency'
import { deleteProduct } from '@/actions/product.actions'
import { toast } from 'sonner'

interface Product {
  id: string
  name: string
  slug: string
  mainImage: string
  basePriceUSD: number | { toString: () => string }
  isVisible: boolean
  isFeatured: boolean
  category: { id: string; name: string; slug: string } | null
  variants: Array<{
    id: string
    stock: number
    color: string
    size: string
  }>
}

interface Category {
  id: string
  name: string
  slug: string
}

interface ProductsTableProps {
  products: Product[]
  categories: Category[]
}

export function ProductsTable({ products, categories }: ProductsTableProps) {
  const [filter, setFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [items, setItems] = useState<Product[]>(products)

  useEffect(() => {
    setItems(products)
  }, [products])

  const filteredProducts = items.filter((product) => {
    const matchesSearch = product.name.toLowerCase().includes(filter.toLowerCase())
    const matchesCategory = !categoryFilter || product.category?.id === categoryFilter
    return matchesSearch && matchesCategory
  })

  const getTotalStock = (variants: Product['variants']) => {
    return variants.reduce((sum, v) => sum + v.stock, 0)
  }

  const handleHide = async (id: string, name: string) => {
    if (!confirm(`¿Ocultar "${name}" de la tienda?`)) return

    const result = await deleteProduct(id, false) // Soft delete
    if (result.success) {
      setItems((prev) =>
        prev.map((product) =>
          product.id === id ? { ...product, isVisible: false } : product
        )
      )
      toast.success('Producto ocultado correctamente')
    } else {
      toast.error(result.error || 'Error al ocultar')
    }
  }

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`¿Borrar "${name}" de forma permanente?`)) return

    const result = await deleteProduct(id, true) // Hard delete
    if (result.success) {
      setItems((prev) => prev.filter((product) => product.id !== id))
      toast.success('Producto borrado correctamente')
    } else {
      toast.error(result.error || 'Error al borrar')
    }
  }

  return (
    <Card variant="glass">
      <CardContent className="p-0">
        {/* Filters */}
        <div className="p-4 border-b border-black/10 flex flex-col sm:flex-row gap-8">
          <div className="flex-1">
            <input
              type="text"
              placeholder="BUSCAR PRODUCTOS..."
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="w-full px-0 py-2 rounded-none bg-transparent border-t-0 border-l-0 border-r-0 border-b border-black/20 placeholder-black/40 text-black text-sm uppercase tracking-wider focus:outline-none focus:ring-0 focus:border-black transition-colors"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-0 py-2 rounded-none bg-transparent border-t-0 border-l-0 border-r-0 border-b border-black/20 text-black text-[10px] font-bold uppercase tracking-widest focus:outline-none focus:ring-0 focus:border-black transition-colors appearance-none cursor-pointer"
          >
            <option value="">VER TODAS</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.name.toUpperCase()}</option>
            ))}
          </select>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-black/10">
                <th className="text-left py-4 px-2 font-inter text-[10px] uppercase tracking-widest text-black/60">PRODUCTO</th>
                <th className="text-left py-4 px-2 font-inter text-[10px] uppercase tracking-widest text-black/60">CATEGORÍA</th>
                <th className="text-left py-4 px-2 font-inter text-[10px] uppercase tracking-widest text-black/60">PRECIO</th>
                <th className="text-left py-4 px-2 font-inter text-[10px] uppercase tracking-widest text-black/60">STOCK</th>
                <th className="text-left py-4 px-2 font-inter text-[10px] uppercase tracking-widest text-black/60">ESTADO</th>
                <th className="text-right py-4 px-2 font-inter text-[10px] uppercase tracking-widest text-black/60">ACCIONES</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((product) => {
                const totalStock = getTotalStock(product.variants)
                const isLowStock = totalStock > 0 && totalStock < 10

                return (
                  <tr
                    key={product.id}
                    className="border-b border-black/10 hover:bg-black/5 bg-white transition-colors"
                  >
                    <td className="p-2">
                      <div className="flex items-center gap-3">
                        <div className="relative w-12 h-16 aspect-3/4 rounded-none overflow-hidden bg-black/5 border border-black/5">
                          {product.mainImage ? (
                            <Image
                              src={product.mainImage}
                              alt={product.name}
                              fill
                              className="object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-black/30">
                              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                              </svg>
                            </div>
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-sm tracking-wide text-black">{product.name.toUpperCase()}</p>
                          <p className="text-[10px] text-black/50 uppercase tracking-widest mt-1">
                            {product.variants.length} VARIANTES
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="p-2">
                      <span className="text-xs uppercase tracking-wider font-semibold text-black/70">
                        {product.category?.name || '-'}
                      </span>
                    </td>
                    <td className="p-2">
                      <span className="font-mono text-sm tracking-widest text-black">
                        {formatCurrency(Number(product.basePriceUSD))}
                      </span>
                    </td>
                    <td className="p-2">
                      <span className={`text-sm font-mono tracking-widest ${totalStock < 3 ? 'text-red-500 font-bold' : 'text-black'}`}>
                        {totalStock} UD
                      </span>
                    </td>
                    <td className="p-2">
                      <div className="flex items-center gap-2">
                        {product.isVisible ? (
                          <span className="bg-black text-white px-2 py-1 text-[9px] uppercase tracking-widest rounded-none border-0">
                            Visible
                          </span>
                        ) : (
                          <span className="bg-transparent border border-black text-black px-2 py-1 text-[9px] uppercase tracking-widest rounded-none">
                            Oculto
                          </span>
                        )}
                        {product.isFeatured && (
                          <span className="border border-black text-black bg-black/5 px-2 py-1 text-[9px] uppercase tracking-widest rounded-none">
                            Destacado
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-end gap-2">
                        <Link href={`/admin/products/${product.id}`}>
                          <Button variant="ghost" size="sm">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                            <span className="hidden sm:inline ml-1">Editar</span>
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleHide(product.id, product.name)}
                          disabled={!product.isVisible}
                          className="text-[--color-warning] hover:text-[--color-warning] hover:bg-[--color-warning]/10 disabled:text-[--color-muted] disabled:hover:bg-transparent"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-5.523 0-10-4.477-10-10 0-1.107.18-2.17.512-3.162m4.056 4.056A3 3 0 0012 15a3 3 0 002.121-.879M6.343 6.343l11.314 11.314M9.88 9.88a3 3 0 014.243 4.243" />
                          </svg>
                          <span className="hidden sm:inline ml-1">Ocultar</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(product.id, product.name)}
                          className="text-[--color-error] hover:text-[--color-error] hover:bg-[--color-error]/10"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          <span className="hidden sm:inline ml-1">Borrar</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {filteredProducts.length === 0 && (
          <div className="p-8 text-center text-[--color-muted]">
            No se encontraron productos con esos filtros.
          </div>
        )}
      </CardContent>
    </Card>
  )
}
