import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { isAdminAuthorized } from "@/lib/adminAuth";

const ALLOWED = new Set(["scheduled", "cancelled", "done", "no_show"]);

export async function POST(req: Request) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const appointment_id = body?.appointment_id;
  const status = body?.status;

  if (!appointment_id || !status) {
    return NextResponse.json({ ok: false, error: "missing_params" }, { status: 400 });
  }

  if (!ALLOWED.has(status)) {
    return NextResponse.json({ ok: false, error: "invalid_status" }, { status: 400 });
  }

  const { error } = await supabaseAdmin
    .from("appointments")
    .update({ status })
    .eq("id", appointment_id);

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
