"use client";

import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

// Minimal typing for the bits of the YouTube IFrame API we use.
type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allowSeekAhead: boolean): void;
  mute(): void;
  unMute(): void;
  setVolume(v: number): void;
  destroy(): void;
};
type YTNamespace = {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      host?: string;
      playerVars?: Record<string, string | number>;
      events?: { onReady?: () => void; onStateChange?: (e: { data: number }) => void };
    },
  ) => YTPlayer;
};
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;
function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiPromise ??= new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT!);
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    document.head.appendChild(s);
  });
  return apiPromise;
}

const ENDED = 0;
const PLAYING = 1;
const PAUSED = 2;
const noopSubscribe = () => () => {};

/**
 * Home hero with the featured YouTube clip playing silently behind the text.
 * Starts muted (browsers block autoplay with sound), shows the thumbnail
 * until the video is actually playing, pauses when scrolled away, and
 * respects "reduce motion" by waiting for the visitor to press play.
 */
export function HeroVideo({
  youtubeId,
  title,
  poster,
  children,
  className = "min-h-[78svh]",
  shadeClassName = "bg-gradient-to-t from-bg via-bg/60 to-transparent",
  controlClassName = "border-white/25 bg-black/45 text-white hover:bg-black/65",
}: {
  youtubeId: string;
  title: string;
  poster: ReactNode;
  children: ReactNode;
  /** Size and shape of the section; defaults to the home hero. */
  className?: string;
  /** Gradient laid over the video so the text stays readable. */
  shadeClassName?: string;
  /** Colors of the play / sound buttons. */
  controlClassName?: string;
}) {
  const section = useRef<HTMLElement>(null);
  const mount = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  // The player object exists before its methods do; only call them once ready.
  const ready = useRef(false);
  const userPaused = useRef(false);
  // Autoplay unless the visitor asked for less motion or is saving data.
  const autoplayOk = useSyncExternalStore(
    noopSubscribe,
    () =>
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
      !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData,
    () => false,
  );
  const [userStarted, setStarted] = useState(false);
  const started = autoplayOk || userStarted; // player requested
  const [visible, setVisible] = useState(false); // video frames showing
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false); // stopped by pause, not just buffering
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    if (!started || !mount.current) return;
    let cancelled = false;
    // The API replaces the element it's given with an iframe, so hand it a
    // child we create ourselves rather than a node React manages.
    const host = document.createElement("div");
    mount.current.appendChild(host);
    loadYouTubeApi().then((YT) => {
      if (cancelled) return;
      player.current = new YT.Player(host, {
        videoId: youtubeId,
        host: "https://www.youtube-nocookie.com",
        playerVars: {
          autoplay: 1,
          mute: 1,
          controls: 0,
          // No loop/playlist: in playlist mode YouTube reloads the video from
          // 0:00 when it's unmuted. We loop ourselves on ENDED instead.
          playsinline: 1,
          rel: 0,
          disablekb: 1,
          iv_load_policy: 3,
          fs: 0,
        },
        events: {
          onReady: () => {
            ready.current = true;
            player.current?.mute();
            player.current?.playVideo();
          },
          onStateChange: (e) => {
            if (e.data === ENDED) {
              player.current?.seekTo(0, true);
              player.current?.playVideo();
              return;
            }
            const isPlaying = e.data === PLAYING;
            setPlaying(isPlaying);
            setPaused(e.data === PAUSED);
            if (isPlaying) setVisible(true);
          },
        },
      });
    });
    return () => {
      cancelled = true;
      ready.current = false;
      player.current?.destroy();
      player.current = null;
      host.remove();
    };
  }, [started, youtubeId]);

  // Pause while the hero is off-screen; resume when it comes back.
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      const p = player.current;
      if (!p || !ready.current) return;
      if (!entry.isIntersecting) p.pauseVideo();
      else if (!userPaused.current) p.playVideo();
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const togglePlay = () => {
    if (!started) {
      setStarted(true);
      return;
    }
    const p = player.current;
    if (!p || !ready.current) return;
    if (playing) {
      userPaused.current = true;
      p.pauseVideo();
    } else {
      userPaused.current = false;
      p.playVideo();
    }
  };
  const restart = () => {
    if (!ready.current) return;
    userPaused.current = false;
    player.current?.seekTo(0, true);
    player.current?.playVideo();
  };
  const toggleSound = () => {
    if (!started) setStarted(true);
    const p = player.current;
    if (!p || !ready.current) return;
    if (muted) {
      p.unMute();
      p.setVolume(70);
    } else p.mute();
    setMuted(!muted);
  };

  const btn = `grid size-11 place-items-center rounded-full border backdrop-blur transition ${controlClassName}`;

  return (
    <section ref={section} className={`relative isolate flex items-end overflow-hidden ${className}`}>
      <div className="absolute inset-0 -z-10 [container-type:size]">
        {poster}
        {started && (
          <div
            aria-hidden
            className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-1000 ${
              // Paused, YouTube draws its own title and buttons over the
              // frame; show the clean poster instead while paused.
              visible && !paused ? "opacity-100" : "opacity-0"
            }`}
          >
            {/* Oversized and centered so the 16:9 video always covers its box,
                whatever the box's shape (sized from the box, not the screen). */}
            <div
              ref={mount}
              className="absolute top-1/2 left-1/2 h-[max(100cqh,56.25cqw)] w-[max(100cqw,177.78cqh)] -translate-x-1/2 -translate-y-1/2 [&_iframe]:size-full"
            />
          </div>
        )}
        <div className={`absolute inset-0 ${shadeClassName}`} />
      </div>

      {children}

      <div
        role="group"
        aria-label={`Background video: ${title}`}
        className="absolute top-4 right-4 z-10 flex gap-2 sm:top-auto sm:right-6 sm:bottom-6"
      >
        {started && (
          <button type="button" onClick={restart} aria-label="Play from the start" className={btn}>
            <RotateCcw className="size-[18px]" />
          </button>
        )}
        <button type="button" onClick={togglePlay} aria-label={playing ? "Pause video" : "Play video"} className={btn}>
          {playing ? <Pause className="size-[18px] fill-current" /> : <Play className="ml-0.5 size-[18px] fill-current" />}
        </button>
        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={!muted}
          className={`${btn} w-auto gap-2 px-4 text-sm font-semibold`}
        >
          <span className="flex items-center gap-2">
            {muted ? <VolumeX className="size-[18px]" /> : <Volume2 className="size-[18px]" />}
            {muted ? "sound off" : "sound on"}
          </span>
        </button>
      </div>
    </section>
  );
}
