import { NextResponse } from "next/server";
import { portalCall } from "@/features/portal/api";

export async function DELETE(_request: Request, context: { params: Promise<{ token: string }> }) {
  const token = decodeURIComponent((await context.params).token);
  const result = await portalCall(`/devices/${encodeURIComponent(token)}`, { method: "DELETE", onUnauthorized: "return" });
  if (!result.ok) return NextResponse.json({ message: result.message }, { status: result.status || 400 });
  return NextResponse.json({ message: "Device removed", data: result.data });
}
