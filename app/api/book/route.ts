import { NextResponse } from "next/server";
import { DateTime } from "luxon";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(req: Request) {
  try {
    const clinicId = process.env.CLINIC_ID!;
    const { service_id, date, time, full_name, phone } = await req.json();

    if (!service_id || !date || !time || !full_name || !phone) {
      return NextResponse.json({ ok: false, error: "missing_params" }, { status: 400 });
    }

    // get settings timezone
    const { data: settings, error: settingsErr } = await supabaseAdmin
      .from("clinic_settings")
      .select("timezone,buffer_min")
      .eq("clinic_id", clinicId)
      .single();

    if (settingsErr || !settings) {
      return NextResponse.json({ ok: false, error: settingsErr?.message || "no_settings" }, { status: 500 });
    }

    const tz = settings.timezone || "Asia/Jerusalem";

    // get service duration
    const { data: service, error: serviceErr } = await supabaseAdmin
      .from("services")
      .select("duration_min")
      .eq("id", service_id)
      .eq("clinic_id", clinicId)
      .single();

    if (serviceErr || !service) {
      return NextResponse.json({ ok: false, error: serviceErr?.message || "no_service" }, { status: 500 });
    }

    const start = DateTime.fromISO(`${date}T${time}`, { zone: tz });
    const end = start.plus({ minutes: Number(service.duration_min) });

    // upsert patient by phone (simple)
    const { data: existingPatient } = await supabaseAdmin
      .from("patients")
      .select("id")
      .eq("clinic_id", clinicId)
      .eq("phone", phone)
      .maybeSingle();

    let patientId = existingPatient?.id;

    if (!patientId) {
      const { data: newPatient, error: pErr } = await supabaseAdmin
        .from("patients")
        .insert({
          clinic_id: clinicId,
          full_name,
          phone,
        })
        .select("id")
        .single();

      if (pErr || !newPatient) {
        return NextResponse.json({ ok: false, error: pErr?.message || "patient_insert_failed" }, { status: 500 });
      }
      patientId = newPatient.id;
    }

    // Call RPC that checks conflicts atomically
    const { data: apptId, error: rpcErr } = await supabaseAdmin.rpc("create_appointment_if_free", {
      p_clinic_id: clinicId,
      p_service_id: service_id,
      p_patient_id: patientId,
      p_start_at: start.toISO(),
      p_end_at: end.toISO(),
    });

    if (rpcErr) {
      return NextResponse.json({ ok: false, error: rpcErr.message }, { status: 409 });
    }

    return NextResponse.json({ ok: true, appointment_id: apptId });
  } catch (e: unknown) {
    const errorMessage = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ ok: false, error: errorMessage }, { status: 500 });
  }
}
