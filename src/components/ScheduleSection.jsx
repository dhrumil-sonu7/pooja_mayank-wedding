import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useScroll, useSpring, useTransform } from 'motion/react';
import {
  CalendarPlus,
  Check,
  Clock,
  Download,
  ExternalLink,
  Film,
  MapPin,
  Navigation,
  Pause,
  Play,
  Sparkles,
} from 'lucide-react';
import { WEDDING_DAYS } from '../data/events';
import { buildGoogleCalendarUrl, downloadIcsFile } from '../utils/calendar';
import { useLanguage } from '../context/LanguageContext';
import { scrollToSection } from '../utils/scrollToSection';
import { CornerOrnament, GoldDivider, MandalaSvg, ScrollJourneyConnector } from './MandalaDecor';
import RitualIcon from './RitualIcon';

// Auto-discover per-day celebration videos dropped into assets/videos/
const uploadedVideos = import.meta.glob('../../assets/videos/*.{mp4,webm,mov}', {
  eager: true,
  import: 'default',
});

function resolveDayVideo(dayId) {
  const matchMap = {
    'day-1': ['day1-haldi', 'day1_haldi', 'day1', 'haldi'],
    'day-2': ['day2-wedding', 'day2_wedding', 'day2', 'wedding', 'shubh-vivah'],
  };
  const keys = matchMap[dayId] || [];
  for (const [path, url] of Object.entries(uploadedVideos)) {
    const filename = path.split('/').pop()?.toLowerCase() || '';
    if (filename.includes('namaste')) continue;
    if (keys.some((k) => filename.includes(k))) {
      return url;
    }
  }
  return null;
}

const DAY_THEMES = {
  'day-1': {
    headerBg: 'from-[#9A4209] via-[#C25B0C] to-[#8C3906]',
    badgeClass: 'bg-[#B45309]/10 text-[#9A3412] border-[#D97706]/40',
    cardSurface: 'bg-[#FFFDF8] bg-card-silk',
    accentIconBg: 'bg-[#B45309]/10 text-[#9A3412] border-[#D97706]/45',
    timePill: 'bg-[#9A3412] text-[#FAF4E8]',
    primaryBtn: 'bg-[#9A3412] hover:bg-[#B45309] border-[#9A3412]',
    chapterLabel: 'Chapter I · Sacred Rituals & Haldi',
    videoFileHint: 'day1-haldi.mp4',
    videoTitle: 'Haldi Carnival & Manglik Highlight Reel',
    videoBg: 'from-[#8C3906] via-[#B45309] to-[#6D2B04]',
  },
  'day-2': {
    headerBg: 'from-[#4A0D18] via-[#7A162A] to-[#3B0812]',
    badgeClass: 'bg-[#7A162A]/10 text-[#7A162A] border-[#C89B3C]/50',
    cardSurface: 'bg-[#FFFDF8] bg-card-silk',
    accentIconBg: 'bg-[#7A162A]/10 text-[#7A162A] border-[#C89B3C]/60',
    timePill: 'bg-[#5C1020] text-[#FAF4E8]',
    primaryBtn: 'bg-[#5C1020] hover:bg-[#7A162A] border-[#5C1020]',
    chapterLabel: 'Chapter II · Grand Finale · Shubh Vivah',
    videoFileHint: 'day2-wedding.mp4',
    videoTitle: 'Shubh Vivah & Hast Melap Highlight Reel',
    videoBg: 'from-[#3B0812] via-[#661224] to-[#26040B]',
  },
};

function DayVideoSlot({ dayId, theme, locDay, tSchedule }) {
  const videoUrl = resolveDayVideo(dayId);
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(true);
  const [videoAspect, setVideoAspect] = useState('4 / 3');

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play();
      setPlaying(true);
    } else {
      videoRef.current.pause();
      setPlaying(false);
    }
  };

  const handleVideoMetadata = (e) => {
    const v = e.currentTarget;
    if (v.videoWidth > 0 && v.videoHeight > 0) {
      setVideoAspect(`${v.videoWidth} / ${v.videoHeight}`);
    }
    if (v.paused) {
      v.play().catch(() => {});
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.96 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.1 }}
      onViewportEnter={() => {
        if (videoRef.current && videoRef.current.paused) {
          videoRef.current.play().catch(() => {});
        }
      }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="mt-6 mx-auto w-full max-w-2xl rounded-2xl p-1.5 bg-gradient-to-br from-[#F4D88A]/80 via-[#C89B3C]/70 to-[#8C6219]/80 shadow-md"
    >
      {videoUrl ? (
        <div
          style={{ aspectRatio: videoAspect }}
          className="relative w-full overflow-hidden rounded-[14px] bg-[#1D060A]"
        >
          <video
            ref={videoRef}
            src={videoUrl}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            onLoadedMetadata={handleVideoMetadata}
            className="block w-full h-full object-contain"
          />
          <div className="absolute bottom-3 right-3">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause video' : 'Play video'}
              className="cursor-pointer flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-[#FAF4E8] backdrop-blur-sm border border-[#E8C97A]/50 hover:bg-black/80 transition-colors"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
          </div>
        </div>
      ) : (
        <div
          className={`relative aspect-[16/7] sm:aspect-[16/6] w-full overflow-hidden rounded-[14px] bg-gradient-to-br ${theme.videoBg} flex flex-col items-center justify-center px-4 py-5 text-center text-[#FAF4E8]`}
        >
          {/* Animated Mandala Watermark inside Video Stage */}
          <motion.div
            aria-hidden="true"
            animate={{ rotate: 360 }}
            transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
            className="pointer-events-none absolute w-56 h-56 text-[#E8C97A]/16"
          >
            <MandalaSvg className="w-full h-full" />
          </motion.div>

          <motion.div
            animate={{ scale: [1, 1.07, 1] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
            className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full border border-[#E8C97A]/65 bg-white/10 backdrop-blur-xs"
          >
            <Film className="w-5 h-5 text-[#F4D88A]" aria-hidden="true" />
          </motion.div>

          <p className="relative z-10 mt-2.5 font-serif-royal text-lg sm:text-xl font-semibold text-[#F4D88A]">
            {locDay?.videoTitle || theme.videoTitle}
          </p>
          <p className="relative z-10 mt-1 text-[11px] sm:text-xs text-[#FAF4E8]/80 max-w-md">
            {tSchedule.videoDropPrefix}{' '}
            <code className="rounded bg-black/30 px-1.5 py-0.5 text-[#F4D88A]">
              assets/videos/{theme.videoFileHint}
            </code>{' '}
            {tSchedule.videoDropSuffix}
          </p>
        </div>
      )}
    </motion.div>
  );
}

function ScrollDayCard({ day, index, openCalMenuId, setOpenCalMenuId, downloadedId, onDownloadIcs, tSchedule }) {
  const cardRef = useRef(null);
  const theme = DAY_THEMES[day.id] || DAY_THEMES['day-1'];
  const locDay = tSchedule.days[day.id];

  // Heavy, unmistakable scroll-linked 3D card transition
  const { scrollYProgress } = useScroll({
    target: cardRef,
    offset: ['start 96%', 'end 8%'],
  });

  const smoothProgress = useSpring(scrollYProgress, { stiffness: 120, damping: 22 });
  const cardScale = useTransform(smoothProgress, [0, 0.25, 0.78, 1], [0.76, 1, 1, 0.88]);
  const cardY = useTransform(smoothProgress, [0, 0.25, 0.82, 1], [110, 0, 0, -34]);
  const cardRotateX = useTransform(smoothProgress, [0, 0.25, 0.82, 1], [18, 0, 0, -10]);
  const cardOpacity = useTransform(smoothProgress, [0, 0.18, 0.88, 1], [0.18, 1, 1, 0.62]);

  // Split horizontal wing entrance transforms
  const leftWingX = useTransform(smoothProgress, [0, 0.26], [-48, 0]);
  const rightWingX = useTransform(smoothProgress, [0, 0.26], [48, 0]);

  return (
    <div id={day.id} ref={cardRef} className="perspective-stage scroll-mt-24">
      <motion.article
        style={{
          scale: cardScale,
          y: cardY,
          rotateX: cardRotateX,
          opacity: cardOpacity,
          transformStyle: 'preserve-3d',
          willChange: 'transform, opacity',
          backfaceVisibility: 'hidden',
        }}
        className={`relative rounded-[30px] ${theme.cardSurface} royal-card-shadow overflow-hidden border border-[#C89B3C]/65`}
      >
        {/* Top Royal Chapter Banner with Split Wing Motion */}
        <div
          className={`relative bg-gradient-to-r ${theme.headerBg} px-5 py-5 sm:px-8 sm:py-6 text-center border-b-2 border-[#E8C97A]/85 overflow-hidden`}
        >
          <motion.div
            style={{ x: leftWingX }}
            className="flex flex-wrap items-center justify-center gap-2"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#F4D88A] border border-[#E8C97A]/45">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              <span>{locDay?.chapterLabel || theme.chapterLabel}</span>
            </span>
          </motion.div>

          <motion.h3
            style={{ x: rightWingX }}
            className="mt-2 font-serif-royal text-3xl sm:text-4xl font-bold text-[#FAF4E8] tracking-wide"
          >
            {locDay?.dayLabel || day.dayLabel}: {locDay?.title || day.title}
          </motion.h3>
          <p className="mt-0.5 text-xs sm:text-sm font-medium uppercase tracking-[0.18em] text-[#F4D88A]">
            {locDay?.fullDate || day.fullDate}
          </p>
        </div>

        {/* Card Body */}
        <div className="relative p-5 sm:p-9">
          <div className="pointer-events-none absolute inset-2.5 rounded-[20px] border border-[#C89B3C]/35" />
          <CornerOrnament className="pointer-events-none absolute top-3.5 left-3.5 w-8 h-8 text-[#C89B3C]" />
          <CornerOrnament className="pointer-events-none absolute top-3.5 right-3.5 w-8 h-8 text-[#C89B3C]" flipX />
          <CornerOrnament className="pointer-events-none absolute bottom-3.5 left-3.5 w-8 h-8 text-[#C89B3C]" flipY />
          <CornerOrnament className="pointer-events-none absolute bottom-3.5 right-3.5 w-8 h-8 text-[#C89B3C]" flipX flipY />

          <div className="relative z-10">
            {/* Vibe / Intro */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.55 }}
              className="text-center border-b border-[#C89B3C]/25 pb-6"
            >
              <span
                className={`inline-block rounded-full border px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.15em] ${theme.badgeClass}`}
              >
                {locDay?.subtitle || day.subtitle}
              </span>
              <p className="mt-3.5 mx-auto max-w-2xl font-serif-royal italic text-lg sm:text-xl font-medium text-[#321016] leading-relaxed">
                “{locDay?.vibe || day.vibe}”
              </p>
            </motion.div>

            {/* Dedicated Per-Day Celebration Video Showcase */}
            <DayVideoSlot dayId={day.id} theme={theme} locDay={locDay} tSchedule={tSchedule} />

            {/* Staggered Scroll-Triggered Ritual Timeline */}
            <div className="mt-7 relative">
              <div
                aria-hidden="true"
                className="absolute left-5 sm:left-6 top-3 bottom-3 w-px bg-gradient-to-b from-[#C89B3C]/80 via-[#C89B3C]/45 to-transparent"
              />

              <ul className="space-y-3.5 sm:space-y-4">
                {day.events.map((ev, evIdx) => {
                  const locEv = locDay?.events?.[ev.id];
                  return (
                  <motion.li
                    key={ev.id}
                    initial={{ opacity: 0, x: evIdx % 2 === 0 ? -28 : 28, scale: 0.96 }}
                    whileInView={{ opacity: 1, x: 0, scale: 1 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{
                      duration: 0.55,
                      delay: evIdx * 0.08,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="relative flex items-start gap-3.5 sm:gap-5 pl-1"
                  >
                    <motion.div
                      whileHover={{ scale: 1.12, rotate: 6 }}
                      className={`relative z-10 flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-full border shadow-sm ${theme.accentIconBg} bg-[#FFFDF8]`}
                    >
                      <RitualIcon type={ev.icon} className="w-4 h-4 sm:w-5 sm:h-5" />
                    </motion.div>

                    <div className="flex-1 rounded-2xl border border-[#C89B3C]/35 bg-[#FFFDF8]/95 px-4 py-3 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 shadow-xs hover:border-[#C89B3C]/80 transition-colors">
                      <div>
                        <h4 className="font-serif-royal text-xl font-bold text-[#2B1116]">
                          {locEv?.name || ev.name}
                        </h4>
                        <p className="text-sm text-[#4A252A]">{locEv?.note || ev.note}</p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 self-start sm:self-center shrink-0 rounded-full px-3.5 py-1 text-xs font-semibold shadow-xs ${theme.timePill}`}
                      >
                        <Clock className="w-3.5 h-3.5 text-[#F4D88A]" aria-hidden="true" />
                        <span>{locEv?.time || ev.time}</span>
                      </span>
                    </div>
                  </motion.li>
                  );
                })}
              </ul>
            </div>

            {/* Venue & Action Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="mt-8 rounded-2xl border border-[#C89B3C]/50 bg-[#FAF2E2]/90 p-4 sm:p-6"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7A162A]/12 text-[#7A162A]">
                  <MapPin className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9E7322]">
                    {tSchedule.venueLabel} · {tSchedule.dayLabelPrefix} {index + 1}
                  </p>
                  <p className="font-serif-royal text-xl font-bold text-[#2B1116]">
                    {locDay?.venueName || day.venueName}
                  </p>
                  <p className="text-sm text-[#4A252A] leading-relaxed">
                    {locDay?.venueAddress || day.venueAddress}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <a
                  href={day.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`cursor-pointer flex-1 inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs sm:text-sm font-semibold text-[#FAF4E8] transition-all shadow-sm hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C89B3C] ${theme.primaryBtn}`}
                >
                  <Navigation className="w-4 h-4 text-[#F4D88A]" aria-hidden="true" />
                  <span>{tSchedule.getDirections}</span>
                </a>

                <div className="relative flex-1">
                  <button
                    type="button"
                    aria-expanded={openCalMenuId === day.id}
                    onClick={() => setOpenCalMenuId((prev) => (prev === day.id ? null : day.id))}
                    className="w-full cursor-pointer inline-flex items-center justify-center gap-2 rounded-xl border border-[#C89B3C] bg-[#FFFDF8] px-4 py-3 text-xs sm:text-sm font-semibold text-[#4A0D18] hover:bg-[#FAF4E8] transition-colors shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C89B3C]"
                  >
                    {downloadedId === day.id ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                        <span>{tSchedule.calendarDownloaded}</span>
                      </>
                    ) : (
                      <>
                        <CalendarPlus className="w-4 h-4 text-[#9E7322]" aria-hidden="true" />
                        <span>{tSchedule.addToCalendar(locDay?.dayLabel || day.dayLabel)}</span>
                      </>
                    )}
                  </button>

                  <AnimatePresence>
                    {openCalMenuId === day.id && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.98 }}
                        transition={{ duration: 0.18 }}
                        className="mt-2 sm:absolute sm:right-0 sm:left-0 sm:bottom-full sm:mb-2 z-20 rounded-xl border border-[#C89B3C]/70 bg-[#FFFDF8] p-2 shadow-xl space-y-1.5"
                      >
                        <p className="px-2.5 pt-1 text-[11px] font-medium text-[#694348]">
                          {day.shortDate} 2027 · {day.calendar.timeSummary}
                        </p>
                        <a
                          href={buildGoogleCalendarUrl(day.calendar)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setOpenCalMenuId(null)}
                          className="cursor-pointer flex items-center justify-between rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-[#2B1116] hover:bg-[#FAF4E8] transition-colors"
                        >
                          <span>{tSchedule.googleCalendar}</span>
                          <ExternalLink className="w-3.5 h-3.5 text-[#9E7322]" aria-hidden="true" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onDownloadIcs(day)}
                          className="w-full cursor-pointer flex items-center justify-between rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-[#2B1116] hover:bg-[#FAF4E8] transition-colors text-left"
                        >
                          <span>{tSchedule.downloadIcs}</span>
                          <Download className="w-3.5 h-3.5 text-[#9E7322]" aria-hidden="true" />
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </motion.article>
    </div>
  );
}

const JOURNEY_STEPS = [
  { id: 'hero', label: 'Invite' },
  { id: 'day-1', label: 'Day 1' },
  { id: 'day-2', label: 'Day 2' },
  { id: 'blessings', label: 'Blessings' },
  { id: 'rsvp', label: 'RSVP' },
];

export default function ScheduleSection() {
  const { lang, t } = useLanguage();
  const [openCalMenuId, setOpenCalMenuId] = useState(null);
  const [downloadedId, setDownloadedId] = useState(null);
  const [activeStep, setActiveStep] = useState('hero');

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveStep(entry.target.id);
          }
        }
      },
      { rootMargin: '-35% 0px -45% 0px', threshold: 0.05 },
    );

    for (const step of JOURNEY_STEPS) {
      const el = document.getElementById(step.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, []);

  const handleDownloadIcs = (day) => {
    downloadIcsFile(day.calendar, day.id);
    setDownloadedId(day.id);
    setOpenCalMenuId(null);
    setTimeout(() => setDownloadedId(null), 2600);
  };

  const floatingChapterRail = (
    <nav
      aria-label="Wedding celebration chapters"
      className="fixed bottom-4 left-2 right-[4.25rem] sm:right-auto sm:left-1/2 sm:-translate-x-1/2 z-40 sm:w-auto flex items-center justify-between sm:justify-center gap-0 sm:gap-1 rounded-full border border-[#C89B3C]/70 bg-[#32060F]/92 px-1 sm:px-2 py-1 sm:py-1.5 text-[clamp(8.5px,2.35vw,10.5px)] sm:text-[11px] font-semibold text-[#FAF4E8] shadow-[0_12px_32px_rgba(0,0,0,0.35)] backdrop-blur-md"
    >
      {JOURNEY_STEPS.map((step) => {
        const isCurrent = activeStep === step.id;
        return (
          <button
            key={step.id}
            type="button"
            onClick={() => scrollToSection(step.id, step.id === 'blessings' ? 14 : 64)}
            className={`relative shrink-0 cursor-pointer touch-manipulation rounded-full px-1.5 sm:px-3.5 py-1 transition-colors ${
              isCurrent ? 'text-[#2B1116]' : 'text-[#FAF4E8]/80 hover:text-[#F4D88A]'
            }`}
          >
            {isCurrent && (
              <motion.span
                layoutId="floatingChapterPill"
                transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-r from-[#C89B3C] via-[#F4D88A] to-[#C89B3C]"
              />
            )}
            <span className="relative z-10 whitespace-nowrap">{t.schedule.nav[step.id]}</span>
          </button>
        );
      })}
    </nav>
  );

  return (
    <section id="schedule" className="relative z-10 py-6 sm:py-10 px-4">
      {/* Portal floating bottom chapter bar outside #schedule stacking context so #blessings & #rsvp never cover it */}
      {typeof document !== 'undefined' ? createPortal(floatingChapterRail, document.body) : floatingChapterRail}

      <div className="mx-auto max-w-4xl">
        {/* Section Heading */}
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.7 }}
          className="text-center mb-6 sm:mb-8"
        >
          <p className="font-serif-royal text-xs sm:text-sm uppercase tracking-[0.28em] text-[#9E7322] font-semibold">
            {t.schedule.eyebrow}
          </p>
          <h2
            className={`gold-shimmer-text mt-1 ${
              lang === 'en'
                ? 'font-script text-4xl sm:text-6xl leading-[1.35] px-4 pt-3 pb-2.5 -mt-1 -mb-1'
                : 'font-serif-royal text-3xl sm:text-5xl font-bold leading-snug py-1'
            }`}
          >
            {t.schedule.heading}
          </h2>
          <p className="mt-1 font-serif-royal italic text-base sm:text-lg text-[#694348]">
            {t.schedule.subheading}
          </p>
          <GoldDivider className="mt-4" />
        </motion.div>

        {/* Scroll Journey: Day 1 -> Connector -> Day 2 -> Connector (to Blessings) */}
        <div>
          {WEDDING_DAYS.map((day, idx) => (
            <React.Fragment key={day.id}>
              <ScrollDayCard
                day={day}
                index={idx}
                openCalMenuId={openCalMenuId}
                setOpenCalMenuId={setOpenCalMenuId}
                downloadedId={downloadedId}
                onDownloadIcs={handleDownloadIcs}
                tSchedule={t.schedule}
              />

              {idx === 0 && <ScrollJourneyConnector label={t.schedule.connectors.toDay2} />}
              {idx === 1 && <ScrollJourneyConnector label={t.schedule.connectors.toBlessings} />}
            </React.Fragment>
          ))}
        </div>
      </div>
    </section>
  );
}
