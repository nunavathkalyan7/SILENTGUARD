"use client";

import { useEffect, useState } from "react";
import type { Profile } from "../lib/api";
import { useRouter } from "next/navigation";

import Sidebar from "@/components/dashboard/Sidebar";
import Navbar from "@/components/dashboard/Navbar";
import { AccountContext, getProfile, getToken } from "../lib/auth";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile>();
  const [error, setError] = useState("");

  useEffect(() => {
    async function checkUser() {
      if (!getToken()) {
        router.replace("/login");
        return;
      }

      setProfile(await getProfile());
    }

    void checkUser().catch(() => setError("Could not reach SilentGuard. Check the API and reload."));
  }, [router]);

  if (error) return <p role="alert" className="p-6">{error}</p>;

  if (!profile) {
    return (
      <div className="flex h-screen items-center justify-center text-xl font-semibold">
        Loading...
      </div>
    );
  }

  return (
    <AccountContext.Provider value={profile}>
    <div className="flex min-h-screen flex-col bg-slate-100 lg:flex-row">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
    </AccountContext.Provider>
  );
}
