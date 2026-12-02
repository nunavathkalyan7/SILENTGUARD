"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { request, type Alert, type Sensor } from "../lib/api";

export default function DashboardPage() {
  const [data, setData] = useState<{ sensors: Sensor[]; alerts: Alert[] }>();
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([request<Sensor[]>("/sensors/"), request<Alert[]>("/alerts/")])
      .then(([sensors, alerts]) => setData({ sensors, alerts }))
      .catch((err: Error) => setError(err.message));
  }, []);
  const online = data?.sensors.filter((sensor) => sensor.status === "Online") ?? [];
  return (
    <section className="space-y-5">
      <h1 className="text-3xl font-bold">SilentGuard dashboard</h1>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p role="status">Loading dashboard…</p>}
      {data && <>
        <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Registered sensors", data.sensors.length],
            ["Online sensors", online.length],
            ["Average latest reading", online.length ? `${(online.reduce((sum, sensor) => sum + sensor.current_noise, 0) / online.length).toFixed(1)} dB` : "No readings"],
            ["Active alerts", data.alerts.filter((alert) => alert.status === "Active").length],
          ].map(([label, value]) => <div className="rounded-lg bg-white p-5" key={label}>
            <dt className="text-slate-700">{label}</dt><dd className="mt-2 text-2xl font-bold">{value}</dd>
          </div>)}
        </dl>
        <h2 className="text-xl font-semibold">Recent alerts</h2>
        {data.alerts.length === 0 ? <p>No alerts recorded.</p> : <ul className="space-y-2">
          {data.alerts.slice(0, 5).map((alert) => <li key={alert.id} className="rounded bg-white p-4">{alert.message}</li>)}
        </ul>}
        <Link href="/dashboard/live" className="text-blue-700 underline">Open live monitoring</Link>
      </>}
    </section>
  );
}
