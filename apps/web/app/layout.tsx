import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-montserrat",
});

export const metadata: Metadata = {
  title: "Apex Logistics — Logistics That Moves Your World Forward",
  description:
    "End-to-end logistics solutions with speed, visibility, and care — delivered globally. Track a container, B/L, or booking in seconds — no login.",
  openGraph: {
    title: "Apex Logistics — Logistics That Moves Your World Forward",
    description: "End-to-end logistics with live shipment visibility. Track your container, B/L, or booking.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b132b",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`dark ${inter.variable} ${montserrat.variable}`}>
      <body>{children}</body>
    </html>
  );
}
