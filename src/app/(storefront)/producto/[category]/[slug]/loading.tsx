import { Skeleton } from '@/components/ui/animations'

export default function LoadingProduct() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
        {/* Images Skeleton */}
        <div className="space-y-4">
          <Skeleton variant="image" className="h-[600px] w-full" />
          <div className="flex gap-4 overflow-x-hidden">
            <Skeleton variant="custom" className="h-24 w-20 shrink-0" />
            <Skeleton variant="custom" className="h-24 w-20 shrink-0" />
            <Skeleton variant="custom" className="h-24 w-20 shrink-0" />
          </div>
        </div>

        {/* Product Details Skeleton */}
        <div className="flex flex-col space-y-8">
          <div className="space-y-4">
            <Skeleton variant="custom" className="h-4 w-1/4" /> {/* Category */}
            <Skeleton variant="custom" className="h-10 w-3/4" /> {/* Title */}
            <Skeleton variant="custom" className="h-6 w-1/3" /> {/* Price */}
          </div>

          <div className="space-y-6 pt-6 border-t border-black/10">
            <Skeleton variant="custom" className="h-4 w-1/5" /> {/* Size Label */}
            <div className="flex gap-3">
              <Skeleton variant="custom" className="h-10 w-16" />
              <Skeleton variant="custom" className="h-10 w-16" />
              <Skeleton variant="custom" className="h-10 w-16" />
            </div>

            <Skeleton variant="custom" className="h-4 w-1/5 mt-6" /> {/* Color Label */}
            <div className="flex gap-3">
              <Skeleton variant="custom" className="h-10 w-10" />
              <Skeleton variant="custom" className="h-10 w-10" />
            </div>

            <Skeleton variant="custom" className="h-14 w-full mt-8" /> {/* Add to Cart */}
            <Skeleton variant="custom" className="h-14 w-full" /> {/* Wishlist */}
          </div>

          <div className="pt-8 border-t border-black/10">
            <Skeleton variant="text" count={6} /> {/* Description */}
          </div>
        </div>
      </div>
    </div>
  )
}
