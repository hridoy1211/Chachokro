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

// ডাইস গড়ানোর রিয়েলিস্টিক কাঠ/প্লাস্টিক ক্ল্যাটার সাউন্ড (ডিফল্ট ১.৫ সেকেন্ড)
export function playDiceRollSound(durationMs = 1500, muted = false) {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const totalSec = durationMs / 1000;

  // বাস্তবসম্মত ধীর হতে থাকা ট্যাপের টাইমিং
  const tapTimes = [];
  let t = 0.02;
  let gap = 0.055;
  while (t < totalSec - 0.06) {
    tapTimes.push(t);
    t += gap + Math.random() * 0.028;
    gap *= 1.14;
  }
  // শেষের থামার ট্যাপ
  tapTimes.push(Math.max(0.1, totalSec - 0.04));

  tapTimes.forEach((offset, idx) => {
    const start = now + offset;
    const progress = offset / totalSec;
    const isLast = idx === tapTimes.length - 1;

    // শর্ট নয়েজ বার্স্ট (ডাইসের খটখট টেক্সচার)
    const bufLen = Math.floor(ctx.sampleRate * 0.035);
    const buffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.28));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(
      (isLast ? 760 : 950 + Math.random() * 450) * (1 - progress * 0.25),
      start
    );
    filter.Q.setValueAtTime(2.6, start);

    const gain = ctx.createGain();
    const vol = isLast ? 0.16 : 0.12 - progress * 0.04;
    gain.gain.setValueAtTime(Math.max(0.03, vol), start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.04);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(start);
    noise.stop(start + 0.045);

    // হালকা বডি রেজোন্যান্স (ঠोस ছক্কার আওয়াজ)
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const baseFreq = isLast ? 220 : 280 + Math.random() * 90;
    osc.frequency.setValueAtTime(baseFreq, start);
    osc.frequency.exponentialRampToValueAtTime(110, start + 0.032);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(isLast ? 0.09 : 0.055, start);
    oscGain.gain.exponentialRampToValueAtTime(0.001, start + 0.035);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.04);
  });
}

// গুটি স্লাইড করার নরম হুশ / শাঁই সাউন্ড (স্লাইডের সময়ের সাথে মিলিয়ে)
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
  filter.Q.setValueAtTime(1.8, now);

  if (pitchDirection === 'up') {
    // মই ধরে ওঠার শাঁই
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + durSec);
  } else if (pitchDirection === 'down') {
    // সাপ বেয়ে নামার শাঁই
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + durSec);
  } else {
    // সাধারণ চালের নরম স্লাইড
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(860, now + durSec * 0.45);
    filter.frequency.exponentialRampToValueAtTime(420, now + durSec);
  }

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.095, now + Math.min(0.06, durSec * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.001, now + durSec);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
  noise.stop(now + durSec + 0.02);
}