import type { Metadata, Viewport } from "next";
import { Host_Grotesk, Literata } from "next/font/google";
import { AuthProvider } from "./context/AuthContext";
import { RunProvider } from "./context/RunContext";
import "./globals.css";

const grotesk = Host_Grotesk({ subsets: ["latin"], variable: "--font-grotesk" });
const literata = Literata({ subsets: ["latin"], variable: "--font-literata", style: ["normal", "italic"] });

const description = "Hiatus reads the abstracts on a research topic, compares what they claim, and proposes open questions. Then it searches again to check each one.";

export const metadata: Metadata = {
  metadataBase: new URL("https://hiatus-three.vercel.app"),
  title: { default: "Hiatus: find what hasn't been studied yet", template: "%s | Hiatus" },
  description,
  openGraph: { title: "Hiatus: find what hasn't been studied yet", description, siteName: "Hiatus", images: ["/opengraph-image"], locale: "en_US", type: "website" },
  twitter: { card: "summary_large_image", images: ["/opengraph-image"] },
  verification: { google: "yr2ccKxMOJIxIWUXMF7_7wOnmghet4IuDybjdBOqZI8" },
};

export const viewport: Viewport = { themeColor: "#e8e5e0" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${grotesk.variable} ${literata.variable}`}>
      <body>
        <AuthProvider><RunProvider>{children}</RunProvider></AuthProvider>
      </body>
    </html>
  );
}
