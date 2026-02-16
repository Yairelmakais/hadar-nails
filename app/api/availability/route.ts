import { NextResponse } from "next/server";
import { DateTime } from "luxon";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

function toMinutes(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}
function toHHMM(min: number) {
  const h = String(Math.floor(min / 60)).padStart(2, "0");
  const m = String(min % 60).padStart(2, "0");
  return `${h}:${m}`;
}

export async function GET(req: Request) {
  const clinicId = process.env.CLINIC_ID!;
  const url = new URL(req.url);
  const date = url.searchParams.get("date"); // YYYY-MM-DD
  const serviceId = url.searchParams.get("service_id");

  if (!date || !serviceId) {
    return NextResponse.json({ ok: false, error: "missing_params" }, { status: 400 });
  }

  const { data: settings, error: settingsErr } = await supabaseAdmin
    .from("clinic_settings")
    .select("timezone,business_hours_json,slot_step_min,buffer_min")
    .eq("clinic_id", clinicId)
    .single();

  if (settingsErr || !settings) {
    return NextResponse.json(
      { ok: false, error: settingsErr?.message || "no_settings" },
      { status: 500 }
    );
  }

  const tz = settings.timezone || "Asia/Jerusalem";
  const slotStep = settings.slot_step_min ?? 15;
  const bufferMin = settings.buffer_min ?? 0;

  const { data: service, error: serviceErr } = await supabaseAdmin
    .from("services")
    .select("duration_min")
    .eq("id", serviceId)
    .eq("clinic_id", clinicId)
    .single();

  if (serviceErr || !service) {
    return NextResponse.json(
      { ok: false, error: serviceErr?.message || "no_service" },
      { status: 500 }
    );
  }

  const durationMin = Number(service.duration_min) + bufferMin;

  const dt = DateTime.fromISO(date, { zone: tz });
  const weekdayKey = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"][dt.weekday - 1];
  const bh = settings.business_hours_json?.[weekdayKey] ?? [];
  if (!bh.length) return NextResponse.json({ ok: true, date, slots: [] });

  const dayStart = dt.startOf("day").toISO();
  const dayEnd = dt.endOf("day").toISO();

  const { data: appts, error: apptErr } = await supabaseAdmin
    .from("appointments")
    .select("start_at,end_at")
    .eq("clinic_id", clinicId)
    .eq("status", "scheduled")
    .gte("start_at", dayStart)
    .lte("start_at", dayEnd);

  if (apptErr) {
    return NextResponse.json({ ok: false, error: apptErr.message }, { status: 500 });
  }

  const busy = (appts || []).map((a) => ({
    start: DateTime.fromISO(a.start_at, { zone: tz }).toMillis(),
    end: DateTime.fromISO(a.end_at, { zone: tz }).toMillis(),
  }));

  const slots: string[] = [];
  for (const window of bh) {
    const startMin = toMinutes(window.start);
    const endMin = toMinutes(window.end);

   const step = durationMin; // סלוטים לפי משך טיפול
    for (let t = startMin; t + durationMin <= endMin; t += step) {
      const start = dt.startOf("day").plus({ minutes: t }).toMillis();
      const end = dt.startOf("day").plus({ minutes: t + durationMin }).toMillis();
      const overlaps = busy.some((b) => start < b.end && end > b.start);
      if (!overlaps) slots.push(toHHMM(t));
    }
  }

  return NextResponse.json({ ok: true, date, slots });
}
