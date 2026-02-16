"use client";

import { useEffect, useState } from "react";

type Appointment = {
  id: string;
  start_at: string;
  end_at: string;
  status: string;
  services: { name: string } | null;
  patients: { full_name: string; phone: string } | null;
};

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("he-IL", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusLabel(status: string) {
  switch (status) {
    case "scheduled":
      return "מתוזמן";
    case "cancelled":
      return "בוטל";
    case "done":
      return "בוצע";
    case "no_show":
      return "לא הגיעה";
    default:
      return status;
  }
}

function statusColor(status: string) {
  switch (status) {
    case "done":
      return "#22c55e"; // ירוק
    case "scheduled":
      return "#3b82f6"; // כחול
    case "no_show":
      return "#f59e0b"; // כתום
    case "cancelled":
      return "#ef4444"; // אדום
    default:
      return "#999";
  }
}

export default function AdminPage() {
  // auth
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");

  // data
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(false);

  // filters
  const [statusFilter, setStatusFilter] = useState<
    "all" | "scheduled" | "done" | "no_show" | "cancelled"
  >("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (sessionStorage.getItem("admin_auth") === "true") {
      setAuthenticated(true);
    }
  }, []);

  async function login() {
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });

    const j = await res.json();

    if (!res.ok || !j.ok) {
      alert("סיסמה שגויה");
      return;
    }

    sessionStorage.setItem("admin_auth", "true");
    setAuthenticated(true);
    setPassword("");
  }

  function logout() {
    sessionStorage.removeItem("admin_auth");
    setAuthenticated(false);
  }

  async function loadAppointments() {
    setLoading(true);
    const res = await fetch(`/api/admin/appointments?date=${date}`);
    const j = await res.json();
    setAppointments(j.appointments || []);
    setLoading(false);
  }

  async function setStatus(appointmentId: string, status: string) {
    try {
      const res = await fetch("/api/admin/set-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointment_id: appointmentId, status }),
      });

      const j = await res.json();

      if (!res.ok || !j.ok) {
        alert(j.error || "שגיאה בעדכון סטטוס");
        return;
      }

      await loadAppointments();
    } catch (err) {
      console.error("Status update failed:", err);
      alert("שגיאת רשת");
    }
  }

  // לטעון תורים רק אחרי התחברות (כדי לא להפעיל API סתם)
  useEffect(() => {
    if (authenticated) loadAppointments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, authenticated]);

  const filteredAppointments = appointments.filter((a) => {
    const statusOk = statusFilter === "all" ? true : a.status === statusFilter;

    const q = query.trim().toLowerCase();
    if (!q) return statusOk;

    const name = (a.patients?.full_name ?? "").toLowerCase();
    const phone = (a.patients?.phone ?? "").toLowerCase();
    const service = (a.services?.name ?? "").toLowerCase();

    const queryOk = name.includes(q) || phone.includes(q) || service.includes(q);
    return statusOk && queryOk;
  });

  // LOGIN SCREEN
  if (!authenticated) {
    return (
      <main dir="rtl" style={{ padding: 40, fontFamily: "sans-serif" }}>
        <h1 style={{ fontSize: 32, marginBottom: 12 }}>כניסת מנהל</h1>

        <label style={{ display: "block", marginBottom: 6 }}>סיסמה</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          style={{ padding: 10, borderRadius: 8, width: 260 }}
          placeholder="הכנס סיסמה"
        />

        <div style={{ marginTop: 12 }}>
          <button
            onClick={login}
            style={{
              padding: "8px 12px",
              background: "black",
              color: "white",
              border: "none",
              cursor: "pointer",
              borderRadius: 8,
            }}
          >
            התחבר
          </button>
        </div>
      </main>
    );
  }

  // ADMIN SCREEN
  return (
    <main dir="rtl" style={{ padding: 40, fontFamily: "sans-serif" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
          gap: 12,
        }}
      >
        <h1 style={{ fontSize: 32, margin: 0 }}>ניהול יומן</h1>

        <button
          onClick={logout}
          style={{
            padding: "8px 12px",
            borderRadius: 8,
            border: "1px solid #333",
            cursor: "pointer",
            background: "transparent",
          }}
        >
          התנתק
        </button>
      </div>

      {/* Date */}
      <div style={{ marginBottom: 16 }}>
        <label style={{ display: "block", marginBottom: 6 }}>בחר תאריך</label>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          style={{ padding: 10, borderRadius: 8 }}
        />
      </div>

      {/* Status Filter */}
      <div style={{ marginBottom: 16 }}>
        <label style={{ display: "block", marginBottom: 6 }}>סינון לפי סטטוס</label>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          style={{ padding: 10, borderRadius: 8 }}
        >
          <option value="all">הכל</option>
          <option value="scheduled">מתוזמנים</option>
          <option value="done">בוצעו</option>
          <option value="no_show">לא הגיעו</option>
          <option value="cancelled">בוטלו</option>
        </select>
      </div>

      {/* Search */}
      <div style={{ marginBottom: 20 }}>
        <label style={{ display: "block", marginBottom: 6 }}>חיפוש (שם / טלפון / שירות)</label>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="לדוגמה: 052 / שירה / פדיקור"
          style={{ padding: 10, borderRadius: 8, width: 320 }}
        />
      </div>

      {loading && <p>טוען...</p>}

      {!loading && filteredAppointments.length === 0 && (
        <p>אין תורים מתאימים לסינון שבחרת</p>
      )}

      {!loading && filteredAppointments.length > 0 && (
        <div style={{ marginTop: 16, overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #333" }}>
                <th style={{ textAlign: "right", padding: 10 }}>שעה</th>
                <th style={{ textAlign: "right", padding: 10 }}>שירות</th>
                <th style={{ textAlign: "right", padding: 10 }}>לקוחה</th>
                <th style={{ textAlign: "right", padding: 10 }}>טלפון</th>
                <th style={{ textAlign: "right", padding: 10 }}>סטטוס</th>
                <th style={{ textAlign: "right", padding: 10 }}>פעולות</th>
              </tr>
            </thead>

            <tbody>
              {filteredAppointments.map((a) => {
                const canAct = a.status === "scheduled";

                return (
                  <tr key={a.id} style={{ borderBottom: "1px solid #222" }}>
                    <td style={{ padding: 10, whiteSpace: "nowrap" }}>
                      {formatTime(a.end_at)} - {formatTime(a.start_at)}
                    </td>

                    <td style={{ padding: 10 }}>{a.services?.name ?? "שירות"}</td>

                    <td style={{ padding: 10 }}>{a.patients?.full_name ?? "לקוחה"}</td>

                    <td style={{ padding: 10, whiteSpace: "nowrap" }}>
                      {a.patients?.phone ?? "-"}
                    </td>

                    <td style={{ padding: 10 }}>
                      <strong style={{ color: statusColor(a.status) }}>
                        {statusLabel(a.status)}
                      </strong>
                    </td>

                    <td style={{ padding: 10 }}>
                      {canAct ? (
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <button
                            onClick={() => setStatus(a.id, "done")}
                            style={{
                              padding: "6px 10px",
                              borderRadius: 8,
                              border: "1px solid #333",
                              cursor: "pointer",
                            }}
                          >
                            בוצע
                          </button>

                          <button
                            onClick={() => setStatus(a.id, "no_show")}
                            style={{
                              padding: "6px 10px",
                              borderRadius: 8,
                              border: "1px solid #333",
                              cursor: "pointer",
                            }}
                          >
                            לא הגיעה
                          </button>

                          <button
                            onClick={() => setStatus(a.id, "cancelled")}
                            style={{
                              padding: "6px 10px",
                              borderRadius: 8,
                              border: "1px solid #333",
                              cursor: "pointer",
                            }}
                          >
                            בטל
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setStatus(a.id, "scheduled")}
                          style={{
                            padding: "6px 10px",
                            borderRadius: 8,
                            border: "1px solid #333",
                            cursor: "pointer",
                          }}
                        >
                          החזר ל״מתוזמן״
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
