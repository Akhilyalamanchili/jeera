import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "JEERA · Super30 Engineering Workspace",
  description: "Super30’s private engineering collaboration workspace.",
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
