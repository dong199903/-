import { Dashboard } from "./dashboard";
import { buildSnapshot } from "@/lib/snapshot";

export const dynamic = "force-dynamic";

export default async function Page() {
  const initial = await buildSnapshot();
  return <Dashboard initial={initial} />;
}
