import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Sparkles } from 'lucide-react';
import coupleNamasteVideo from '../../assets/videos/bride&groom_namaste.mp4';
import brideNamastePng from '../../assets/images/bride_namaste.png';
import groomNamastePng from '../../assets/images/groom_namaste.png';
import { useLanguage } from '../context/LanguageContext';
import { CornerOrnament, GoldDivider, MandalaSvg } from './MandalaDecor';

const MAX_CANVAS_SIDE = 460;

/**
 * Plays an MP4 video onto a high-res transparent <canvas> at its native aspect ratio by
 * flood-filling only the exterior white background from the 4 edges (preserving white outfits).
 * If no white exterior background is detected, switches directly to the native HD <video> element.
 */
function TransparentNamasteVideo({ src, onFallback }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [hasFrame, setHasFrame] = useState(false);
  const [useNativeVideo, setUseNativeVideo] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      onFallback();
      return;
    }

    let rafId = 0;
    let vfcId = 0;
    let active = true;
    let hasFrameSent = false;
    let switchedNative = false;
    let lastFrameKey = -1;

    let cw = 0;
    let ch = 0;
    let total = 0;
    let visited = null;
    let bgMask = null;
    let queue = null;
    const frameCache = new Map();

    const ensureDimensions = () => {
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      if (!vw || !vh) return false;
      const nextW = vw >= vh ? MAX_CANVAS_SIDE : Math.max(1, Math.round((MAX_CANVAS_SIDE * vw) / vh));
      const nextH = vw >= vh ? Math.max(1, Math.round((MAX_CANVAS_SIDE * vh) / vw)) : MAX_CANVAS_SIDE;
      if (nextW === cw && nextH === ch && visited) return true;

      cw = nextW;
      ch = nextH;
      canvas.width = cw;
      canvas.height = ch;
      total = cw * ch;
      visited = new Uint8Array(total);
      bgMask = new Uint8Array(total);
      queue = new Int32Array(total);
      frameCache.clear();
      return true;
    };

    const renderVideoFrame = () => {
      if (!active || switchedNative || video.readyState < 2 || !ensureDimensions()) return;

      const frameKey = Math.round(video.currentTime * 20);
      if (frameKey === lastFrameKey) return;
      lastFrameKey = frameKey;

      const cached = frameCache.get(frameKey);
      if (cached) {
        ctx.putImageData(cached, 0, 0);
        if (!hasFrameSent) {
          hasFrameSent = true;
          setHasFrame(true);
        }
        return;
      }

      ctx.clearRect(0, 0, cw, ch);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(video, 0, 0, cw, ch);

      const imgData = ctx.getImageData(0, 0, cw, ch);
      const d = imgData.data;

      visited.fill(0);
      bgMask.fill(0);
      let head = 0;
      let tail = 0;
      let bgCount = 0;

      const enqueue = (idx) => {
        if (visited[idx] === 0) {
          visited[idx] = 1;
          queue[tail++] = idx;
        }
      };

      for (let x = 0; x < cw; x++) {
        enqueue(x);
        enqueue((ch - 1) * cw + x);
      }
      for (let y = 0; y < ch; y++) {
        enqueue(y * cw);
        enqueue(y * cw + (cw - 1));
      }

      while (head < tail) {
        const idx = queue[head++];
        const p = idx * 4;
        const r = d[p];
        const g = d[p + 1];
        const b = d[p + 2];
        const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
        const minC = r < g ? (r < b ? r : b) : g < b ? g : b;

        if (r >= 224 && g >= 224 && b >= 224 && maxC - minC < 30) {
          bgCount++;
          bgMask[idx] = 1;
          d[p + 3] = 0;

          const x = idx % cw;
          const y = (idx - x) / cw;
          if (x > 0) enqueue(idx - 1);
          if (x < cw - 1) enqueue(idx + 1);
          if (y > 0) enqueue(idx - cw);
          if (y < ch - 1) enqueue(idx + cw);
        }
      }

      // If video has no white border background, show native HD <video> directly for maximum clarity
      if (!hasFrameSent && bgCount < 16) {
        switchedNative = true;
        setUseNativeVideo(true);
        return;
      }

      // Feather 1px fringe along the cutout edge
      for (let y = 1; y < ch - 1; y++) {
        const row = y * cw;
        for (let x = 1; x < cw - 1; x++) {
          const idx = row + x;
          if (bgMask[idx] === 0) {
            const p = idx * 4;
            const r = d[p];
            const g = d[p + 1];
            const b = d[p + 2];
            const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
            const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
            if (r > 200 && g > 200 && b > 200 && maxC - minC < 32) {
              if (bgMask[idx - 1] || bgMask[idx + 1] || bgMask[idx - cw] || bgMask[idx + cw]) {
                const lum = (r + g + b) / 3;
                d[p + 3] = Math.max(0, Math.min(255, Math.round((245 - lum) * 4.5)));
              }
            }
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
      if (frameCache.size < 48) {
        frameCache.set(frameKey, imgData);
      }
      if (!hasFrameSent) {
        hasFrameSent = true;
        setHasFrame(true);
      }
    };

    const usesVfc = typeof video.requestVideoFrameCallback === 'function';

    const onVfc = () => {
      if (!active || switchedNative) return;
      renderVideoFrame();
      if (!switchedNative) {
        vfcId = video.requestVideoFrameCallback(onVfc);
      }
    };

    const onRaf = () => {
      if (!active || switchedNative) return;
      renderVideoFrame();
      if (!switchedNative) {
        rafId = requestAnimationFrame(onRaf);
      }
    };

    const tryPlay = () => {
      if (!active || !video.paused) return;
      const p = video.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Do not prematurely fall back to static PNGs on transient play() interruption
        });
      }
    };

    const onLoadedData = () => {
      if (!active) return;
      renderVideoFrame();
      tryPlay();
    };

    const onCanPlay = () => {
      if (!active) return;
      tryPlay();
    };

    video.addEventListener('loadeddata', onLoadedData);
    video.addEventListener('canplay', onCanPlay);
    tryPlay();

    if (video.readyState >= 2) {
      renderVideoFrame();
    }

    if (usesVfc) {
      vfcId = video.requestVideoFrameCallback(onVfc);
    } else {
      rafId = requestAnimationFrame(onRaf);
    }

    return () => {
      active = false;
      video.removeEventListener('loadeddata', onLoadedData);
      video.removeEventListener('canplay', onCanPlay);
      cancelAnimationFrame(rafId);
      if (usesVfc && vfcId && typeof video.cancelVideoFrameCallback === 'function') {
        video.cancelVideoFrameCallback(vfcId);
      }
      frameCache.clear();
    };
  }, [onFallback]);

  return (
    <>
      <video
        ref={videoRef}
        src={src}
        muted
        playsInline
        autoPlay
        loop
        preload="auto"
        onError={onFallback}
        className={`w-full h-full object-contain rounded-2xl drop-shadow-[0_12px_20px_rgba(58,8,18,0.22)] transition-opacity duration-200 ${
          useNativeVideo
            ? 'relative z-10 opacity-100'
            : 'pointer-events-none absolute inset-0 opacity-0'
        }`}
      />
      {!useNativeVideo && (
        <canvas
          ref={canvasRef}
          width={415}
          height={MAX_CANVAS_SIDE}
          className={`relative z-10 w-full h-full object-contain rounded-2xl drop-shadow-[0_12px_20px_rgba(58,8,18,0.22)] transition-opacity duration-200 ${
            hasFrame ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </>
  );
}

export default function CurtainWelcomeOverlay({ guest, onComplete }) {
  const { t } = useLanguage();
  const [curtainsParted, setCurtainsParted] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    let partTimer = 0;

    // Guarantee both closed curtains paint full-screen first on mobile before parting
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        partTimer = setTimeout(() => setCurtainsParted(true), 180);
      });
    });

    const exitTimer = setTimeout(() => {
      setExiting(true);
    }, 5200);

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      clearTimeout(partTimer);
      clearTimeout(exitTimer);
    };
  }, []);

  useEffect(() => {
    if (!exiting) return;
    const doneTimer = setTimeout(() => {
      onComplete();
    }, 700);
    return () => clearTimeout(doneTimer);
  }, [exiting, onComplete]);

  const handleSkip = () => {
    if (!exiting) setExiting(true);
  };

  const handleVideoFallback = useCallback(() => {
    setVideoFailed(true);
  }, []);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Personalized Wedding Welcome"
      initial={{ opacity: 1 }}
      animate={{ opacity: exiting ? 0 : 1 }}
      transition={{ duration: 0.7, ease: 'easeInOut' }}
      className="fixed inset-0 w-full h-full z-50 flex items-center justify-center p-4 overflow-hidden"
    >
      {/* Full Deep Viewport Blur Behind Welcome Medallion (steady while curtains glide; fades smoothly on exit) */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 1 }}
        animate={{ opacity: exiting ? 0 : 1 }}
        transition={{ duration: 0.7 }}
        style={{ willChange: 'opacity', transform: 'translateZ(0)' }}
        className="absolute inset-0 bg-[#2A050D]/56 backdrop-blur-[18px]"
      />

      {/* Luminous Spotlight Mandala Halo behind Welcome Medallion */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.7, rotate: 0 }}
        animate={
          exiting
            ? { opacity: 0, scale: 0.85 }
            : { opacity: curtainsParted ? 1 : 0, scale: curtainsParted ? 1.05 : 0.75, rotate: 45 }
        }
        transition={{ duration: 1.8, ease: 'easeOut' }}
        style={{ willChange: 'transform, opacity' }}
        className="pointer-events-none absolute w-[480px] h-[480px] sm:w-[660px] sm:h-[660px] text-[#E8C97A]/28"
      >
        <MandalaSvg className="w-full h-full" />
      </motion.div>

      {/* Step 2 & 3: Foreground Bride & Groom Namaste (Transparent Background) + Personalized Greeting */}
      <motion.div
        initial={{ opacity: 0, scale: 0.84, y: 20 }}
        animate={
          exiting
            ? { opacity: 0, scale: 0.92, y: -14 }
            : { opacity: curtainsParted ? 1 : 0, scale: curtainsParted ? 1 : 0.88, y: 0 }
        }
        transition={{ duration: 0.9, delay: exiting ? 0 : 0.62, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-20 mx-auto w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[28px] bg-[#FAF2E2]/95 bg-card-silk px-5 py-5 sm:px-8 sm:py-7 text-center shadow-[0_32px_95px_rgba(0,0,0,0.58)] border border-[#C89B3C]/70"
      >
        <div className="pointer-events-none absolute inset-2.5 rounded-[20px] border border-[#C89B3C]/40" />
        <CornerOrnament className="pointer-events-none absolute top-3.5 left-3.5 w-7 h-7 text-[#C89B3C]" />
        <CornerOrnament className="pointer-events-none absolute top-3.5 right-3.5 w-7 h-7 text-[#C89B3C]" flipX />
        <CornerOrnament className="pointer-events-none absolute bottom-3.5 left-3.5 w-7 h-7 text-[#C89B3C]" flipY />
        <CornerOrnament className="pointer-events-none absolute bottom-3.5 right-3.5 w-7 h-7 text-[#C89B3C]" flipX flipY />

        <div className="relative z-10 flex flex-col items-center">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#5C1020]/10 border border-[#C89B3C]/40 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#7A162A]">
            <Sparkles className="w-3.5 h-3.5 text-[#C89B3C]" aria-hidden="true" />
            <span>{t.welcome.badge}</span>
          </div>

          {/* Transparent Background Namaste Stage (NO white box!) */}
          <div className="mt-3 relative w-60 h-64 sm:w-64 sm:h-72 flex items-center justify-center">
            {/* Soft golden mandala halo behind the couple */}
            <motion.div
              aria-hidden="true"
              animate={{ rotate: 360 }}
              transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}
              className="pointer-events-none absolute inset-2 text-[#C89B3C]/35"
            >
              <MandalaSvg className="w-full h-full" />
            </motion.div>

            <div className="relative z-10 w-full h-full flex items-center justify-center">
              {!videoFailed ? (
                <TransparentNamasteVideo
                  src={coupleNamasteVideo}
                  onFallback={handleVideoFallback}
                />
              ) : (
                <div className="flex items-end justify-center gap-3 w-full h-full px-2 pt-2">
                  <img
                    src={brideNamastePng}
                    alt="Bride Pooja welcoming with Namaste"
                    className="h-[92%] w-auto object-contain drop-shadow-[0_10px_18px_rgba(58,8,18,0.2)]"
                  />
                  <img
                    src={groomNamastePng}
                    alt="Groom Mayank welcoming with Namaste"
                    className="h-[95%] w-auto object-contain drop-shadow-[0_10px_18px_rgba(58,8,18,0.2)]"
                  />
                </div>
              )}
            </div>
          </div>

          <GoldDivider className="my-2.5" />

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 1.05 }}
            className="font-serif-royal text-2xl sm:text-[26px] font-semibold text-[#4A0D18] leading-snug"
          >
            {t.welcome.greetingFor(guest)}
          </motion.p>

          <p className="mt-1.5 text-xs sm:text-sm text-[#6B474B]">
            {t.welcome.subtitlePrefix}{' '}
            <span className="font-semibold text-[#5C1020]">{t.welcome.coupleShort}</span>
          </p>

          {/* Progress shimmer bar */}
          <div className="mt-4 w-full max-w-[220px] h-1 rounded-full bg-[#C89B3C]/20 overflow-hidden">
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 5.0, ease: 'linear' }}
              style={{ transformOrigin: 'left' }}
              className="h-full w-full bg-gradient-to-r from-[#9E7322] via-[#E8C97A] to-[#7A162A]"
            />
          </div>

          <button
            type="button"
            onClick={handleSkip}
            className="mt-3 cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#7A162A] hover:text-[#4A0D18] focus:outline-none focus-visible:underline"
          >
            <span>{t.welcome.enterBtn}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </motion.div>

      {/* Royal Top Valance / Pelmet */}
      <motion.div
        aria-hidden="true"
        initial={{ y: 0, opacity: 1 }}
        animate={{ y: exiting ? -40 : 0, opacity: exiting ? 0 : 1 }}
        transition={{ duration: 0.6 }}
        className="pointer-events-none absolute top-0 inset-x-0 z-40 h-5 sm:h-7 bg-gradient-to-b from-[#2A040B] to-[#5C1020] border-b-2 border-[#E8C97A] shadow-lg"
      />

      {/* Step 1: Theatrical Left & Right Royal Maroon Velvet Curtains */}
      <motion.div
        aria-hidden="true"
        initial={{ x: '0%' }}
        animate={{ x: curtainsParted ? '-103%' : '0%' }}
        transition={{ duration: 2.0, ease: [0.72, 0, 0.24, 1] }}
        style={{ willChange: 'transform', backfaceVisibility: 'hidden', transform: 'translateZ(0)' }}
        className="curtain-velvet-left pointer-events-none absolute inset-y-0 left-0 z-30 w-1/2 border-r-4 border-[#C89B3C]"
      >
        <div className="absolute inset-y-0 right-1.5 w-px bg-[#E8C97A]/55" />
        <div className="absolute inset-y-0 right-4 w-0.5 bg-[#C89B3C]/25" />
      </motion.div>

      <motion.div
        aria-hidden="true"
        initial={{ x: '0%' }}
        animate={{ x: curtainsParted ? '103%' : '0%' }}
        transition={{ duration: 2.0, ease: [0.72, 0, 0.24, 1] }}
        style={{ willChange: 'transform', backfaceVisibility: 'hidden', transform: 'translateZ(0)' }}
        className="curtain-velvet-right pointer-events-none absolute inset-y-0 right-0 z-30 w-1/2 border-l-4 border-[#C89B3C]"
      >
        <div className="absolute inset-y-0 left-1.5 w-px bg-[#E8C97A]/55" />
        <div className="absolute inset-y-0 left-4 w-0.5 bg-[#C89B3C]/25" />
      </motion.div>
    </motion.div>
  );
}
