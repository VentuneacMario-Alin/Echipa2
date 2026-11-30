import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.ts";
import { useAuth } from "../AuthContext.tsx";
import BookingCalendar from "../components/BookingCalendar.tsx";
import Navbar from "../components/Navbar.tsx";
import { formatDateRo, formatStatus, getResourceImageUrl } from "../resourceMeta.ts";
import type { Booking, Resource, User } from "../types";

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatBookingDateTime(value: string): string {
  const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value);
  const date = new Date(hasTimezone ? value : `${value}Z`);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.toLocaleDateString("ro-RO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })} ${date.toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" })}`;
}

export default function ResourceDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isEditor, isAdmin } = useAuth();

  const [resource, setResource] = useState<Resource | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [usersMap, setUsersMap] = useState<Map<number, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(todayIso);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("12:00");
  const [notes, setNotes] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState("");

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast(""), 2800);
  }, []);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      const [resData, bookData] = await Promise.all([
        api<Resource>(`/resources/${id}`),
        api<Booking[]>(`/resources/${id}/bookings`),
      ]);
      setResource(resData);
      setBookings(bookData || []);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Nu am putut încărca detaliile resursei.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (!isAdmin) return;
    api<User[]>("/users")
      .then((list) => {
        const map = new Map<number, string>();
        for (const item of list || []) {
          map.set(item.id, item.name);
        }
        setUsersMap(map);
      })
      .catch(() => {
        // Ignorat daca lista de utilizatori nu poate fi incarcata.
      });
  }, [isAdmin]);

  const upcomingBookings = useMemo(
    () => bookings.filter((item) => item.status !== "cancelled"),
    [bookings]
  );

  async function handleBookingSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id) return;
    setBookingError("");

    if (!startDate || !endDate || !startTime || !endTime) {
      setBookingError("Selectează datele și orele de început și de sfârșit.");
      return;
    }
    const startDateTime = new Date(`${startDate}T${startTime}:00`);
    const endDateTime = new Date(`${endDate}T${endTime}:00`);
    if (
      Number.isNaN(startDateTime.getTime()) ||
      Number.isNaN(endDateTime.getTime()) ||
      endDateTime <= startDateTime
    ) {
      setBookingError("Data și ora de sfârșit trebuie să fie după data și ora de început.");
      return;
    }

    setBookingBusy(true);
    try {
      await api<Booking>(`/resources/${id}/bookings`, {
        method: "POST",
        body: JSON.stringify({
          start_at: startDateTime.toISOString(),
          end_at: endDateTime.toISOString(),
          notes: notes.trim() || null,
        }),
      });
      setNotes("");
      showToast("Rezervarea a fost confirmată.");
      await loadDetail();
    } catch (failure) {
      setBookingError(failure instanceof Error ? failure.message : "Rezervarea nu a putut fi înregistrată.");
    } finally {
      setBookingBusy(false);
    }
  }

  async function handleCancelBooking(bookingId: number) {
    if (!window.confirm("Anulezi această rezervare?")) return;
    try {
      await api<Booking>(`/resources/bookings/${bookingId}/cancel`, { method: "PATCH" });
      showToast("Rezervarea a fost anulată.");
      await loadDetail();
    } catch (failure) {
      showToast(failure instanceof Error ? failure.message : "Nu am putut anula rezervarea.");
    }
  }

  async function handleDeleteResource() {
    if (!resource) return;
    if (!window.confirm(`Ștergi resursa „${resource.name}”? Acțiunea nu poate fi anulată.`)) return;
    try {
      await api<null>(`/resources/${resource.id}`, { method: "DELETE" });
      navigate("/resources", { replace: true });
    } catch (failure) {
      showToast(failure instanceof Error ? failure.message : "Nu am putut șterge resursa.");
    }
  }

  const imageUrl = getResourceImageUrl(resource);
  const extraAttachments = (resource?.attachments || []).filter((item) => item.title !== "__image__");
  const attributeEntries = Object.entries(resource?.attributes || {});

  return (
    <div className="page-shell">
      <Navbar />

      <main className="page-container">
        <Link className="back-link" to="/resources">
          ‹ Înapoi la resurse
        </Link>

        {loading ? (
          <div className="empty-card">Se încarcă detaliile resursei…</div>
        ) : error || !resource ? (
          <div className="alert-banner is-error" role="alert">
            {error || "Resursa nu a fost găsită."}
          </div>
        ) : (
          <>
            <section className="detail-top-grid">
              <div className="placeholder-box detail-image-box">
                {imageUrl ? <img src={imageUrl} alt={resource.name} /> : <span>[Imagine resursă]</span>}
              </div>

              <div>
                <div className="detail-header-bar">
                  <h1>{resource.name}</h1>
                  {isEditor && (
                    <div className="detail-editor-actions">
                      <Link className="btn btn-secondary btn-sm" to={`/resources/${resource.id}/edit`}>
                        Editează
                      </Link>
                      <button className="btn btn-danger btn-sm" type="button" onClick={handleDeleteResource}>
                        Șterge
                      </button>
                    </div>
                  )}
                </div>

                <div className="detail-chips-row">
                  <span className="pill-chip">{resource.category_name || "Fără categorie"}</span>
                  <span className="pill-chip">{resource.type_name}</span>
                  {resource.tags.map((tag) => (
                    <span key={tag} className="pill-chip">
                      {tag}
                    </span>
                  ))}
                  <span className={`pill-chip is-status-${resource.status}`}>{formatStatus(resource.status)}</span>
                </div>

                <div className="detail-info-card">
                  <h2>Descriere</h2>
                  <p className="detail-description-text">
                    {resource.description || "Nu a fost adăugată o descriere pentru această resursă."}
                  </p>

                  <dl className="detail-specs-grid">
                    <div className="detail-spec-item">
                      <dt>Locație</dt>
                      <dd>{resource.location || "Nespecificată"}</dd>
                    </div>
                    <div className="detail-spec-item">
                      <dt>Identificator</dt>
                      <dd>{resource.identifier || "Nespecificat"}</dd>
                    </div>
                    <div className="detail-spec-item">
                      <dt>Data achiziției</dt>
                      <dd>{resource.acquired_on ? formatDateRo(resource.acquired_on) : "Nespecificată"}</dd>
                    </div>
                    <div className="detail-spec-item">
                      <dt>Ultima actualizare</dt>
                      <dd>{formatDateRo(resource.updated_at)}</dd>
                    </div>
                    {attributeEntries.map(([key, value]) => (
                      <div key={key} className="detail-spec-item">
                        <dt>{key}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>

                  {extraAttachments.length > 0 && (
                    <div className="detail-attachments">
                      {extraAttachments.map((att, idx) => {
                        const label = att.title || att.file_name || att.url || "Atașament";
                        return att.kind === "link" && att.url && /^https?:\/\//i.test(att.url) ? (
                          <a
                            key={att.id ?? idx}
                            className="pill-chip"
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {label} ↗
                          </a>
                        ) : (
                          <span key={att.id ?? idx} className="pill-chip">
                            {label}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className="detail-bottom-grid">
              <div className="panel-card">
                <h2>Rezervă resursa</h2>

                <form className="form-stack" onSubmit={handleBookingSubmit}>
                  <div className="booking-dates-row">
                    <label className="field-label">
                      <span>Data început</span>
                      <input
                        className="input-control"
                        type="date"
                        min={todayIso()}
                        value={startDate}
                        onChange={(event) => setStartDate(event.target.value)}
                      />
                    </label>
                    <label className="field-label">
                      <span>Data sfârșit</span>
                      <input
                        className="input-control"
                        type="date"
                        min={startDate || todayIso()}
                        value={endDate}
                        onChange={(event) => setEndDate(event.target.value)}
                      />
                    </label>
                  </div>

                  <div className="booking-dates-row">
                    <label className="field-label">
                      <span>Ora început</span>
                      <input
                        className="input-control"
                        type="time"
                        step={900}
                        value={startTime}
                        onChange={(event) => setStartTime(event.target.value)}
                        required
                      />
                    </label>
                    <label className="field-label">
                      <span>Ora sfârșit</span>
                      <input
                        className="input-control"
                        type="time"
                        step={900}
                        value={endTime}
                        onChange={(event) => setEndTime(event.target.value)}
                        required
                      />
                    </label>
                  </div>

                  <BookingCalendar
                    startDate={startDate}
                    endDate={endDate}
                    bookings={upcomingBookings}
                    onSelectRange={(nextStart, nextEnd) => {
                      setStartDate(nextStart);
                      setEndDate(nextEnd);
                    }}
                  />

                  <p className="detail-description-text">
                    Zilele marcate au deja o rezervare; alte intervale pot fi disponibile.
                  </p>

                  <label className="field-label">
                    <span>Scop / observații (opțional)</span>
                    <textarea
                      className="textarea-control"
                      rows={3}
                      maxLength={1000}
                      placeholder="Ex. Experiment laborator, analiză probe..."
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                    />
                  </label>

                  {resource.status !== "disponibil" && (
                    <p className="form-error">
                      Resursa are statusul „{formatStatus(resource.status)}” și nu poate fi rezervată momentan.
                    </p>
                  )}

                  {bookingError && (
                    <p className="form-error" role="alert">
                      {bookingError}
                    </p>
                  )}

                  <div>
                    <button
                      className="btn btn-primary"
                      type="submit"
                      disabled={bookingBusy || resource.status !== "disponibil"}
                    >
                      {bookingBusy ? "Se confirmă…" : "Confirmă rezervarea"}
                    </button>
                  </div>
                </form>
              </div>

              <div className="panel-card">
                <h2>Rezervări viitoare</h2>

                {upcomingBookings.length === 0 ? (
                  <p className="detail-description-text">Nu există rezervări înregistrate pentru această resursă.</p>
                ) : (
                  <div className="upcoming-bookings-list">
                    {upcomingBookings.map((booking) => {
                      const canCancel = isEditor || user?.id === booking.user_id;
                      const ownerLabel =
                        user?.id === booking.user_id
                          ? user.name
                          : usersMap.get(booking.user_id) || `Utilizator #${booking.user_id}`;
                      return (
                        <div key={booking.id} className="booking-item">
                          <div className="booking-item-info">
                            <strong>
                              {formatBookingDateTime(booking.start_at)} – {formatBookingDateTime(booking.end_at)}
                            </strong>
                            <span>
                              {ownerLabel}
                              {booking.notes ? ` · ${booking.notes}` : ""}
                            </span>
                          </div>
                          {canCancel && (
                            <button
                              className="btn btn-secondary btn-sm"
                              type="button"
                              onClick={() => handleCancelBooking(booking.id)}
                            >
                              Anulează
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </main>

      <div className={`toast${toast ? " is-visible" : ""}`} role="status" aria-live="polite">
        {toast}
      </div>
    </div>
  );
}
