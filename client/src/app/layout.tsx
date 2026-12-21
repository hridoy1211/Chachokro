import type { Metadata, Viewport } from "next";
import { Hind_Siliguri } from "next/font/google";
import "./globals.css";

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hind-siliguri",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#110d0a",
};

export const metadata: Metadata = {
  title: "চা চক্র — Cha Chokro",
  description:
    "চায়ে চুমুক, অচেনা মন, জমুক আড্ডা সারাক্ষণ। কোনো লগইন বা প্রোফাইল নেই।",
  openGraph: {
    title: "চা চক্র — Cha Chokro",
    description:
      "চায়ে চুমুক, অচেনা মন, জমুক আড্ডা সারাক্ষণ। কোনো লগইন বা প্রোফাইল নেই।",
    type: "website",
    locale: "bn_BD",
    siteName: "চা চক্র",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="bn" className={hindSiliguri.variable}>
      <body className="font-sans bg-[#110d0a] text-[#f3ebe1] antialiased selection:bg-[#d98b3c]/30 selection:text-[#f3ebe1]">
        {children}
      </body>
    </html>
  );
}