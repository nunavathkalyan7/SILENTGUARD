import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "SilentGuard",
  description: "Sensor noise monitoring and alerts",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}