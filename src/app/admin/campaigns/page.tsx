import { getAllCampaigns } from '@/actions/campaign.actions'
import { CampaignsManager } from './CampaignsManager'

export const dynamic = 'force-dynamic'

export default async function AdminCampaignsPage() {
  const result = await getAllCampaigns()
  const campaigns = result.data || []

  const serializedCampaigns = campaigns.map(c => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    destinationUrl: c.destinationUrl,
    clicks: c.clicks,
    registrations: c.registrations,
    purchases: c.purchases,
    isActive: c.isActive,
    createdAt: (c.createdAt instanceof Date ? c.createdAt : new Date(c.createdAt)).toISOString(),
    ordersCount: c._count?.orders ?? 0,
  }))

  return (
    <div className="space-y-6">
      <CampaignsManager initialCampaigns={serializedCampaigns} />
    </div>
  )
}
