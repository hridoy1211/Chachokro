// @ts-nocheck
// সাপ লুডু ও ঘর লুডুর জন্য কমন Web Audio API সাউন্ড ইঞ্জিন

let audioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

// ডাইস গড়ানোর হালকা, রিয়েলিস্টিক প্লাস্টিক/কাঠের ক্লিক সাউন্ড (নোটিফিকেশন ভলিউম লেভেল)
export function playDiceRollSound(durationMs = 1500, muted = false) {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const totalSec = durationMs / 1000;

  // অসম বিরতিতে রিয়েলিস্টিক ছক্কা গড়ানোর টাইমিং (শেষে ধীরে ধীরে থামে)
  const tapTimes = [];
  let t = 0.03;
  while (t < totalSec - 0.14) {
    tapTimes.push(t);
    const progress = t / totalSec;
    const minGap = 0.045 + progress * 0.085;
    const jitter = Math.random() * (0.055 + progress * 0.06);
    t += minGap + jitter;
  }
  // শেষের থামার ছোট্ট ট্যাপ
  tapTimes.push(Math.max(0.12, totalSec - 0.06));

  tapTimes.forEach((offset, idx) => {
    const start = now + offset;
    const progress = offset / totalSec;
    const isLast = idx === tapTimes.length - 1;

    // খুব ছোট হাই-ফ্রিকোয়েন্সি নয়েজ বার্স্ট (কোনো ভারী বেজ নেই)
    const bufLen = Math.floor(ctx.sampleRate * 0.014);
    const buffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.22));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(
      isLast ? 1950 : 1800 + Math.random() * 1600,
      start
    );
    filter.Q.setValueAtTime(3.2, start);

    const gain = ctx.createGain();
    const baseVol = isLast ? 0.06 : 0.038 + Math.random() * 0.022;
    const vol = baseVol * (1 - progress * 0.25);
    gain.gain.setValueAtTime(Math.max(0.018, vol), start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.018);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(start);
    noise.stop(start + 0.02);
  });
}

// গুটি স্লাইড করার নরম হুশ / শাঁই সাউন্ড (নোটিফিকেশন ভলিউম লেভেল)
export function playSlideSound(durationMs = 450, pitchDirection = 'flat', muted = false) {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const durSec = Math.max(0.18, durationMs / 1000);

  const bufLen = Math.floor(ctx.sampleRate * durSec);
  const buffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufLen; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.setValueAtTime(1.9, now);

  if (pitchDirection === 'up') {
    filter.frequency.setValueAtTime(480, now);
    filter.frequency.exponentialRampToValueAtTime(1350, now + durSec);
  } else if (pitchDirection === 'down') {
    filter.frequency.setValueAtTime(1150, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + durSec);
  } else {
    filter.frequency.setValueAtTime(540, now);
    filter.frequency.exponentialRampToValueAtTime(880, now + durSec * 0.45);
    filter.frequency.exponentialRampToValueAtTime(440, now + durSec);
  }

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.052, now + Math.min(0.06, durSec * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.001, now + durSec);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + durSec + 0.02);
}