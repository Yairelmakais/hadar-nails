import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET() {
  try {
    const clinicId = process.env.CLINIC_ID!;

    const { data, error } = await supabaseAdmin
      .from("services")
      .select("id,name,duration_min")
      .eq("clinic_id", clinicId)
      .eq("is_active", true)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("SUPABASE ERROR (services):", error);
      return NextResponse.json(
        { ok: false, error: error.message, details: error },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, services: data });
  } catch (e) {
    console.error("ROUTE CRASH (services):", e);
    return NextResponse.json(
      { ok: false, error: "route_crash" },
      { status: 500 }
    );
  }
}
