import { getStory } from "@/lib/siteContent"
import StoryEditor from "@/components/admin/StoryEditor"

export const dynamic = "force-dynamic"

export default async function SpiceStoryPage() {
  return <StoryEditor initial={await getStory()} />
}
