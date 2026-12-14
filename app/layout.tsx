import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: {
    default: "JEERA · Project management for engineering teams",
    template: "%s · JEERA",
  },
  description:
    "JEERA is the workspace where engineering teams plan projects, run boards, and track delivery end to end.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
