"use client";

import { useEffect, useState, type FormEvent } from "react";
import { request } from "../../lib/api";

type Profile = { name: string; email: string };

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile>();
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    request<Profile>("/auth/profile").then((user) => { setProfile(user); setName(user.name); })
      .catch((err: Error) => setMessage(err.message));
  }, []);
  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      setProfile(await request<Profile>("/auth/profile", { method: "PUT", body: JSON.stringify({ name }) }));
      setMessage("Profile saved.");
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold">Profile</h1>
      {message && <p role="status">{message}</p>}
      {!profile && !message && <p>Loading profile…</p>}
      {profile && <form onSubmit={save} className="grid max-w-lg gap-4 rounded-lg bg-white p-5">
        <p className="break-all">{profile.email}</p>
        <label className="grid gap-1">Name<input className="rounded border p-2" value={name} maxLength={100} required onChange={(event) => setName(event.target.value)} /></label>
        <button className="rounded bg-blue-700 p-2 text-white disabled:opacity-50" disabled={saving}>Save profile</button>
      </form>}
    </section>
  );
}
