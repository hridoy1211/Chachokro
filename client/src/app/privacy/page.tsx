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
    title: 'গোপনীয়তা নীতি ও নিয়মাবলি',
    subtitle: 'চা চক্র কীভাবে আপনার প্রাইভেসি রক্ষা করে',
    updated: 'সর্বশেষ আপডেট: ডিসেম্বর ২০২৬',
    sections: [
      {
        heading: '১. কোনো ব্যক্তিগত তথ্য নেওয়া হয় না',
        body: 'চা চক্রে আড্ডা দিতে কোনো নাম, ইমেইল, ফোন নম্বর, পাসওয়ার্ড বা অ্যাকাউন্ট লাগে না।'
      },
      {
        heading: '২. জিরো চ্যাট হিস্ট্রি',
        body: 'কোনো চ্যাট ডেটাবেজে সেভ করা হয় না। আপনি টেবিল ছেড়ে বের হয়ে গেলে বা টেবিল ফাঁকা হলে সার্ভারের মেমোরি ও আপনার ব্রাউজার (localStorage) থেকে কথোপকথন মুছে যায়।'
      },
      {
        heading: '৩. নিরাপত্তার জন্য যা ব্যবহার হয়',
        body: 'রিলোড বা নেটওয়ার্ক ড্রপের পর একই টেবিলে ফেরার জন্য ও আসল অনলাইন সংখ্যা দেখাতে ব্রাউজারে একটি র‍্যান্ডম clientId রাখা হয়। স্প্যাম ও অতিরিক্ত কানেকশন ঠেকাতে অস্থায়ীভাবে IP-ভিত্তিক লিমিট ব্যবহার করা হয়। থিম ও ভাষার পছন্দ শুধু আপনার ব্রাউজারেই থাকে।'
      },
      {
        heading: '৪. কমিউনিটি গাইডলাইন',
        body: 'সবার নিরাপত্তার জন্য চ্যাটে ফোন নম্বর, যেকোনো লিংক, সোশ্যাল মিডিয়া আইডি বা অশালীন শব্দ শেয়ার করা নিষেধ। কোনো অতিথিকে বিরক্তিকর মনে হলে তার সিটে ক্লিক করে তাকে লুকিয়ে (Hide) রাখতে পারবেন।'
      }
    ]
  },
  en: {
    back: '← Back to Home',
    title: 'Privacy Policy & Guidelines',
    subtitle: 'How Cha Chokro protects your privacy',
    updated: 'Last updated: December 2026',
    sections: [
      {
        heading: '1. No Personal Data Required',
        body: 'Cha Chokro requires no name, email, phone number, password, or account to join a table.'
      },
      {
        heading: '2. Zero Chat History',
        body: 'Conversations are not saved in any database. When you leave a table or the table becomes empty, messages are cleared from server memory and your browser (localStorage).'
      },
      {
        heading: '3. Minimal Technical Data',
        body: 'A random clientId is stored locally to support reconnection and accurate online counts. Temporary IP-based connection limits help prevent spam or abuse. Theme and language preferences stay only in your browser.'
      },
      {
        heading: '4. Community Guidelines',
        body: 'For everyone’s safety, sharing phone numbers, links, social media handles, or abusive language is not allowed. You can tap any guest’s seat to hide them if needed.'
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