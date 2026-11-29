import { redirect } from 'next/navigation'
import { trackCampaignClick } from '@/actions/campaign.actions'

interface CampaignPageProps {
  params: Promise<{ slug: string }>
}

export default async function CampaignPage({ params }: CampaignPageProps) {
  const { slug } = await params
  
  // Track the click and get destination
  const result = await trackCampaignClick(slug)
  
  // Redirect to destination URL
  const destinationUrl = result.data?.destinationUrl || '/'
  redirect(destinationUrl)
}

// Generate metadata for campaign links (for social sharing)
export async function generateMetadata({ params }: CampaignPageProps) {
  const { slug: _slug } = await params
  
  return {
    title: 'OSIIRIS - Tienda de Ropa',
    description: 'Descubre lo nuevo en OSIIRIS',
    openGraph: {
      title: 'OSIIRIS - Tienda de Ropa',
      description: 'Descubre lo nuevo en OSIIRIS',
      type: 'website',
    },
  }
}
