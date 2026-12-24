import type { Metadata, Viewport } from "next";
import { Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";

const notoSansBengali = Noto_Sans_Bengali({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans-bengali",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#110d0a",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://chachokro.vercel.app"),
  title: "চা চক্র — Cha Chokro",
  description:
    "চায়ে চুমুক, অচেনা মন, জমুক আড্ডা সারাক্ষণ। কোনো লগইন বা প্রোফাইল নেই।",
  openGraph: {
    title: "চা চক্র — Cha Chokro",
    description:
      "চায়ে চুমুক, অচেনা মন, জমুক আড্ডা সারাক্ষণ। কোনো লগইন বা প্রোফাইল নেই।",
    url: "https://chachokro.vercel.app",
    type: "website",
    locale: "bn_BD",
    siteName: "চা চক্র",
    images: [
  {
    url: "/og-image.jpeg",
    width: 1200,
    height: 630,
    type: "image/jpeg",
    alt: "চা চক্র — Cha Chokro",
  },
],
  },
  twitter: {
    card: "summary_large_image",
    title: "চা চক্র — Cha Chokro",
    description:
      "চায়ে চুমুক, অচেনা মন, জমুক আড্ডা সারাক্ষণ। কোনো লগইন বা প্রোফাইল নেই।",
    images: ["/og-image.jpeg"], // .jpg হলে এখানেও .jpg দিও
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="bn" className={notoSansBengali.variable}>
      <body className="font-sans bg-[#110d0a] text-[#f3ebe1] antialiased selection:bg-[#d98b3c]/30 selection:text-[#f3ebe1]">
        {children}
      </body>
    </html>
  );
}