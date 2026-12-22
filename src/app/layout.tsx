import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import PwaRuntime from "./pwa-runtime";

export const metadata: Metadata = {
  title: "LYCEUM | IX — Imperial Academy",
  description:
    "Ruang belajar, berkarya, dan bertumbuh. Sebuah ekosistem pendidikan yang memuliakan manusia dan profesi pendidik.",
  applicationName: "LYCEUM | IX",
  manifest: "/manifest.webmanifest",
  icons: { icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }], apple: "/icons/icon-192.png" },
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Renaissance" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#10172a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="id">
      <body>
        <PwaRuntime />
        {children}
      </body>
    </html>
  );
}
