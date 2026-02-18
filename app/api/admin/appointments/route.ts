import { NextResponse } from "next/server";
import { DateTime } from "luxon";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { isAdminAuthorized } from "@/lib/adminAuth";

export async function GET(req: Request) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const clinicId = process.env.CLINIC_ID!;
  const url = new URL(req.url);
  const date = url.searchParams.get("date");

  if (!date) {
    return NextResponse.json({ ok: false, error: "missing_date" }, { status: 400 });
  }

  const { data: settings } = await supabaseAdmin
    .from("clinic_settings")
    .select("timezone")
    .eq("clinic_id", clinicId)
    .single();

  const tz = settings?.timezone || "Asia/Jerusalem";

  const dt = DateTime.fromISO(date, { zone: tz });
  const dayStart = dt.startOf("day").toISO();
  const dayEnd = dt.endOf("day").toISO();

  const { data, error } = await supabaseAdmin
    .from("appointments")
    .select(`
      id,
      start_at,
      end_at,
      status,
      services ( name ),
      patients ( full_name, phone )
    `)
    .eq("clinic_id", clinicId)
    .gte("start_at", dayStart)
    .lte("start_at", dayEnd)
    .order("start_at", { ascending: true });

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, appointments: data });
}
