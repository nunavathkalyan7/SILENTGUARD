import Link from "next/link";
import { Bell, UserCircle2 } from "lucide-react";

export default function Navbar() {
  return (
    <header className="flex items-center justify-between border-b bg-white px-6 py-4">
      <span className="font-semibold text-slate-800">Noise monitoring</span>
      <nav aria-label="Account" className="flex gap-4">
        <Link href="/dashboard/notifications" aria-label="Notifications"><Bell /></Link>
        <Link href="/dashboard/profile" aria-label="Profile"><UserCircle2 /></Link>
      </nav>
    </header>
  );
}
