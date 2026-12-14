import entries from './features.json'
import type { IconName } from './icons'

export type Tone = 'red' | 'green' | 'blue' | 'purple' | 'gold' | 'orange' | 'teal'
export type FeatureStatus = 'PLANNED' | 'BLOCKED' | 'IMPLEMENTED' | 'VALIDATED'
export type FeatureEntry = 'details' | 'studio' | 'activity' | 'results' | 'merge' | 'compress' | 'word' | 'excel' | 'slides' | 'images' | 'ocr'
type Category = 'Workspace' | 'Organize' | 'Convert' | 'Optimize' | 'Edit' | 'Security' | 'OCR' | 'Automation' | 'Optional AI'
export type Feature = {
  id: string
  name: string
  title: string
  description: string
  category: Category
  icon: IconName
  tone: Tone
  entry: FeatureEntry
  status: FeatureStatus
  group?: { title: string; description: string; members: string[] }
}

export const features = entries as Feature[]
const byId = new Map(features.map(feature => [feature.id, feature]))

export function feature(id: string): Feature {
  const entry = byId.get(id)
  if (!entry) throw new Error(`Unknown PDF Studio capability: ${id}`)
  return entry
}

export function featureActions(entry: FeatureEntry) {
  switch (entry) {
    case 'studio': return { view: 'Studio', actions: ['Open Studio'] } as const
    case 'activity': return { view: 'Activity', actions: ['View activity'] } as const
    case 'results': return { view: 'Results', actions: ['View results'] } as const
    case 'details': return { view: 'All Tools', actions: ['View availability'] } as const
    default: return { view: 'Tool', actions: ['View options'] } as const
  }
}

export const popularFeatures = ['PT-010', 'PT-042', 'PT-087', 'PT-022', 'PT-023', 'PT-071'].map(feature)
