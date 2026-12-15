import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
export const metadata: Metadata = {
  title: {
    default: "JEERA · Workspace for engineering teams",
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
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
