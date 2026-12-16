import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring, useTransform } from 'motion/react';
import {
  CheckCircle2,
  Download,
  HeartHandshake,
  Loader2,
  Mic,
  PenLine,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Upload,
  Video,
} from 'lucide-react';
import { submitBlessing } from '../data/blessingsConfig';
import { useLanguage } from '../context/LanguageContext';
import { CornerOrnament, GoldDivider } from './MandalaDecor';

const BLESSING_TABS = [
  { id: 'video', icon: Video },
  { id: 'audio', icon: Mic },
  { id: 'text', icon: PenLine },
];

function formatTimer(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function pickSupportedMime(kind) {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates =
    kind === 'video'
      ? ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['audio/mp4', 'audio/mpeg', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'];
  return candidates.find((t) => MediaRecorder.isTypeSupported(t)) || '';
}

export default function BlessingsSection({ guest, onBeforeMediaRecord, onAfterMediaRecord }) {
  const { lang, t } = useLanguage();
  const tb = t.blessings;
  const sectionRef = useRef(null);
  const cardRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start 96%', 'end 10%'],
  });
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 120, damping: 22 });
  const cardScale = useTransform(smoothProgress, [0, 0.16, 0.8, 1], [0.8, 1, 1, 0.9]);
  const cardY = useTransform(smoothProgress, [0, 0.16, 0.82, 1], [85, 0, 0, -28]);
  const cardRotateX = useTransform(smoothProgress, [0, 0.16, 0.82, 1], [14, 0, 0, -8]);
  const cardOpacity = useTransform(smoothProgress, [0, 0.12, 0.88, 1], [0.25, 1, 1, 0.7]);

  const [mode, setMode] = useState('video'); // 'audio' | 'video' | 'text'
  const [senderName, setSenderName] = useState(guest?.names || '');
  const [message, setMessage] = useState('');

  // Recording state
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [mediaBlob, setMediaBlob] = useState(null);
  const [mediaUrl, setMediaUrl] = useState('');
  const [recordedKind, setRecordedKind] = useState(null); // 'audio' | 'video'
  const [audioLevels, setAudioLevels] = useState(() => Array(14).fill(18));

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedEntry, setSubmittedEntry] = useState(null);

  const liveVideoRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const analyserRef = useRef(null);
  const rafRef = useRef(0);
  const audioCtxRef = useRef(null);

  const stopTracksAndTimers = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    if (!submittedEntry) return;
    // Wait for the shorter confirmation layout to render, then center the card cleanly
    // with a slight upward shift so top and bottom breathing room look balanced.
    const t = setTimeout(() => {
      const targetEl = cardRef.current || sectionRef.current;
      if (!targetEl) return;
      const rect = targetEl.getBoundingClientRect();
      const centeredTop =
        window.scrollY + rect.top - Math.max(24, (window.innerHeight - rect.height) / 2) + 32;
      window.scrollTo({ top: Math.max(0, centeredTop), behavior: 'smooth' });
    }, 100);
    return () => clearTimeout(t);
  }, [submittedEntry]);

  useEffect(() => {
    return () => {
      stopTracksAndTimers();
      if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    };
  }, [mediaUrl]);

  const clearRecording = () => {
    stopTracksAndTimers();
    if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    setMediaBlob(null);
    setMediaUrl('');
    setRecordedKind(null);
    setRecording(false);
    setSeconds(0);
    setAudioLevels(Array(14).fill(18));
    setError('');
  };

  const handleModeChange = (nextMode) => {
    if (recording) return;
    setMode(nextMode);
    setError('');
    setSubmittedEntry(null);
    if (nextMode === 'text') {
      // keep message if typed
    } else if (recordedKind && recordedKind !== nextMode) {
      clearRecording();
    }
  };

  const startRecording = async (kind) => {
    setError('');
    setSubmittedEntry(null);
    clearRecording();

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError(
        kind === 'video'
          ? 'Live camera recording is unavailable in this browser. Use the "Record / Upload Video" button below instead.'
          : 'Live microphone recording is unavailable in this browser. Use the "Upload Audio" button below instead.',
      );
      return;
    }

    try {
      onBeforeMediaRecord?.();
      const constraints =
        kind === 'video'
          ? {
              video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 540 } },
              audio: true,
            }
          : { audio: true };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      mediaStreamRef.current = stream;

      if (kind === 'video' && liveVideoRef.current) {
        liveVideoRef.current.srcObject = stream;
        liveVideoRef.current.play().catch(() => {});
      }

      if (kind === 'audio') {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) {
          const ctx = new Ctx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 32;
          src.connect(analyser);
          analyserRef.current = analyser;

          const dataArr = new Uint8Array(analyser.frequencyBinCount);
          const tickBars = () => {
            analyser.getByteFrequencyData(dataArr);
            const bars = Array.from({ length: 14 }, (_, idx) => {
              const val = dataArr[idx % dataArr.length] || 0;
              return Math.max(14, Math.min(100, Math.round((val / 255) * 100) + 14));
            });
            setAudioLevels(bars);
            rafRef.current = requestAnimationFrame(tickBars);
          };
          rafRef.current = requestAnimationFrame(tickBars);
        }
      }

      const mimeType = pickSupportedMime(kind);
      const options = {
        ...(mimeType ? { mimeType } : {}),
        ...(kind === 'video' ? { videoBitsPerSecond: 900_000 } : {}),
      };

      const recorder = new MediaRecorder(stream, options);
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blobType = recorder.mimeType || mimeType || (kind === 'video' ? 'video/webm' : 'audio/webm');
        const blob = new Blob(chunksRef.current, { type: blobType });
        if (blob.size === 0) {
          setRecording(false);
          stopTracksAndTimers();
          onAfterMediaRecord?.();
          setError(tb.errors.tooShort);
          return;
        }
        const url = URL.createObjectURL(blob);
        setMediaBlob(blob);
        setMediaUrl(url);
        setRecordedKind(kind);
        setRecording(false);
        stopTracksAndTimers();
        onAfterMediaRecord?.();
      };

      recorder.start(250);
      setRecording(true);
      setSeconds(0);

      timerRef.current = setInterval(() => {
        setSeconds((prev) => {
          if (prev >= 89) {
            recorderRef.current?.stop();
            return 90;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err) {
      stopTracksAndTimers();
      onAfterMediaRecord?.();
      setError(
        err?.name === 'NotAllowedError'
          ? `Permission was denied. Please allow ${kind === 'video' ? 'camera & microphone' : 'microphone'} access or use the upload button below.`
          : `Could not start ${kind} recording (${err?.message || 'device unavailable'}). You can use the upload option below.`,
      );
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleFileFallback = (e, kind) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 40 * 1024 * 1024) {
      setError('Please select a recording smaller than 40 MB.');
      return;
    }
    clearRecording();
    setMediaBlob(file);
    setMediaUrl(URL.createObjectURL(file));
    setRecordedKind(kind);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanName = senderName.trim() || guest?.names || 'Guest';
    if (mode === 'text' && !message.trim()) {
      setError(tb.errors.emptyText);
      return;
    }
    if ((mode === 'audio' || mode === 'video') && !mediaBlob) {
      setError(tb.errors.missingMedia(mode));
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitBlessing({
        guestCode: guest?.code || 'guest',
        guestName: cleanName,
        type: mode,
        message: message.trim(),
        mediaBlob: mode === 'text' ? null : mediaBlob,
        durationSec: mode === 'text' ? null : seconds || null,
      });

      setSubmittedEntry({
        ...result.entry,
        target: result.target,
      });

      if (mode === 'text') {
        setMessage('');
      }
    } catch (err) {
      setError(err?.message || 'Unable to upload blessing right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetAfterSubmit = () => {
    setSubmittedEntry(null);
    clearRecording();
    setMessage('');
  };

  return (
    <section
      id="blessings"
      ref={sectionRef}
      className="relative z-10 pt-2 pb-4 sm:pt-4 sm:pb-8 px-4 perspective-stage scroll-mt-24"
    >
      <div className="mx-auto max-w-4xl">
        <motion.div
          ref={cardRef}
          style={
            submittedEntry
              ? { scale: 1, y: 0, rotateX: 0, opacity: 1 }
              : {
                  scale: cardScale,
                  y: cardY,
                  rotateX: cardRotateX,
                  opacity: cardOpacity,
                  transformStyle: 'preserve-3d',
                  willChange: 'transform, opacity',
                  backfaceVisibility: 'hidden',
                }
          }
          className="relative rounded-[30px] bg-[#FFFDF8] bg-card-silk royal-card-shadow overflow-hidden border border-[#C89B3C]/65"
        >
          {/* Chapter III Banner */}
          <div className="relative bg-gradient-to-r from-[#5C1020] via-[#7A162A] to-[#5C1020] px-5 py-5 sm:px-8 sm:py-6 text-center border-b-2 border-[#E8C97A]/85">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#F4D88A] border border-[#E8C97A]/45">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              <span>{tb.chapter}</span>
            </span>
            <h2
              className={`mt-2 text-[#FFF3C4] ${
                lang === 'en'
                  ? 'font-script text-4xl sm:text-5xl leading-[1.28] px-3 pt-1.5 pb-1'
                  : 'font-serif-royal text-3xl sm:text-4xl font-bold leading-snug'
              }`}
            >
              {tb.heading}
            </h2>
            <p className="mt-1 text-xs sm:text-sm font-medium text-[#F4D88A]">
              {tb.subheading}
            </p>
          </div>

          <div className="relative p-5 sm:p-9">
            <div className="pointer-events-none absolute inset-2.5 rounded-[20px] border border-[#C89B3C]/35" />
            <CornerOrnament className="pointer-events-none absolute top-3.5 left-3.5 w-8 h-8 text-[#C89B3C]" />
            <CornerOrnament className="pointer-events-none absolute top-3.5 right-3.5 w-8 h-8 text-[#C89B3C]" flipX />
            <CornerOrnament className="pointer-events-none absolute bottom-3.5 left-3.5 w-8 h-8 text-[#C89B3C]" flipY />
            <CornerOrnament className="pointer-events-none absolute bottom-3.5 right-3.5 w-8 h-8 text-[#C89B3C]" flipX flipY />

            <div className="relative z-10 mx-auto max-w-2xl">
              {/* 3 Blessing Mode Tabs: Audio | Video | Typed */}
              <div
                role="tablist"
                aria-label="Choose blessing format"
                className="grid grid-cols-3 gap-1.5 sm:gap-2 rounded-2xl border border-[#C89B3C]/55 bg-[#FAF2E2]/90 p-1.5 shadow-inner"
              >
                {BLESSING_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = mode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      disabled={recording}
                      onClick={() => handleModeChange(tab.id)}
                      className={`relative cursor-pointer flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-2 py-2.5 sm:px-4 sm:py-3 text-xs sm:text-sm font-semibold transition-colors disabled:opacity-60 ${
                        active ? 'text-[#FAF4E8]' : 'text-[#4A0D18] hover:bg-white/60'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="blessingModePill"
                          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                          className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#5C1020] via-[#7A162A] to-[#5C1020] shadow-md"
                        />
                      )}
                      <Icon className="relative z-10 w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="relative z-10">{tb.tabs[tab.id]}</span>
                    </button>
                  );
                })}
              </div>

              {/* Submitted Confirmation State */}
              {submittedEntry ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="mt-7 rounded-2xl border border-[#C89B3C]/55 bg-[#FAF2E2]/85 px-5 py-8 text-center"
                >
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-700/12 text-emerald-700 border border-emerald-700/30">
                    <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-serif-royal text-2xl sm:text-3xl font-bold text-[#3D0813]">
                    {tb.successHeading}
                  </h3>
                  {(() => {
                    const b = tb.successBody(submittedEntry.guestName, submittedEntry.type);
                    return (
                      <p className="mt-2 text-sm sm:text-base text-[#4A252A]">
                        {b.prefix} <strong>{b.name}</strong>! {b.suffix}
                      </p>
                    );
                  })()}

                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    {mediaUrl && (
                      <a
                        href={mediaUrl}
                        download={`${guest?.code || 'guest'}-${submittedEntry.type}-blessing.${(mediaBlob?.type || '').includes('mp4') ? 'mp4' : 'webm'}`}
                        className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-[#C89B3C] bg-[#FFFDF8] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#4A0D18] hover:bg-[#FAF4E8] transition-colors"
                      >
                        <Download className="w-4 h-4 text-[#9E7322]" aria-hidden="true" />
                        <span>{tb.downloadCopy}</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={handleResetAfterSubmit}
                      className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-[#5C1020] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#FAF4E8] hover:bg-[#7A162A] transition-colors"
                    >
                      <HeartHandshake className="w-4 h-4 text-[#F4D88A]" aria-hidden="true" />
                      <span>{tb.sendAnother}</span>
                    </button>
                  </div>
                </motion.div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                  {/* Sender Name */}
                  <div>
                    <label
                      htmlFor="blessing-sender-name"
                      className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#5C1020] mb-1.5"
                    >
                      {tb.fromLabel}
                    </label>
                    <input
                      id="blessing-sender-name"
                      type="text"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder={tb.fromPlaceholder}
                      className="w-full rounded-xl border border-[#C89B3C]/65 bg-[#FFFDF8] px-4 py-3 text-sm sm:text-base font-medium text-[#2B1116] focus:outline-none focus:ring-2 focus:ring-[#C89B3C]"
                    />
                  </div>

                  <AnimatePresence mode="wait">
                    {/* MODE 1: AUDIO VOICE RECORDING */}
                    {mode === 'audio' && (
                      <motion.div
                        key="audio-panel"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.25 }}
                        className="rounded-2xl border border-[#C89B3C]/50 bg-[#FAF2E2]/85 p-5 sm:p-6 text-center space-y-4"
                      >
                        <p className="font-serif-royal text-lg sm:text-xl font-semibold text-[#3D0813]">
                          {tb.audioTitle}
                        </p>
                        <p className="text-sm text-[#4A252A]">
                          {tb.audioSub}
                        </p>

                        {/* Live Equalizer Bars */}
                        <div
                          aria-hidden="true"
                          className="mx-auto flex h-14 max-w-xs items-end justify-center gap-1.5 rounded-xl bg-[#32060F]/95 px-4 py-3 border border-[#C89B3C]/50"
                        >
                          {audioLevels.map((lvl, idx) => (
                            <span
                              key={idx}
                              className="w-2 rounded-full bg-gradient-to-t from-[#C89B3C] to-[#FFF3C4] transition-all duration-100"
                              style={{ height: `${recording ? lvl : 16}%` }}
                            />
                          ))}
                        </div>

                        <div className="font-serif-royal text-xl font-bold text-[#5C1020] tabular-nums">
                          {recording
                            ? `${tb.recordingLabel} · ${formatTimer(seconds)}`
                            : recordedKind === 'audio'
                              ? `${tb.recordedLabel} · ${formatTimer(seconds)}`
                              : tb.readyToRecord}
                        </div>

                        {!mediaUrl ? (
                          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                            {!recording ? (
                              <button
                                type="button"
                                onClick={() => startRecording('audio')}
                                className="cursor-pointer w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#5C1020] to-[#7A162A] px-6 py-3 text-sm font-semibold text-[#FAF4E8] shadow-md hover:brightness-110 transition-all"
                              >
                                <Mic className="w-4 h-4 text-[#F4D88A]" aria-hidden="true" />
                                <span>{tb.startVoiceBtn}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={stopRecording}
                                className="cursor-pointer w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-rose-700 px-6 py-3 text-sm font-semibold text-white shadow-md hover:bg-rose-800 transition-colors animate-pulse"
                              >
                                <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                                <span>{tb.stopBtn}</span>
                              </button>
                            )}

                            {!recording && (
                              <label className="cursor-pointer w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#C89B3C] bg-[#FFFDF8] px-4 py-3 text-xs sm:text-sm font-semibold text-[#4A0D18] hover:bg-[#FAF4E8] transition-colors">
                                <Upload className="w-4 h-4 text-[#9E7322]" aria-hidden="true" />
                                <span>{tb.uploadAudioBtn}</span>
                                <input
                                  type="file"
                                  accept="audio/*"
                                  onChange={(e) => handleFileFallback(e, 'audio')}
                                  className="sr-only"
                                />
                              </label>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <audio controls src={mediaUrl} className="w-full" />
                            <button
                              type="button"
                              onClick={clearRecording}
                              className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#7A162A] hover:underline"
                            >
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{tb.rerecordVoiceBtn}</span>
                            </button>
                          </div>
                        )}
                      </motion.div>
                    )}

                    {/* MODE 2: LIVE VIDEO RECORDING */}
                    {mode === 'video' && (
                      <motion.div
                        key="video-panel"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.25 }}
                        className="rounded-2xl border border-[#C89B3C]/50 bg-[#FAF2E2]/85 p-5 sm:p-6 text-center space-y-4"
                      >
                        <p className="font-serif-royal text-lg sm:text-xl font-semibold text-[#3D0813]">
                          {tb.videoTitle}
                        </p>
                        <p className="text-sm text-[#4A252A]">
                          {tb.videoSub}
                        </p>

                        {/* Camera Viewfinder / Playback Stage */}
                        <div className="relative mx-auto max-w-md overflow-hidden rounded-2xl border-2 border-[#C89B3C] bg-[#1F0409] aspect-[4/3] flex items-center justify-center shadow-lg">
                          {mediaUrl && recordedKind === 'video' ? (
                            <video
                              controls
                              playsInline
                              src={mediaUrl}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <>
                              <video
                                ref={liveVideoRef}
                                muted
                                playsInline
                                autoPlay
                                className={`w-full h-full object-cover scale-x-[-1] ${
                                  recording ? 'opacity-100' : 'opacity-20'
                                }`}
                              />
                              {!recording && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-[#FAF4E8]">
                                  <Video className="w-10 h-10 text-[#F4D88A] mb-2" aria-hidden="true" />
                                  <span className="text-sm font-medium text-[#FAF4E8]/90">
                                    {tb.cameraPrompt}
                                  </span>
                                </div>
                              )}
                              {recording && (
                                <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-rose-700/90 px-3 py-1 text-xs font-bold text-white shadow">
                                  <span className="h-2 w-2 rounded-full bg-white animate-ping" />
                                  <span>REC · {formatTimer(seconds)}</span>
                                </div>
                              )}
                            </>
                          )}
                        </div>

                        {!mediaUrl ? (
                          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                            {!recording ? (
                              <button
                                type="button"
                                onClick={() => startRecording('video')}
                                className="cursor-pointer w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#5C1020] to-[#7A162A] px-6 py-3 text-sm font-semibold text-[#FAF4E8] shadow-md hover:brightness-110 transition-all"
                              >
                                <Video className="w-4 h-4 text-[#F4D88A]" aria-hidden="true" />
                                <span>{tb.startVideoBtn}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={stopRecording}
                                className="cursor-pointer w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-rose-700 px-6 py-3 text-sm font-semibold text-white shadow-md hover:bg-rose-800 transition-colors"
                              >
                                <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                                <span>{tb.stopVideoBtn} ({formatTimer(seconds)})</span>
                              </button>
                            )}

                            {!recording && (
                              <label className="cursor-pointer w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#C89B3C] bg-[#FFFDF8] px-4 py-3 text-xs sm:text-sm font-semibold text-[#4A0D18] hover:bg-[#FAF4E8] transition-colors">
                                <Upload className="w-4 h-4 text-[#9E7322]" aria-hidden="true" />
                                <span>{tb.uploadVideoBtn}</span>
                                <input
                                  type="file"
                                  accept="video/*"
                                  capture="user"
                                  onChange={(e) => handleFileFallback(e, 'video')}
                                  className="sr-only"
                                />
                              </label>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={clearRecording}
                            className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#7A162A] hover:underline"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{tb.reshootVideoBtn}</span>
                          </button>
                        )}
                      </motion.div>
                    )}

                    {/* MODE 3: TYPED BLESSING NOTE */}
                    {mode === 'text' && (
                      <motion.div
                        key="text-panel"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.25 }}
                        className="rounded-2xl border border-[#C89B3C]/50 bg-[#FAF2E2]/85 p-5 sm:p-6 space-y-4"
                      >
                        <div>
                          <label
                            htmlFor="blessing-typed-message"
                            className="block font-serif-royal text-lg sm:text-xl font-semibold text-[#3D0813] mb-1"
                          >
                            {tb.textLabel}
                          </label>
                          <p className="text-sm text-[#4A252A] mb-3">
                            {tb.textSub}
                          </p>
                          <textarea
                            id="blessing-typed-message"
                            rows={4}
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            placeholder={tb.textPlaceholder}
                            className="w-full rounded-xl border border-[#C89B3C]/65 bg-[#FFFDF8] px-4 py-3 text-sm sm:text-base text-[#2B1116] placeholder:text-[#8E6A6E] focus:outline-none focus:ring-2 focus:ring-[#C89B3C]"
                          />
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {tb.quickPresets.map((preset, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => setMessage(preset)}
                              className="cursor-pointer rounded-full border border-[#C89B3C]/55 bg-[#FFFDF8] px-3 py-1 text-left text-xs font-medium text-[#5C1020] hover:bg-[#5C1020] hover:text-[#FAF4E8] transition-colors"
                            >
                              + {preset.slice(0, 44)}…
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Optional short caption for Audio/Video */}
                  {(mode === 'audio' || mode === 'video') && (
                    <div>
                      <label
                        htmlFor="blessing-media-caption"
                        className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#5C1020] mb-1.5"
                      >
                        {tb.optionalNoteLabel(mode)}
                      </label>
                      <input
                        id="blessing-media-caption"
                        type="text"
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder={tb.optionalNotePlaceholder}
                        className="w-full rounded-xl border border-[#C89B3C]/55 bg-[#FFFDF8] px-4 py-2.5 text-sm text-[#2B1116] focus:outline-none focus:ring-2 focus:ring-[#C89B3C]"
                      />
                    </div>
                  )}

                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl border border-[#7A162A]/35 bg-[#7A162A]/10 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#7A162A]"
                    >
                      {error}
                    </div>
                  )}

                  <GoldDivider />

                  <motion.button
                    type="submit"
                    disabled={submitting || recording}
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.985 }}
                    className="w-full cursor-pointer inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#5C1020] via-[#7A162A] to-[#5C1020] px-6 py-3.5 text-sm font-semibold uppercase tracking-wider text-[#FAF4E8] shadow-[0_10px_24px_rgba(92,16,32,0.3)] border border-[#E8C97A]/60 hover:brightness-110 disabled:opacity-55 transition-all"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-[#F4D88A]" aria-hidden="true" />
                        <span>{tb.submitLabels.saving}</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4 text-[#F4D88A]" aria-hidden="true" />
                        <span>{tb.submitLabels[mode]}</span>
                      </>
                    )}
                  </motion.button>
                </form>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
