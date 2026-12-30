import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Renaissance QA Bridge",
  description: "Read-only MCP bridge for Renaissance CircleCI QA.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, padding: "3rem 1.5rem", background: "#0b1020", color: "#f4f6fb" }}>
        {children}
      </body>
    </html>
  );
}
