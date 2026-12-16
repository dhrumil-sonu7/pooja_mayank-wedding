import React, { useEffect, useMemo, useRef, useState } from 'react';

function SharedPetalDefs() {
  return (
    <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
      <defs>
        <radialGradient id="petalMarigoldGrad" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#FFE57F" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#C2410C" />
        </radialGradient>
        <linearGradient id="petalGoldenGrad" x1="4" y1="2" x2="28" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF5C0" />
          <stop offset="48%" stopColor="#D4A848" />
          <stop offset="100%" stopColor="#8C6219" />
        </linearGradient>
        <linearGradient id="petalGoldHeartGrad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF3B0" />
          <stop offset="45%" stopColor="#E5B95C" />
          <stop offset="100%" stopColor="#9E7322" />
        </linearGradient>
        <linearGradient id="petalMaroonHeartGrad" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9A1B32" />
          <stop offset="55%" stopColor="#6B1222" />
          <stop offset="100%" stopColor="#3B0812" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function MarigoldPetalSvg({ size }) {
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 32 36" fill="none" shapeRendering="optimizeSpeed" aria-hidden="true">
      <path
        d="M16 2 C24 6, 30 14, 27 24 C24 31, 19 34, 16 34 C13 34, 8 31, 5 24 C2 14, 8 6, 16 2 Z"
        fill="url(#petalMarigoldGrad)"
      />
      <path d="M16 6 C17 15, 17 24, 16 31" stroke="#FDE68A" strokeOpacity="0.65" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

function GoldenPetalSvg({ size }) {
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 32 36" fill="none" shapeRendering="optimizeSpeed" aria-hidden="true">
      <path
        d="M16 2 C23 7, 29 16, 25 26 C22 32, 18 34, 16 34 C14 34, 10 32, 7 26 C3 16, 9 7, 16 2 Z"
        fill="url(#petalGoldenGrad)"
      />
      <path d="M16 5 C15 14, 15 24, 16 31" stroke="#FFFBEB" strokeOpacity="0.7" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

function GoldenHeartSvg({ size }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" shapeRendering="optimizeSpeed" aria-hidden="true">
      <path
        d="M16 28 C16 28, 4 20.4, 4 11.6 C4 7.4, 7.3 4.2, 11.2 4.2 C13.5 4.2, 15.2 5.4, 16 7 C16.8 5.4, 18.5 4.2, 20.8 4.2 C24.7 4.2, 28 7.4, 28 11.6 C28 20.4, 16 28, 16 28 Z"
        fill="url(#petalGoldHeartGrad)"
        stroke="#FFF8DC"
        strokeOpacity="0.65"
        strokeWidth="0.9"
      />
    </svg>
  );
}

function MaroonHeartSvg({ size }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" shapeRendering="optimizeSpeed" aria-hidden="true">
      <path
        d="M16 28 C16 28, 4 20.4, 4 11.6 C4 7.4, 7.3 4.2, 11.2 4.2 C13.5 4.2, 15.2 5.4, 16 7 C16.8 5.4, 18.5 4.2, 20.8 4.2 C24.7 4.2, 28 7.4, 28 11.6 C28 20.4, 16 28, 16 28 Z"
        fill="url(#petalMaroonHeartGrad)"
        stroke="#E8C97A"
        strokeOpacity="0.8"
        strokeWidth="1.1"
      />
    </svg>
  );
}

const KINDS = [
  'marigold',
  'maroon-heart',
  'marigold',
  'golden-petal',
  'golden-heart',
  'marigold',
  'maroon-heart',
  'golden-petal',
  'marigold',
  'maroon-heart',
];

export default function Petals({ active = true, trackItinerary = false }) {
  const containerRef = useRef(null);
  const [inItinerary, setInItinerary] = useState(false);

  const petals = useMemo(() => {
    let petalSeq = 0;
    return Array.from({ length: 20 }, (_, i) => {
      const kind = KINDS[i % KINDS.length];
      const isPetal = kind === 'marigold' || kind === 'golden-petal';
      const seq = isPetal ? petalSeq++ : -1;
      return {
        id: i,
        kind,
        isPetal,
        // Keep ~1/3 of petals (4 of 12) gently falling in itinerary; keep 100% of hearts untouched
        fadeInItinerary: isPetal && seq % 3 !== 0,
        left: Math.random() * 100,
        size: 14 + Math.random() * 16,
        dur: 10 + Math.random() * 9,
        delay: -Math.random() * 18,
        drift: (Math.random() - 0.5) * 180,
        spin: 160 + Math.random() * 360,
        sway: 16 + Math.random() * 26,
        opacity: 0.48 + Math.random() * 0.4,
      };
    });
  }, []);

  // Detect when viewport is inside Chapter I (Sacred Rituals & Haldi) through Chapter II (Grand Finale)
  useEffect(() => {
    if (!trackItinerary || typeof window === 'undefined') {
      setInItinerary(false);
      return undefined;
    }

    let rafId = 0;
    const checkZone = () => {
      rafId = 0;
      const day1 = document.getElementById('day-1');
      const day2 = document.getElementById('day-2');
      const blessings = document.getElementById('blessings');
      if (!day1 || !day2) {
        setInItinerary(false);
        return;
      }

      const vh = window.innerHeight || 800;
      const enteredDay1 = day1.getBoundingClientRect().top <= vh * 0.62;
      const beforeDay2End = day2.getBoundingClientRect().bottom >= vh * 0.32;
      const beforeBlessings = !blessings || blessings.getBoundingClientRect().top > vh * 0.65;

      setInItinerary(enteredDay1 && beforeDay2End && beforeBlessings);
    };

    const scheduleCheck = () => {
      if (!rafId) rafId = requestAnimationFrame(checkZone);
    };

    checkZone();
    window.addEventListener('scroll', scheduleCheck, { passive: true });
    window.addEventListener('resize', scheduleCheck, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleCheck);
      window.removeEventListener('resize', scheduleCheck);
    };
  }, [trackItinerary]);

  // Smoothly slow petal speed (without resetting positions!) during Chapter I–II; hearts stay normal speed
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const rate = inItinerary ? 0.5 : 1;
    const nodes = root.querySelectorAll('[data-petal-anim="true"]');
    nodes.forEach((el) => {
      if (typeof el.getAnimations !== 'function') return;
      el.getAnimations().forEach((anim) => {
        try {
          if (typeof anim.updatePlaybackRate === 'function') {
            anim.updatePlaybackRate(rate);
          } else {
            anim.playbackRate = rate;
          }
        } catch {
          // ignore unsupported animations
        }
      });
    });
  }, [inItinerary, active]);

  if (!active) return null;

  return (
    <div
      ref={containerRef}
      className="pointer-events-none fixed inset-0 z-[60] overflow-hidden"
      style={{ contain: 'layout style' }}
      aria-hidden="true"
      data-testid="petals-layer"
    >
      <SharedPetalDefs />
      {petals.map((p) => (
        <span
          key={p.id}
          data-petal-anim={p.isPetal ? 'true' : undefined}
          className="petal-fall-item absolute -top-10"
          style={{
            left: `${p.left}%`,
            animation: `petal-fall ${p.dur}s linear ${p.delay}s infinite`,
            '--drift': `${p.drift}px`,
            '--spin': `${p.spin}deg`,
          }}
        >
          <span
            className="block transition-opacity duration-700 ease-in-out"
            style={{
              opacity: inItinerary && p.fadeInItinerary ? 0 : p.opacity,
            }}
          >
            <span
              data-petal-anim={p.isPetal ? 'true' : undefined}
              className="petal-sway-item block drop-shadow-[0_2px_6px_rgba(140,98,25,0.28)]"
              style={{
                animation: `petal-sway ${(p.dur / 3).toFixed(2)}s ease-in-out infinite alternate`,
                '--sway': `${p.sway}px`,
              }}
            >
              {p.kind === 'marigold' && <MarigoldPetalSvg size={p.size} />}
              {p.kind === 'golden-petal' && <GoldenPetalSvg size={p.size} />}
              {p.kind === 'golden-heart' && <GoldenHeartSvg size={p.size * 0.95} />}
              {p.kind === 'maroon-heart' && <MaroonHeartSvg size={p.size * 0.95} />}
            </span>
          </span>
        </span>
      ))}
    </div>
  );
}
