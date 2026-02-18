import { NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/adminAuth";

export async function GET(req: Request) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  return NextResponse.json({ ok: true });
}
