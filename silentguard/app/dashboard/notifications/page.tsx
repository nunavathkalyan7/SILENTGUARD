"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { request, type Alert } from "../../lib/api";

export default function NotificationsPage() {
  const [alerts, setAlerts] = useState<Alert[]>();
  const [error, setError] = useState("");
  useEffect(() => {
    request<Alert[]>("/alerts/").then((items) => setAlerts(items.filter((item) => item.status === "Active")))
      .catch((err: Error) => setError(err.message));
  }, []);
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold">Notifications</h1>
      <Link className="text-blue-700 underline" href="/dashboard/alerts">Manage alerts</Link>
      {error && <p role="alert">{error}</p>}
      {!alerts && !error && <p role="status">Loading notifications…</p>}
      {alerts?.length === 0 && <p>No active noise alerts.</p>}
      {alerts?.map((item) => <article key={item.id} className="rounded bg-white p-4">
        <strong>Sensor {item.sensor_id}</strong><p>{item.message}</p>
        <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time>
      </article>)}
    </section>
  );
}
