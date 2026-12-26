// @ts-nocheck
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

const THEME_KEY = 'chachokro_theme';
const LANG_KEY = 'chachokro_lang';

const THEMES = {
  system: {
    pageBg: 'bg-[#0e0a08] text-[#f3ebe1]',
    cardBg: 'bg-[#1a1410] border-[#d98b3c]/20',
    muted: 'text-[#a39284]',
    accent: 'text-[#e5a663]',
    itemBg: 'bg-[#221b15] border-white/[0.06]'
  },
  light: {
    pageBg: 'bg-[#e3dcd1] text-[#1f1914]',
    cardBg: 'bg-[#ffffff] border-[#1f1914]/12',
    muted: 'text-[#6a5c4f]',
    accent: 'text-[#b86b24]',
    itemBg: 'bg-[#f8f5f0] border-[#1f1914]/10'
  },
  dark: {
    pageBg: 'bg-[#060608] text-[#f4f1ed]',
    cardBg: 'bg-[#121217] border-[#d98b3c]/18',
    muted: 'text-[#9494a0]',
    accent: 'text-[#e5a663]',
    itemBg: 'bg-[#181820] border-white/[0.07]'
  }
};

const CONTENT = {
  bn: {
    back: '← হোমে ফিরুন',
    title: 'গোপনীয়তা ও আড্ডার নিয়ম',
    subtitle: 'আপনার পরিচয় এখানে সবসময়ই গোপন থাকে',
    updated: 'সর্বশেষ আপডেট: ডিসেম্বর ২০২৬',
    sections: [
      {
        heading: '১. কোনো পরিচয় লাগে না',
        body: 'এখানে আড্ডা দিতে আপনার নাম, ফোন নম্বর, ইমেইল বা কোনো অ্যাকাউন্ট খুলতে হবে না। কেউ আপনাকে চিনবে না, আপনিও কাউকে না।'
      },
      {
        heading: '২. কোনো গল্প জমা থাকে না',
        body: 'আপনার কথাবার্তা কোথাও সেভ করে রাখা হয় না। আড্ডা শেষ করে বের হয়ে গেলেই সব লেখা চিরতরে মুছে যায়।'
      },
      {
        heading: '৩. নেটওয়ার্ক গেলে আবার ফিরতে পারবেন',
        body: 'মাঝপথে ফোনের নেটওয়ার্ক চলে গেলে বা পেজ রিলোড দিলে যেন একই টেবিলে আবার বসতে পারেন, শুধু সেটুকুর জন্যই সাময়িকভাবে আপনার ব্রাউজার মনে রাখে। আপনি কোন থিম বা ভাষা পছন্দ করেছেন, সেটাও শুধু আপনার ফোনেই থাকে।'
      },
      {
        heading: '৪. আড্ডার ছোট্ট কিছু নিয়ম',
        body: 'সবার নিরাপত্তার জন্য এখানে ফোন নম্বর, ফেসবুক বা কোনো লিংক এবং খারাপ ভাষা ব্যবহার করা নিষেধ। কোনো অতিথির কথা ভালো না লাগলে তার ওপর ট্যাপ করে তাকে লুকিয়ে রাখতে পারবেন।'
      }
    ]
  },
  en: {
    back: '← Back to Home',
    title: 'Privacy & Table Rules',
    subtitle: 'Your identity stays completely private here',
    updated: 'Last updated: December 2026',
    sections: [
      {
        heading: '1. No Identity Needed',
        body: 'You do not need a name, phone number, email, or account to join a table. Nobody knows who you are.'
      },
      {
        heading: '2. Nothing Is Saved',
        body: 'Your conversations are never stored permanently. Once you leave the table, all messages disappear for good.'
      },
      {
        heading: '3. Easy Reconnection',
        body: 'If your internet drops or you refresh the page, your browser temporarily remembers your seat so you can rejoin the same table. Your theme and language choices stay only on your device.'
      },
      {
        heading: '4. Simple Table Rules',
        body: 'To keep everyone safe, sharing phone numbers, links, social media IDs, or abusive words is not allowed. If someone bothers you, just tap their seat to hide them.'
      }
    ]
  }
};

export default function PrivacyPage() {
  const [theme, setTheme] = useState('system');
  const [lang, setLang] = useState('bn');

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_KEY);
      if (savedTheme && THEMES[savedTheme]) setTheme(savedTheme);
      const savedLang = localStorage.getItem(LANG_KEY);
      if (savedLang === 'bn' || savedLang === 'en') setLang(savedLang);
    } catch (e) {}
  }, []);

  const t = THEMES[theme] || THEMES.system;
  const copy = CONTENT[lang] || CONTENT.bn;

  return (
    <main className={`min-h-[100dvh] w-full flex items-center justify-center px-4 py-8 ${t.pageBg}`}>
      <div className={`w-full max-w-[520px] rounded-[26px] border p-6 sm:p-8 shadow-2xl ${t.cardBg}`}>
        <div className="mb-5 flex items-center justify-between gap-2">
          <Link
            href="/"
            className={`text-xs font-semibold transition hover:opacity-80 ${t.accent}`}
          >
            {copy.back}
          </Link>
          <span className={`text-[11px] ${t.muted}`}>{copy.updated}</span>
        </div>

        <h1 className="text-xl sm:text-2xl font-bold tracking-tight mb-1">
          {copy.title}
        </h1>
        <p className={`text-xs sm:text-sm mb-6 ${t.muted}`}>
          {copy.subtitle}
        </p>

        <div className="space-y-3">
          {copy.sections.map((sec) => (
            <section
              key={sec.heading}
              className={`rounded-2xl border p-4 ${t.itemBg}`}
            >
              <h2 className={`text-sm font-semibold mb-1.5 ${t.accent}`}>
                {sec.heading}
              </h2>
              <p className={`text-xs sm:text-[13px] leading-relaxed ${t.muted}`}>
                {sec.body}
              </p>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}