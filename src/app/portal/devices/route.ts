import { NextResponse } from "next/server";
import { portalCall } from "@/features/portal/api";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const result = await portalCall("/devices", { method: "POST", body, onUnauthorized: "return" });
  if (!result.ok) return NextResponse.json({ message: result.message }, { status: result.status || 400 });
  return NextResponse.json({ message: "Device registered", data: result.data });
}
