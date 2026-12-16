import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { lookupGuest, normalizeCode } from './data/guests';
import GuestGate from './components/GuestGate';
import CurtainWelcomeOverlay from './components/CurtainWelcomeOverlay';
import SacredHeader from './components/SacredHeader';
import HeroSection from './components/HeroSection';
import ScheduleSection from './components/ScheduleSection';
import BlessingsSection from './components/BlessingsSection';
import FooterRsvp from './components/FooterRsvp';
import HostBlessingsVault from './components/HostBlessingsVault';
import { RoyalAtmosphere, ScrollJourneyConnector } from './components/MandalaDecor';
import Petals from './components/Petals';
import MusicToggle from './components/MusicToggle';
import { createWeddingAudioController } from './utils/shehnaiAudio';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import bridePhoto from '../assets/images/bride.jpeg';
import groomPhoto from '../assets/images/groom.jpeg';
import couplePhotoDefault from '../assets/images/couple.jpeg';
import mandalaGoldClean from '../assets/images/mandala-gold-clean.png';
import coupleNamasteVideo from '../assets/videos/bride&groom_namaste.mp4';
import ganeshaIdolImg from '../assets/icons/ganesha-idol.jpg';
import shreenathjiIdolImg from '../assets/icons/shreenathji-idol.jpg';

function isPageReload() {
  if (typeof window === 'undefined') return false;
  try {
    const navEntries = window.performance?.getEntriesByType?.('navigation');
    if (navEntries && navEntries.length > 0) {
      return navEntries[0].type === 'reload';
    }
    return window.performance?.navigation?.type === 1;
  } catch {
    return false;
  }
}

function resolveInitialState() {
  if (typeof window === 'undefined') {
    return { guest: null, phase: 'gate', initialCode: '', initialError: '', isHostVault: false };
  }
  const params = new URLSearchParams(window.location.search);
  if (params.get('host') === 'blessings') {
    return { guest: null, phase: 'host', initialCode: '', initialError: '', isHostVault: true };
  }

  // Any browser refresh always returns the visitor to the Guest Gate entry page
  if (isPageReload()) {
    if (params.has('code') || window.location.hash) {
      const url = new URL(window.location.href);
      url.searchParams.delete('code');
      url.hash = '';
      window.history.replaceState({}, '', url.toString());
    }
    return { guest: null, phase: 'gate', initialCode: '', initialError: '', isHostVault: false };
  }

  const rawCode = params.get('code');
  if (!rawCode) {
    return { guest: null, phase: 'gate', initialCode: '', initialError: '', isHostVault: false };
  }

  const normalized = normalizeCode(rawCode);
  const matched = lookupGuest(normalized);
  if (matched) {
    return {
      guest: matched,
      phase: 'welcome',
      initialCode: normalized,
      initialError: '',
      isHostVault: false,
    };
  }

  return {
    guest: null,
    phase: 'gate',
    initialCode: normalized,
    initialError: `Invite code "${normalized}" was not recognized. Please enter a valid lowercase code.`,
    isHostVault: false,
  };
}

function AppContent() {
  const { t } = useLanguage();
  const [initial] = useState(resolveInitialState);
  const [guest, setGuest] = useState(initial.guest);
  const [phase, setPhase] = useState(initial.phase); // 'gate' | 'welcome' | 'main' | 'host'
  const [mainSectionsReady, setMainSectionsReady] = useState(initial.phase === 'main');
  const [welcomeKey, setWelcomeKey] = useState(0);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const wasPlayingBeforeRecordRef = useRef(false);
  const userMutedRef = useRef(false);
  const musicPlayingRef = useRef(false);
  const audioRef = useRef(null);

  useEffect(() => {
    musicPlayingRef.current = musicPlaying;
  }, [musicPlaying]);

  useEffect(() => {
    const controller = createWeddingAudioController();
    audioRef.current = controller;
    if (initial.isHostVault) {
      return () => {
        controller.destroy();
      };
    }

    let cancelled = false;
    let listenersAttached = false;

    const removeGestureListeners = () => {
      if (!listenersAttached) return;
      listenersAttached = false;
      window.removeEventListener('pointerdown', handleFirstInteraction, true);
      window.removeEventListener('touchend', handleFirstInteraction, true);
      window.removeEventListener('click', handleFirstInteraction, true);
      window.removeEventListener('keydown', handleFirstInteraction, true);
    };

    const tryStartAudio = async () => {
      if (cancelled || userMutedRef.current) return false;
      if (musicPlayingRef.current) {
        controller.ensureTracksPrimed?.();
        if (controller.areTracksPrimed?.()) {
          removeGestureListeners();
        }
        return true;
      }
      const ok = await controller.play();
      if (!cancelled && ok) {
        musicPlayingRef.current = true;
        setMusicPlaying(true);
        if (controller.areTracksPrimed?.()) {
          removeGestureListeners();
        }
      }
      return ok;
    };

    function handleFirstInteraction(e) {
      if (userMutedRef.current) {
        removeGestureListeners();
        return;
      }
      if (e?.target?.closest?.('[data-testid="shehnai-audio-toggle"]')) {
        return;
      }
      if (musicPlayingRef.current) {
        controller.ensureTracksPrimed?.();
        if (controller.areTracksPrimed?.()) {
          removeGestureListeners();
        }
        return;
      }
      tryStartAudio();
    }

    // Attempt immediate playback from the Guest Gate; if browser blocks autoplay before user interaction,
    // start smoothly on the very first touch/click/keypress anywhere on the page, and ensure both tracks are primed.
    listenersAttached = true;
    window.addEventListener('pointerdown', handleFirstInteraction, { capture: true, passive: true });
    window.addEventListener('touchend', handleFirstInteraction, { capture: true, passive: true });
    window.addEventListener('click', handleFirstInteraction, { capture: true, passive: true });
    window.addEventListener('keydown', handleFirstInteraction, { capture: true, passive: true });

    tryStartAudio();

    return () => {
      cancelled = true;
      removeGestureListeners();
      controller.destroy();
    };
  }, [initial.isHostVault]);

  // Pre-decode invitation images while guest is on the gate so curtain reveal opens smoothly
  useEffect(() => {
    if (phase !== 'gate' || typeof window === 'undefined') return;
    let cancelled = false;
    const warmTimer = setTimeout(() => {
      if (cancelled) return;
      const urls = [
        mandalaGoldClean,
        ganeshaIdolImg,
        shreenathjiIdolImg,
        bridePhoto,
        groomPhoto,
        couplePhotoDefault,
      ];
      urls.forEach((src) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
        if (typeof img.decode === 'function') {
          img.decode().catch(() => { });
        }
      });

      const preloadVideo = document.createElement('video');
      preloadVideo.preload = 'auto';
      preloadVideo.muted = true;
      preloadVideo.playsInline = true;
      preloadVideo.src = coupleNamasteVideo;
      preloadVideo.load();
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(warmTimer);
    };
  }, [phase]);

  const toggleMusic = useCallback(async () => {
    if (!audioRef.current) return;
    if (musicPlaying) {
      userMutedRef.current = true;
      audioRef.current.pause();
      setMusicPlaying(false);
    } else {
      userMutedRef.current = false;
      const ok = await audioRef.current.play();
      if (ok) setMusicPlaying(true);
    }
  }, [musicPlaying]);

  useEffect(() => {
    if (phase === 'welcome') {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [phase]);

  // Switch between wedding-music.mp3 and event-music.mp3 (restarted at 0:00) when entering/leaving Events Itinerary
  // Works symmetrically when scrolling top-to-bottom or bottom-to-top
  useEffect(() => {
    if (initial.isHostVault || phase !== 'main' || typeof window === 'undefined') {
      audioRef.current?.setTrack?.('main');
      return undefined;
    }

    let rafId = 0;
    const checkMusicZone = () => {
      rafId = 0;
      const scheduleEl = document.getElementById('schedule');
      const day2El = document.getElementById('day-2');
      const blessingsEl = document.getElementById('blessings');

      if (!scheduleEl || !day2El) {
        audioRef.current?.setTrack?.('main');
        return;
      }

      const vh = window.innerHeight || 800;
      const enteredItinerary = scheduleEl.getBoundingClientRect().top <= vh * 0.6;
      const beforeItineraryEnd = day2El.getBoundingClientRect().bottom >= vh * 0.25;
      const beforeBlessings = !blessingsEl || blessingsEl.getBoundingClientRect().top > vh * 0.6;

      const inItinerary = enteredItinerary && beforeItineraryEnd && beforeBlessings;
      audioRef.current?.setTrack?.(inItinerary ? 'event' : 'main');
    };

    const scheduleCheck = () => {
      if (!rafId) rafId = requestAnimationFrame(checkMusicZone);
    };

    checkMusicZone();
    window.addEventListener('scroll', scheduleCheck, { passive: true });
    window.addEventListener('resize', scheduleCheck, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleCheck);
      window.removeEventListener('resize', scheduleCheck);
    };
  }, [initial.isHostVault, phase]);

  const prepareAudio = useCallback(() => {
    if (!userMutedRef.current && !musicPlayingRef.current) {
      audioRef.current?.prime();
    }
  }, []);

  const handleUnlock = useCallback(async (unlockedGuest) => {
    setGuest(unlockedGuest);
    setWelcomeKey((k) => k + 1);
    setPhase('welcome');
    if (audioRef.current && !userMutedRef.current && !musicPlayingRef.current) {
      const ok = await audioRef.current.play();
      if (ok) setMusicPlaying(true);
    }
  }, []);

  const handleWelcomeComplete = useCallback(() => {
    setMainSectionsReady(true);
    setPhase('main');
  }, []);

  const handleReplayWelcome = useCallback(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    setWelcomeKey((k) => k + 1);
    setPhase('welcome');
  }, []);

  const handleBeforeMediaRecord = useCallback(() => {
    wasPlayingBeforeRecordRef.current = musicPlaying;
    if (musicPlaying && audioRef.current) {
      audioRef.current.pause();
      setMusicPlaying(false);
    }
  }, [musicPlaying]);

  const handleAfterMediaRecord = useCallback(async () => {
    if (wasPlayingBeforeRecordRef.current && audioRef.current) {
      const ok = await audioRef.current.play();
      if (ok) setMusicPlaying(true);
    }
  }, []);

  if (initial.isHostVault) {
    return (
      <MotionConfig reducedMotion="user">
        <HostBlessingsVault />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <Petals active={phase !== 'welcome'} trackItinerary={phase === 'main'} />
      {phase === 'gate' || !guest ? (
        <GuestGate
          initialCode={initial.initialCode}
          initialError={initial.initialError}
          onPrepareAudio={prepareAudio}
          onUnlock={handleUnlock}
        />
      ) : (
        <>
          <div className="relative min-h-dvh bg-royal-palace overflow-x-clip">
            {/* Main Wedding Invitation Content (full viewport blur handled on GPU by CurtainWelcomeOverlay) */}
            <div
              className="transition-transform duration-700 ease-out"
              style={
                phase === 'welcome'
                  ? { transform: 'scale(0.99)', willChange: 'transform' }
                  : undefined
              }
              aria-hidden={phase === 'welcome'}
            >
              <RoyalAtmosphere />
              <SacredHeader />
              <main>
                <HeroSection
                  guest={guest}
                  onReplayWelcome={handleReplayWelcome}
                />
                {mainSectionsReady && (
                  <>
                    <ScheduleSection />
                    <BlessingsSection
                      guest={guest}
                      onBeforeMediaRecord={handleBeforeMediaRecord}
                      onAfterMediaRecord={handleAfterMediaRecord}
                    />
                    <ScrollJourneyConnector label={t.schedule.connectors.toRsvp} />
                  </>
                )}
              </main>
              {mainSectionsReady && <FooterRsvp guest={guest} />}
            </div>
          </div>

          {/* Theatrical Curtain Reveal + Namaste Video Welcome Overlay (root viewport-pinned) */}
          <AnimatePresence>
            {phase === 'welcome' && (
              <CurtainWelcomeOverlay
                key={welcomeKey}
                guest={guest}
                onComplete={handleWelcomeComplete}
              />
            )}
          </AnimatePresence>
        </>
      )}
      <MusicToggle playing={musicPlaying} onToggle={toggleMusic} />
    </MotionConfig>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AppContent />
    </LanguageProvider>
  );
}
