"use client";

import { useEffect, useState } from "react";
import { request, type Alert } from "../../lib/api";

import { useCanOperate } from "../../lib/auth";

export default function AlertsPage() {
  const canOperate = useCanOperate();
  const [alerts, setAlerts] = useState<Alert[]>();
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState<number>();
  useEffect(() => {
    request<Alert[]>("/alerts/").then(setAlerts).catch((err: Error) => setError(err.message));
  }, []);
  async function resolve(id: number) {
    setSaving(id);
    setError("");
    try {
      const updated = await request<Alert>(`/alerts/${id}/resolve`, { method: "PATCH" });
      setAlerts((items) => items?.map((item) => item.id === id ? updated : item));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(undefined);
    }
  }
  const filtered = alerts?.filter((item) =>
    (!status || item.status === status) &&
    `${item.sensor_id} ${item.message}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold">Noise alerts</h1>
      <div className="flex flex-wrap gap-3">
        <input aria-label="Search alerts" placeholder="Search alerts" className="rounded border bg-white p-2" value={query} onChange={(event) => setQuery(event.target.value)} />
        <select aria-label="Alert status" className="rounded border bg-white p-2" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All statuses</option><option>Active</option><option>Resolved</option>
        </select>
      </div>
      {error && <p role="alert">{error}</p>}
      {!alerts && !error && <p role="status">Loading alerts…</p>}
      {filtered?.length === 0 && <p>No matching alerts.</p>}
      {filtered?.map((item) => (
        <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded bg-white p-4">
          <div><strong>Sensor {item.sensor_id}</strong><p>{item.message}</p>
            <p className="text-sm text-slate-600">{new Date(item.created_at).toLocaleString()} · {item.status}</p></div>
          {canOperate && item.status === "Active" && <button className="rounded bg-blue-700 px-4 py-2 text-white disabled:opacity-50" disabled={saving !== undefined} onClick={() => void resolve(item.id)}>Resolve</button>}
        </article>
      ))}
    </section>
  );
}
