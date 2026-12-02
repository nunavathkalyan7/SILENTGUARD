"use client";

import { useEffect, useState, type FormEvent } from "react";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import { API_URL, getReadings, getSensors, request, type Reading, type Sensor } from "../../lib/api";
import { getToken, logout, useCanOperate } from "../../lib/auth";

const chartLimit = 300;


// ==========================================
// TYPES
// ==========================================

type StreamEvent =
  | { type: "ready" }
  | { type: "reading"; reading: Reading };

function mergeReadings(current: Reading[], incoming: Reading[]) {
  const byId = new Map(current.map((reading) => [reading.id, reading]));
  incoming.forEach((reading) => byId.set(reading.id, reading));
  return [...byId.values()].sort(
    (a, b) =>
      new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime() ||
      a.id - b.id
  ).slice(-chartLimit);
}


// ==========================================
// LIVE PAGE
// ==========================================

export default function LivePage() {
  const canOperate = useCanOperate();
  const [saving, setSaving] = useState(false);
  const [submission, setSubmission] = useState("");

  async function submitReading(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selectedSensor === null || saving) return;
    const level = Number(new FormData(event.currentTarget).get("level"));
    setSaving(true);
    setSubmission("");
    try {
      await request<Reading>("/readings/", {
        method: "POST",
        body: JSON.stringify({ sensor_id: selectedSensor, noise_level: level }),
      });
      setSubmission(`Saved ${level} dB.`);
    } catch (err) {
      setSubmission((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const [sensors, setSensors] = useState<Sensor[]>([]);

  const [selectedSensor, setSelectedSensor] =
    useState<number | null>(null);

  const [readings, setReadings] =
    useState<Reading[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");


  // ==========================================
  // GET SENSORS
  // ==========================================

  useEffect(() => {
    getSensors().then((items) => {
      setSensors(items);
      setSelectedSensor(items[0]?.id ?? null);
      if (items.length === 0) setLoading(false);
    }).catch((err: Error) => {
      setError(err.message);
      setLoading(false);
    });
  }, []);


  // ==========================================
  // LOAD HISTORY AND SUBSCRIBE TO LIVE READINGS
  // ==========================================

  useEffect(() => {

    if (selectedSensor === null) return;
    const sensorId = selectedSensor;
    const url = new URL(`${API_URL}/readings/ws/${sensorId}`);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    let active = true;
    let socket: WebSocket | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let retryDelay = 1000;

    function connect() {
      const token = getToken();
      if (!token) {
        setError("Sign in again to view live readings.");
        setLoading(false);
        return;
      }

      const connection = new WebSocket(url);
      socket = connection;
      connection.onopen = () => {
        if (active) connection.send(token);
      };
      connection.onmessage = async (event) => {
        if (!active) return;
        const message: StreamEvent = JSON.parse(event.data);
        if (message.type === "reading") {
          setReadings((current) => mergeReadings(current, [message.reading]));
          return;
        }

        retryDelay = 1000;
        try {
          // Subscribe first so readings saved during this request also arrive live.
          const history: Reading[] = await getReadings(sensorId, chartLimit);
          if (!active || connection.readyState !== WebSocket.OPEN) return;
          setReadings((current) => mergeReadings(current, history));
          setError("");
          setLoading(false);
        } catch {
          if (active && connection.readyState === WebSocket.OPEN) {
            setError("Failed to load reading history.");
            setLoading(false);
          }
        }
      };
      connection.onclose = (event) => {
        if (!active) return;
        setLoading(false);
        if (event.code === 4401 || event.code === 4404) {
          if (event.code === 4401) {
            logout();
            window.location.replace("/login");
          } else {
            setError("This sensor is no longer available.");
          }
          return;
        }

        setError("Live connection lost. Reconnecting…");
        retry = setTimeout(connect, retryDelay);
        retryDelay = Math.min(retryDelay * 2, 15000);
      };
    }

    connect();
    return () => {
      active = false;
      clearTimeout(retry);
      socket?.close();
    };

  }, [selectedSensor]);


  // ==========================================
  // PREPARE CHART DATA
  // ==========================================

  const chartData = readings.map(
    (reading) => ({

      time: new Date(
        reading.recorded_at
      ).toLocaleTimeString(),

      noise: reading.noise_level,

    })
  );


  // ==========================================
  // CURRENT NOISE
  // ==========================================

  const currentNoise =
    readings.length > 0
      ? readings[
          readings.length - 1
        ].noise_level
      : 0;


  // ==========================================
  // SELECTED SENSOR
  // ==========================================

  const currentSensor =
    sensors.find(
      (sensor) =>
        sensor.id === selectedSensor
    );


  // ==========================================
  // UI
  // ==========================================

  return (

    <div className="space-y-6">


      {/* ======================================
          HEADER
      ====================================== */}

      <div>

        <h1 className="text-3xl font-bold text-slate-900">
          Live Monitoring
        </h1>

        <p className="mt-2 text-slate-600">
          Monitor real-time noise levels from
          your sensors.
        </p>

      </div>


      {/* ======================================
          SENSOR SELECTOR
      ====================================== */}

      <div className="rounded-2xl bg-white p-6 shadow-md">

        <label htmlFor="live-sensor" className="mb-2 block font-semibold text-slate-700">

          Select Sensor

        </label>


        <select id="live-sensor"
          disabled={saving}

          value={
            selectedSensor ?? ""
          }

          onChange={(e) => {

            const value =
              Number(e.target.value);

            setSelectedSensor(value);
            setSubmission("");

            // Reset readings when
            // changing sensor

            setReadings([]);
            setError("");

            setLoading(true);

          }}

          className="w-full max-w-md rounded-lg border border-slate-300 bg-white p-3 outline-none focus:border-blue-500"

        >

          {sensors.length === 0 ? (

            <option value="">

              No sensors available

            </option>

          ) : (

            sensors.map(
              (sensor) => (

                <option
                  key={sensor.id}
                  value={sensor.id}
                >

                  {sensor.name}
                  {" — "}
                  {sensor.location}

                </option>

              )
            )

          )}

        </select>
        {canOperate && currentSensor && (
          <form onSubmit={submitReading} className="mt-5 grid max-w-md gap-2">
            <label htmlFor="manual-level" className="font-semibold">Manual reading (dB)</label>
            <p className="text-sm text-slate-600">Saves a reading for this sensor. Values above {currentSensor.noise_threshold} dB trigger an alert.</p>
            <div className="flex gap-2">
              <input id="manual-level" name="level" type="number" min="0" max="200" step="any"
                required className="min-w-0 flex-1 rounded border p-2" />
              <button disabled={saving} className="rounded bg-blue-700 px-4 py-2 text-white">
                {saving ? "Saving..." : "Submit reading"}
              </button>
            </div>
            <p role="status" className="text-sm">{submission}</p>
          </form>
        )}

      </div>


      {/* ======================================
          ERROR
      ====================================== */}

      {error && (

        <div className="rounded-lg bg-red-50 p-4 text-red-600">

          {error}

        </div>

      )}


      {/* ======================================
          SENSOR CARDS
      ====================================== */}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">


        {/* CURRENT NOISE */}

        <div className="rounded-2xl bg-white p-6 shadow-md">

          <p className="text-sm text-slate-500">

            Current Noise

          </p>

          <p className="mt-2 text-4xl font-bold text-blue-600">

            {readings.length > 0
              ? `${currentNoise} dB`
              : "--"}

          </p>

        </div>


        {/* TOTAL READINGS */}

        <div className="rounded-2xl bg-white p-6 shadow-md">

          <p className="text-sm text-slate-500">

            Readings in Chart

          </p>

          <p className="mt-2 text-4xl font-bold text-slate-900">

            {readings.length}

          </p>

        </div>


        {/* SENSOR */}

        <div className="rounded-2xl bg-white p-6 shadow-md">

          <p className="text-sm text-slate-500">

            Sensor

          </p>


          <p className="mt-2 text-2xl font-bold text-slate-900">

            {currentSensor
              ? currentSensor.name
              : "--"}

          </p>


          {currentSensor && (

            <p className="mt-1 text-sm text-slate-500">

              {currentSensor.location}

            </p>

          )}

        </div>

      </div>


      {/* ======================================
          GRAPH
      ====================================== */}

      <div className="rounded-2xl bg-white p-6 shadow-md">


        <div className="mb-6">

          <h2 className="text-xl font-bold text-slate-900">

            Noise Level

          </h2>

          <p className="text-sm text-slate-500">

            Live noise readings

          </p>

        </div>


        {/* LOADING */}

        {loading ? (

          <div className="flex h-80 items-center justify-center text-slate-500">

            Loading readings...

          </div>

        ) : readings.length === 0 ? (

          /* NO READINGS */

          <div className="flex h-80 items-center justify-center text-slate-500">

            No readings available for this sensor.

          </div>

        ) : (

          /* CHART */

          <div className="h-80 w-full">

            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 320, height: 320 }}
            >

              <LineChart

                data={chartData}

                margin={{
                  top: 10,
                  right: 20,
                  left: 10,
                  bottom: 10,
                }}

              >

                <CartesianGrid
                  strokeDasharray="3 3"
                />


                <XAxis
                  dataKey="time"
                />


                <YAxis

                  domain={[
                    "auto",
                    "auto",
                  ]}

                  label={{
                    value: "dB",
                    angle: -90,
                    position: "insideLeft",
                  }}

                />


                <Tooltip />


                <Line

                  type="monotone"

                  dataKey="noise"

                  strokeWidth={3}

                  dot={readings.length === 1}

                  isAnimationActive={false}

                />

              </LineChart>

            </ResponsiveContainer>

          </div>

        )}

      </div>

    </div>

  );
}
