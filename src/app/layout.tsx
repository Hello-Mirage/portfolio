import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "YOUR NAME — Interactive Portfolio",
  description:
    "A cinematic scroll-driven portfolio experience where every shot leads through featured works straight to the bullseye.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full bg-[#05070a] text-zinc-100 selection:bg-amber-500/30 selection:text-amber-200 overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
