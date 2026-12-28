import { ClientPortalView } from "@/components/client/ClientPortalView";
import { listProjects } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function ClientPage() {
  const initialProjects = await listProjects();
  return <ClientPortalView initialProjects={initialProjects} />;
}
