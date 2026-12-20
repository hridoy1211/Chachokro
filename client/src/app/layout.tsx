import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Chayer Adda',
  description: 'কোনো লগইন ছাড়াই ৪ জনের টেবিলে বসে অপরিচিতদের সাথে প্রাণখোলা চায়ের আড্ডা।',
  openGraph: {
    title: 'Chayer Adda — চায়ের আড্ডা',
    description: 'কোনো লগইন বা পরিচয় ছাড়াই ৪ জনের টেবিলে বসে আড্ডা দিন।',
    type: 'website'
  }
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="bn">
      <body className="bg-[#0d0906] text-amber-50 antialiased">{children}</body>
    </html>
  );
}