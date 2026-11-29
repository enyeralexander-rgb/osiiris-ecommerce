import { Skeleton } from '@/components/ui/animations'

export default function LoadingCatalogo() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-black/10 pb-4">
        <Skeleton variant="custom" className="h-8 w-48" />
        <Skeleton variant="custom" className="h-10 w-full md:w-64" />
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Sidebar Filters Skeleton */}
        <div className="w-full lg:w-64 shrink-0 space-y-6">
          <Skeleton variant="text" count={3} />
          <Skeleton variant="text" count={4} />
          <Skeleton variant="text" count={2} />
        </div>

        {/* Product Grid Skeleton */}
        <div className="flex-1 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <Skeleton variant="image" className="h-[300px] object-cover" />
              <Skeleton variant="custom" className="h-4 w-3/4" />
              <Skeleton variant="custom" className="h-4 w-1/4" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
