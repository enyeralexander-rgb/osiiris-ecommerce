import { Skeleton } from '@/components/ui/animations'

export default function LoadingPOS() {
  return (
    <div className="flex h-screen bg-white">
      {/* Categories Sidebar Skeleton */}
      <div className="w-[120px] lg:w-48 border-r border-black/10 flex flex-col items-center py-6 space-y-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} variant="custom" className="h-16 w-16 lg:w-32 lg:h-12" />
        ))}
      </div>

      {/* Main Catalog Area Skeleton */}
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <header className="h-16 bg-white border-b border-black/10 flex items-center px-6 shrink-0 relative z-10">
          <Skeleton variant="custom" className="h-10 w-full max-w-md" /> {/* Search */}
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 pb-32 xl:pb-6 relative z-0">
          <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 sm:gap-6 lg:mb-0">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="flex flex-col border border-black/5 p-2 space-y-2">
                <Skeleton variant="custom" className="h-40 w-full" />
                <Skeleton variant="custom" className="h-4 w-3/4 mx-auto mt-2" />
                <Skeleton variant="custom" className="h-4 w-1/2 mx-auto" />
              </div>
            ))}
          </div>
        </main>
      </div>

      {/* Right Ticket Section Skeleton */}
      <div className="w-96 border-l border-black/10 flex flex-col bg-[#F9F9F9] z-20 shadow-xl hidden xl:flex">
        <header className="h-16 border-b border-black/10 flex items-center justify-center px-4 shrink-0 bg-white">
          <Skeleton variant="custom" className="h-6 w-32" />
        </header>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex gap-4">
                <Skeleton variant="custom" className="h-16 w-16 shrink-0" />
                <div className="flex-1 space-y-2 py-1">
                  <Skeleton variant="custom" className="h-3 w-full" />
                  <Skeleton variant="custom" className="h-3 w-2/3" />
                  <Skeleton variant="custom" className="h-4 w-1/3 mt-2" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 bg-white border-t-2 border-black border-dashed shrink-0 space-y-4 relative z-20">
          <div className="flex justify-between items-center">
            <Skeleton variant="custom" className="h-6 w-24" />
            <Skeleton variant="custom" className="h-8 w-32" />
          </div>
          <Skeleton variant="custom" className="h-14 w-full" /> {/* Checkout button */}
        </div>
      </div>
    </div>
  )
}
