import { NextResponse } from "next/server";
import { getProviderStatus } from "@/lib/ai/provider";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = getProviderStatus();
  return NextResponse.json({ status }, { status: 200 });
}
