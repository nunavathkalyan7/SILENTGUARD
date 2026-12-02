export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

export type Profile = { id: number; name: string; email: string; role: string };
export type Alert = {
  id: number; sensor_id: number; noise_level: number; threshold: number;
  message: string; status: string; created_at: string;
};
export type SensorDetails = {
  name: string; location: string; latitude: number; longitude: number; noise_threshold: number;
};
export type Sensor = SensorDetails & {
  id: number; status: string; current_noise: number; created_at: string;
};
export type Reading = {
  id: number; sensor_id: number; noise_level: number; recorded_at: string;
};

export async function request<T>(path: string, options: RequestInit = {}, authenticated = true): Promise<T> {
  const headers = new Headers(options.headers);
  const token = authenticated ? localStorage.getItem("token") : null;
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (typeof options.body === "string") headers.set("Content-Type", "application/json");

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, cache: "no-store", headers });
  } catch {
    throw new Error("Could not reach the SilentGuard API.");
  }
  if (response.status === 401 && token && localStorage.getItem("token") === token) {
    localStorage.removeItem("token");
    window.location.replace("/login");
  }

  const data = await response.json().catch(() => null);
  if (response.ok && data !== null) return data as T;
  if (Array.isArray(data?.detail)) {
    throw new Error(data.detail.map((error: { msg: string }) => error.msg).join(", "));
  }
  throw new Error(typeof data?.detail === "string" ? data.detail : `Request failed (HTTP ${response.status}).`);
}

export function getSensors() {
  return request<Sensor[]>("/sensors/");
}

export function createSensor(sensor: SensorDetails) {
  return request<Sensor>("/sensors/", { method: "POST", body: JSON.stringify(sensor) });
}

export function updateSensor(id: number, sensor: SensorDetails) {
  return request<Sensor>(`/sensors/${id}`, { method: "PUT", body: JSON.stringify(sensor) });
}

export function deleteSensor(id: number) {
  return request(`/sensors/${id}`, { method: "DELETE" });
}

export function getReadings(id: number, limit?: number) {
  return request<Reading[]>(`/readings/${id}${limit ? `?limit=${limit}` : ""}`);
}
