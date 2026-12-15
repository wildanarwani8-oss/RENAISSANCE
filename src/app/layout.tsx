import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "LYCEUM | IX — Imperial Academy",
  description:
    "Ruang belajar, berkarya, dan bertumbuh. Sebuah ekosistem pendidikan yang memuliakan manusia dan profesi pendidik.",
  applicationName: "LYCEUM | IX",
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
      <body>{children}</body>
    </html>
  );
}
