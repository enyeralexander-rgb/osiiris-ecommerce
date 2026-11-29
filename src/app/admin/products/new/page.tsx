import { getCategories } from '@/actions/admin.actions'
import { getSizeGuides } from '@/actions/sizeguide.actions'
import { getAllCampaigns } from '@/actions/campaign.actions'
import { ProductForm } from '@/components/admin/ProductForm'

export const dynamic = 'force-dynamic'

export default async function NewProductPage() {
  const [categoriesResult, sizeGuidesResult, campaignsResult] = await Promise.all([
    getCategories(),
    getSizeGuides(),
    getAllCampaigns(),
  ])

  const categories = categoriesResult.data || []
  const sizeGuides = sizeGuidesResult.success 
    ? sizeGuidesResult.data?.map(sg => ({ id: sg.id, name: sg.name })) || []
    : []
  const campaigns = campaignsResult.success 
    ? campaignsResult.data?.map(c => ({ id: c.id, name: c.name, isActive: c.isActive })) || []
    : []

  return (
    <div className="max-w-4xl mx-auto">
      <ProductForm 
        categories={categories} 
        sizeGuides={sizeGuides}
        campaigns={campaigns}
      />
    </div>
  )
}
