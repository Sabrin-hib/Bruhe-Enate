import Workspace from "@/app/workspace/[role]/page";

export default function Dashboard({ searchParams }: { searchParams: Promise<{ status?: string; sandbox?: string; review?: string }> }) {
  return <Workspace params={Promise.resolve({ role: "administrator" })} searchParams={searchParams} />;
}
