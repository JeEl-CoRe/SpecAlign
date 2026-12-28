import { FreelancerPortalView } from "@/components/freelancer/FreelancerPortalView";
import { listProjects } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function FreelancerPage() {
  const initialProjects = await listProjects();
  return <FreelancerPortalView initialProjects={initialProjects} />;
}
