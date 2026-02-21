"use client";

import { useEffect, useMemo, useState } from "react";

type Service = { id: string; name: string; duration_min: number };

export default function Home() {
  const [services, setServices] = useState<Service[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // popup state
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [booking, setBooking] = useState(false);

  useEffect(() => {
    fetch("/api/services")
      .then((r) => r.json())
      .then((j) => setServices(j.services || []));
  }, []);

  const selectedService = useMemo(
    () => services.find((s) => s.id === serviceId) || null,
    [services, serviceId]
  );

  async function loadAvailability() {
    if (!serviceId || !date) return;
    setMsg(null);
    setLoading(true);
    const res = await fetch(`/api/availability?date=${date}&service_id=${serviceId}`);
    const j = await res.json();
    setSlots(j.slots || []);
    setLoading(false);
  }

  async function confirmBooking() {
    if (!serviceId || !date || !selectedTime) return;
    if (!fullName.trim() || !phone.trim()) {
      setMsg("נא למלא שם וטלפון");
      return;
    }

    setBooking(true);
    setMsg(null);

    const res = await fetch("/api/book", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        service_id: serviceId,
        date,
        time: selectedTime,
        full_name: fullName.trim(),
        phone: phone.trim(),
      }),
    });

    const j = await res.json();

    if (!res.ok || !j.ok) {
      setMsg(j.error || "booking_failed");
      setBooking(false);
      return;
    }

    setMsg("התור נקבע בהצלחה ✅");
    setSelectedTime(null);
    setFullName("");
    setPhone("");
    setBooking(false);

    // refresh availability so the slot disappears
    await loadAvailability();
  }

  return (
    <main dir="rtl" style={{ padding: 40, fontFamily: "sans-serif", maxWidth: 760 }}>
      <h1 style={{ fontSize: 36, marginBottom: 10 }}>קביעת תור</h1>

      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "end" }}>
        <div>
          <label style={{ display: "block", marginBottom: 6 }}>שירות</label>
          <select
            value={serviceId}
            onChange={(e) => setServiceId(e.target.value)}
            style={{ padding: 10, width: 280 }}
          >
            <option value="">בחרי…</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.duration_min} דק׳)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label style={{ display: "block", marginBottom: 6 }}>תאריך</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            style={{ padding: 10 }}
          />
        </div>

        <button
          onClick={loadAvailability}
          disabled={!serviceId || !date || loading}
          style={{
            padding: "10px 16px",
            background: !serviceId || !date ? "#444" : "black",
            color: "white",
            border: "none",
            cursor: !serviceId || !date ? "not-allowed" : "pointer",
            borderRadius: 8,
            height: 42,
          }}
        >
          {loading ? "טוען…" : "בדוק שעות"}
        </button>
      </div>

      {selectedService && date && (
        <p style={{ color: "#999", marginTop: 12 }}>
          שירות: {selectedService.name} • תאריך: {date}
        </p>
      )}

      {msg && (
        <div style={{ marginTop: 14, color: msg.includes("✅") ? "lightgreen" : "salmon" }}>
          {msg}
        </div>
      )}

      <div style={{ marginTop: 22 }}>
        {loading && <p>טוען שעות…</p>}

        {!loading && slots.length > 0 && (
          <>
            <h3 style={{ marginBottom: 10 }}>שעות פנויות</h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              {slots.map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    setMsg(null);
                    setSelectedTime(t);
                  }}
                  style={{
                    padding: "10px 12px",
                    border: "1px solid #444",
                    background: "transparent",
                    color: "white",
                    borderRadius: 10,
                    cursor: "pointer",
                    minWidth: 78,
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
          </>
        )}

        {!loading && serviceId && date && slots.length === 0 && (
          <p style={{ marginTop: 16 }}>אין שעות פנויות בתאריך זה</p>
        )}
      </div>

      {/* Popup */}
      {selectedTime && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
          onClick={() => setSelectedTime(null)}
        >
          <div
            style={{
              background: "#111",
              border: "1px solid #333",
              borderRadius: 14,
              padding: 18,
              width: "100%",
              maxWidth: 420,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginTop: 0 }}>אישור תור</h3>
            <p style={{ color: "#aaa", marginTop: 6 }}>
              {selectedService?.name} • {date} • {selectedTime}
            </p>

            <div style={{ marginTop: 12 }}>
              <label style={{ display: "block", marginBottom: 6 }}>שם מלא</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                style={{ padding: 10, width: "100%" }}
                placeholder="לדוגמה: שרון לוי"
              />
            </div>

            <div style={{ marginTop: 12 }}>
              <label style={{ display: "block", marginBottom: 6 }}>טלפון</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                style={{ padding: 10, width: "100%" }}
                placeholder="05X-XXXXXXX"
              />
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
              <button
                onClick={() => setSelectedTime(null)}
                style={{
                  padding: "10px 12px",
                  background: "#222",
                  color: "white",
                  border: "1px solid #333",
                  borderRadius: 10,
                  cursor: "pointer",
                  flex: 1,
                }}
              >
                ביטול
              </button>

              <button
                onClick={confirmBooking}
                disabled={booking}
                style={{
                  padding: "10px 12px",
                  background: "white",
                  color: "black",
                  border: "none",
                  borderRadius: 10,
                  cursor: "pointer",
                  flex: 1,
                }}
              >
                {booking ? "קובע…" : "אשר תור"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
