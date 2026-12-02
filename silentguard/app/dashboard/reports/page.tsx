"use client";

import { useEffect, useState, type FormEvent } from "react";
import { request, type Reading, type Sensor } from "../../lib/api";

export default function ReportsPage() {
  const [sensors, setSensors] = useState<Sensor[]>();
  const [report, setReport] = useState<Reading[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    request<Sensor[]>("/sensors/").then(setSensors).catch((err: Error) => setError(err.message));
  }, []);
  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const start = String(values.get("start") || "");
    const end = String(values.get("end") || "");
    setReport(undefined);
    setError("");
    if (start && end && start > end) {
      setError("The end date must be on or after the start date.");
      return;
    }
    setBusy(true);
    try {
      const readings = await request<Reading[]>(`/readings/${Number(values.get("sensor"))}`);
      setReport(readings.filter((reading) => {
        const date = new Date(reading.recorded_at);
        if (start && date < new Date(`${start}T00:00:00`)) return false;
        if (!end) return true;
        const dayAfterEnd = new Date(`${end}T00:00:00`);
        dayAfterEnd.setDate(dayAfterEnd.getDate() + 1);
        return date < dayAfterEnd;
      }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function download() {
    if (!report?.length) return;
    const rows = report.map((reading) => [reading.id, reading.sensor_id, reading.noise_level, reading.recorded_at].join(","));
    const url = URL.createObjectURL(new Blob([["id,sensor_id,noise_db,recorded_at", ...rows].join("\n")], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "silentguard-readings.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold">Reading reports</h1>
      {error && <p role="alert">{error}</p>}
      {!sensors && !error && <p role="status">Loading sensors…</p>}
      {sensors?.length === 0 && <p>Add a sensor before generating a report.</p>}
      {!!sensors?.length && <form onSubmit={generate} className="flex flex-wrap items-end gap-4 rounded bg-white p-4">
        <label className="grid gap-1">Sensor<select name="sensor" className="rounded border p-2">{sensors.map((sensor) => <option key={sensor.id} value={sensor.id}>{sensor.name}</option>)}</select></label>
        <label className="grid gap-1">Start date<input name="start" type="date" className="rounded border p-2" /></label>
        <label className="grid gap-1">End date<input name="end" type="date" className="rounded border p-2" /></label>
        <button disabled={busy} className="rounded bg-blue-700 p-2 text-white disabled:opacity-50">{busy ? "Loading…" : "Generate report"}</button>
      </form>}
      {report?.length === 0 && <p>No readings in the selected period.</p>}
      {!!report?.length && <div className="overflow-auto rounded bg-white p-4">
        <button className="mb-4 rounded bg-blue-700 p-2 text-white" onClick={download}>Download CSV</button>
        <table className="w-full text-left"><thead><tr><th>Recorded</th><th>Noise (dB)</th></tr></thead>
          <tbody>{report.map((reading) => <tr key={reading.id}><td>{new Date(reading.recorded_at).toLocaleString()}</td><td>{reading.noise_level}</td></tr>)}</tbody>
        </table>
      </div>}
    </section>
  );
}
