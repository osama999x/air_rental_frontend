import type { Metadata } from "next";
import { Suspense } from "react";
import { PropertiesScreen } from "@/features/portal/screens/catalog";

export const instant = false;

export const metadata: Metadata = { title: "Properties" };

export default function Page({ searchParams }: { searchParams: Promise<{ rentStatus?: string | string[] }> }) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted">Loading properties…</p>}>
      <PropertiesPanel searchParams={searchParams} />
    </Suspense>
  );
}

async function PropertiesPanel({ searchParams }: { searchParams: Promise<{ rentStatus?: string | string[] }> }) {
  const query = await searchParams;
  const rentStatus = Array.isArray(query.rentStatus) ? query.rentStatus[0] : query.rentStatus;
  return <PropertiesScreen rentStatus={rentStatus} />;
}
