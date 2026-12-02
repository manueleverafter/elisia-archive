"use client";

import { ArrowUpRight, CalendarHeart, ChevronLeft, ChevronRight, Download, Megaphone, Play, X } from "lucide-react";
import Link from "next/link";
import { startTransition, useEffect, useRef, useState, useSyncExternalStore, ViewTransition } from "react";
import { HeroVideo } from "@/components/hero-video";
import { ThemePicker } from "@/components/theme-picker";
import type { Polaroid, Post, ProfileFact } from "@/lib/types";

export type TimelineItem = {
  id: string;
  kind: string;
  side: "stage" | "off" | "press" | "elfort";
  title: string;
  date: string;
  href?: string;
  image?: string;
};

type Featured = { title: string; url: string; date: string; category: string; image?: string; youtubeId?: string } | null;

/* ------------------------------------------------------------------ looks */

// Three structures, not three color schemes: colors always come from the
// site's own theme picker, so every theme and light/dark mode apply.
const LOOKS = [
  { id: "bento", name: "1 · Bento", hint: "a board of tiles: video, photocard, birthday, profile" },
  { id: "cinema", name: "2 · Cinematic", hint: "framed video, giant name, swipe row, on/off stage" },
  { id: "profile", name: "3 · Profile", hint: "profile panel beside the content, with app-style tabs" },
  { id: "index", name: "4 · Index", hint: "minimal list of everything; hover a row to see its photo" },
  { id: "stories", name: "5 · Stories", hint: "story circles as filters over a wall of cards" },
  { id: "calendar", name: "6 · Calendar", hint: "a month calendar: tap a day to see what happened" },
  { id: "deck", name: "7 · Deck", hint: "one card at a time: swipe through the stack" },
  { id: "chat", name: "8 · Chat", hint: "the archive as a fan chat: her posts arrive as messages" },
] as const;
type Look = (typeof LOOKS)[number]["id"];

const LOOK_KEY = "pv-look";
const lookListeners = new Set<() => void>();
function subscribeLook(cb: () => void) {
  lookListeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    lookListeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
function readLook(): Look {
  const v = localStorage.getItem(LOOK_KEY);
  return LOOKS.some((l) => l.id === v) ? (v as Look) : "bento";
}
function writeLook(l: Look) {
  localStorage.setItem(LOOK_KEY, l);
  lookListeners.forEach((f) => f());
}

/* ------------------------------------------------------------------ dates */

const noop = () => () => {};
const fmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const formatDate = (iso: string) => fmt.format(new Date(iso));

/** "days|age" until her next birthday (April 18, 2009), in the visitor's own day. */
function birthdaySnapshot() {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(today.getFullYear(), 3, 18);
  if (next < today) next = new Date(today.getFullYear() + 1, 3, 18);
  const days = Math.round((next.getTime() - today.getTime()) / 86_400_000);
  return `${days}|${next.getFullYear() - 2009}`;
}
function todaySnapshot() {
  const d = new Date();
  return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}|${d.getFullYear()}`;
}

/* ------------------------------------------------------------------ shell */

export function PreviewShell({
  featured,
  photos,
  timeline,
  profile,
  notice,
  counts,
}: {
  featured: Featured;
  photos: Polaroid[];
  timeline: TimelineItem[];
  profile: ProfileFact[];
  notice: Post | null;
  counts: { clips: number; photos: number; posts: number; press: number };
}) {
  const look = useSyncExternalStore(subscribeLook, readLook, () => "bento" as Look);
  const props = { featured, photos, timeline, profile, notice, counts };

  return (
    <div data-look={look} className="pv min-h-dvh pb-28">
      {look === "cinema" && <Cinema {...props} />}
      {look === "profile" && <ProfileApp {...props} />}
      {look === "index" && <IndexLayout {...props} />}
      {look === "stories" && <StoriesWall {...props} />}
      {look === "calendar" && <CalendarLayout {...props} />}
      {look === "deck" && <DeckLayout {...props} />}
      {look === "chat" && <ChatLayout {...props} />}
      {look === "bento" && (
        <>
          <header className="pv-container flex items-center justify-between gap-3 py-5">
            <Link href="/preview" className="pv-wordmark">
              elisia<span>archive</span>
            </Link>
            <div className="flex items-center gap-1">
              <nav aria-label="Preview sections" className="flex gap-1 text-sm">
                {[
                  ["#timeline", "Timeline"],
                  ["#moments", "Moments"],
                ].map(([href, label]) => (
                  <a key={href} href={href} className="pv-navlink">
                    {label}
                  </a>
                ))}
              </nav>
              <ThemePicker />
            </div>
          </header>
          <main>
            <Bento featured={featured} photo={photos[0]} profile={profile} notice={notice} counts={counts} timeline={timeline} />
            <Moments photos={photos.slice(0, 10)} />
            <Timeline items={timeline} />
          </main>
        </>
      )}
      <LookSwitcher look={look} />
    </div>
  );
}

/* ------------------------------------------------------------------ bento */

function Bento({
  featured,
  photo,
  profile,
  notice,
  counts,
  timeline,
}: {
  featured: Featured;
  photo?: Polaroid;
  profile: ProfileFact[];
  notice: Post | null;
  counts: { clips: number; photos: number; posts: number; press: number };
  timeline: TimelineItem[];
}) {
  const birthday = useSyncExternalStore(noop, birthdaySnapshot, () => null);
  const today = useSyncExternalStore(noop, todaySnapshot, () => null);
  const [days, age] = birthday?.split("|") ?? [];
  const [md, year] = today?.split("|") ?? [];
  const onThisDay = md ? timeline.find((i) => i.date.slice(5, 10) === md && i.date.slice(0, 4) !== year) : undefined;

  return (
    <section id="now" aria-label="Now" className="pv-container">
      <p className="pv-kicker mb-3">hi elforts! · today in the archive</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:grid-rows-[minmax(11rem,auto)_minmax(11rem,auto)_auto]">
        {/* Featured clip */}
        <FeaturedVideo
          featured={featured}
          className="pv-tile pv-feature min-h-[22rem] sm:col-span-2 lg:row-span-2"
          shade="bg-gradient-to-t from-black/90 via-black/40 to-transparent"
        >
          <div className="mt-auto w-full p-5 text-white sm:p-7 sm:pr-40">
            <p className="pv-kicker !text-white/80">
              featured · {featured?.category} {featured && `· ${formatDate(featured.date)}`}
            </p>
            <h1 className="pv-display mt-2 text-4xl sm:text-5xl">{featured?.title ?? "elisia archive"}</h1>
            {featured && (
              <a href={featured.url} target="_blank" rel="noopener noreferrer" className="pv-link pv-link-on-media mt-5">
                <Play className="size-4 fill-current" /> Watch on YouTube
              </a>
            )}
          </div>
        </FeaturedVideo>

        {/* Latest photocard */}
        <div className="pv-tile flex flex-col gap-3 p-4 lg:row-span-2">
          <p className="pv-kicker">latest photocard</p>
          {photo ? (
            <a href="#moments" className="mx-auto w-full max-w-60">
              <Photocard photo={photo} />
            </a>
          ) : (
            <p className="pv-muted">No photos yet.</p>
          )}
          {photo && <p className="pv-muted text-center text-sm">{photo.caption}</p>}
        </div>

        {/* Birthday countdown */}
        <div className="pv-tile pv-accent-tile flex flex-col justify-between p-5">
          <p className="pv-kicker !text-current/80 flex items-center gap-1.5">
            <CalendarHeart className="size-4" /> bunny&apos;s birthday
          </p>
          <div>
            <p className="pv-display text-6xl tabular-nums">{days ?? "–"}</p>
            <p className="text-sm opacity-90">{days === "0" ? "is today! 🎂" : `days until she turns ${age ?? ""} · Apr 18`}</p>
          </div>
        </div>

        {/* On this day */}
        <div className="pv-tile flex flex-col justify-between p-5">
          <p className="pv-kicker">on this day</p>
          {onThisDay ? (
            <a href={onThisDay.href} target="_blank" rel="noopener noreferrer" className="hover:underline">
              <span className="pv-muted text-xs">{onThisDay.date.slice(0, 4)} · {onThisDay.kind}</span>
              <span className="pv-display mt-1 block text-xl">{onThisDay.title}</span>
            </a>
          ) : (
            <p className="pv-muted text-sm">Nothing archived for today&apos;s date yet. Fills in as the archive grows.</p>
          )}
        </div>

        {/* Profile as an ID card */}
        <div className="pv-tile p-5 sm:col-span-2">
          <p className="pv-kicker mb-3">profile</p>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
            {profile.slice(0, 6).map((f) => (
              <div key={f.label}>
                <dt className="pv-muted text-xs">{f.label}</dt>
                <dd className="font-medium">{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* ELFORT notice */}
        <div className="pv-tile flex flex-col gap-2 p-5">
          <p className="pv-kicker flex items-center gap-1.5">
            <Megaphone className="size-4" /> ELFORT notice
          </p>
          {notice ? (
            <>
              <p className="pv-display text-xl">{notice.title}</p>
              <p className="pv-muted line-clamp-3 text-sm">{notice.body}</p>
            </>
          ) : (
            <p className="pv-muted text-sm">No notices.</p>
          )}
        </div>

        {/* Archive counts */}
        <div className="pv-tile grid grid-cols-2 gap-3 p-5">
          {(
            [
              ["clips", counts.clips],
              ["photos", counts.photos],
              ["posts", counts.posts],
              ["press", counts.press],
            ] as const
          ).map(([label, n]) => (
            <div key={label}>
              <p className="pv-display text-3xl tabular-nums">{n}</p>
              <p className="pv-muted text-xs">{label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ photocards */

/** A photo as a collectible card; the holographic sheen follows the pointer. */
function Photocard({ photo }: { photo: Polaroid }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={ref}
      className="pc"
      onPointerMove={(e) => {
        const el = ref.current;
        if (!el || e.pointerType !== "mouse") return;
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        el.style.setProperty("--mx", `${x * 100}%`);
        el.style.setProperty("--my", `${y * 100}%`);
        el.style.setProperty("--rx", `${(x - 0.5) * 14}deg`);
        el.style.setProperty("--ry", `${(0.5 - y) * 14}deg`);
      }}
      onPointerLeave={() => {
        const el = ref.current;
        if (!el) return;
        el.style.removeProperty("--rx");
        el.style.removeProperty("--ry");
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.imageUrl} alt={photo.caption} loading="lazy" />
      <span className="pc-tag">elisia · {photo.date.slice(0, 4)}</span>
    </div>
  );
}

function Moments({
  photos,
  rail = false,
  title = "Moments",
  kicker = "photocards",
  wrap = "pv-container pt-16",
  grid = "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5",
}: {
  photos: Polaroid[];
  /** One swipeable row instead of a grid. */
  rail?: boolean;
  title?: string;
  kicker?: string;
  /** Classes of the section wrapper. */
  wrap?: string;
  /** Classes of the grid, when not a rail. */
  grid?: string;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const photo = open === null ? null : photos[open];
  const closeBtn = useRef<HTMLButtonElement>(null);

  const show = (i: number | null) => startTransition(() => setOpen(i));
  const step = (d: number) => setOpen((i) => (i === null ? i : (i + d + photos.length) % photos.length));

  useEffect(() => {
    if (open === null) return;
    closeBtn.current?.focus();
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") startTransition(() => setOpen(null));
      if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : (i + 1) % photos.length));
      if (e.key === "ArrowLeft") setOpen((i) => (i === null ? i : (i - 1 + photos.length) % photos.length));
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, photos.length]);

  if (!photos.length) return null;

  return (
    <section id="moments" className={`scroll-mt-20 ${wrap}`}>
      <SectionTitle kicker={kicker} title={title} />
      <ul className={rail ? "pv-rail" : grid}>
        {photos.map((p, i) => (
          <li key={p.id} className={rail ? "pv-rail-item" : "pv-reveal"}>
            <button type="button" onClick={() => show(i)} aria-label={`Open ${p.caption}`} className="block w-full cursor-zoom-in text-left">
              {open === i ? (
                <div className="pc pc-placeholder" />
              ) : (
                <ViewTransition name={`pc-${p.id}`} share="morph" default="none">
                  <Photocard photo={p} />
                </ViewTransition>
              )}
              <span className="pv-muted mt-2 block truncate text-sm">{p.caption}</span>
            </button>
          </li>
        ))}
      </ul>

      {photo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={photo.caption}
          className="pv-viewer fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={(e) => e.target === e.currentTarget && show(null)}
        >
          <div className="flex max-h-full w-full max-w-md flex-col gap-3">
            <ViewTransition name={`pc-${photo.id}`} share="morph" default="none">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.imageUrl}
                alt={photo.caption}
                width={photo.width}
                height={photo.height}
                className="pv-viewer-img mx-auto max-h-[68dvh] w-auto max-w-full object-contain"
              />
            </ViewTransition>
            <div className="flex items-start gap-3 text-white">
              <div className="min-w-0 flex-1">
                <p className="pv-display text-2xl">{photo.caption}</p>
                <p className="text-xs text-white/70">
                  {photo.credit} · {formatDate(photo.date)}
                </p>
              </div>
              <button ref={closeBtn} type="button" onClick={() => show(null)} aria-label="Close" className="pv-round">
                <X className="size-5" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {photos.length > 1 && (
                <>
                  <button type="button" onClick={() => step(-1)} aria-label="Previous photo" className="pv-round">
                    <ChevronLeft className="size-5" />
                  </button>
                  <button type="button" onClick={() => step(1)} aria-label="Next photo" className="pv-round">
                    <ChevronRight className="size-5" />
                  </button>
                </>
              )}
              {(photo.originalUrl || photo.imageUrl) && (
                <a href={photo.originalUrl ?? photo.imageUrl} target="_blank" rel="noopener noreferrer" className="pv-link pv-link-on-media ml-auto">
                  <Download className="size-4" /> HD
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ timeline */

const FILTERS = [
  { id: "all", label: "Everything" },
  { id: "stage", label: "On stage" },
  { id: "off", label: "Off stage" },
  { id: "press", label: "Press" },
  { id: "elfort", label: "ELFORT" },
] as const;

function Timeline({ items, wrap = "pv-container pt-16" }: { items: TimelineItem[]; wrap?: string }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const shown = (filter === "all" ? items : items.filter((i) => i.side === filter)).slice(0, 24);

  return (
    <section id="timeline" className={`scroll-mt-20 ${wrap}`}>
      <SectionTitle kicker="every moment, in order" title="Timeline" />
      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filter the timeline">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)} className="pv-chip">
            {f.label}
          </button>
        ))}
      </div>

      <ol className="pv-line">
        {shown.map((item, i) => {
          const year = item.date.slice(0, 4);
          const newYear = i === 0 || shown[i - 1].date.slice(0, 4) !== year;
          return (
            <li key={item.id}>
              {newYear && <p className="pv-year pv-display">{year}</p>}
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="pv-entry pv-reveal group"
              >
                <span className="pv-dot" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="pv-muted text-xs">
                    {formatDate(item.date)} · <span className="pv-kind">{item.kind}</span>
                  </p>
                  <p className="mt-0.5 line-clamp-2 font-medium group-hover:underline">
                    {item.title} {item.href && <ArrowUpRight className="inline size-3.5" />}
                  </p>
                </div>
                {item.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.image} alt="" loading="lazy" className="pv-thumb" />
                )}
              </a>
            </li>
          );
        })}
      </ol>
      {shown.length === 0 && <p className="pv-muted">Nothing here yet.</p>}
    </section>
  );
}

/* ------------------------------------------------------------------ D · cinematic */

/** The featured clip playing silently behind its content, using the live site's player. */
function FeaturedVideo({
  featured,
  className,
  shade,
  controls,
  children,
}: {
  featured: Featured;
  className: string;
  shade: string;
  controls?: string;
  children: React.ReactNode;
}) {
  const poster = featured?.image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={featured.image} alt="" className="absolute inset-0 size-full object-cover" />
  ) : null;
  if (!featured?.youtubeId) {
    return (
      <section className={`relative isolate flex items-end overflow-hidden ${className}`}>
        <div className="absolute inset-0 -z-10">
          {poster}
          <div className={`absolute inset-0 ${shade}`} />
        </div>
        {children}
      </section>
    );
  }
  return (
    <HeroVideo
      youtubeId={featured.youtubeId}
      title={featured.title}
      poster={poster}
      className={className}
      shadeClassName={shade}
      controlClassName={controls}
    >
      {children}
    </HeroVideo>
  );
}

function Cinema({
  featured,
  photos,
  timeline,
  profile,
  notice,
  counts,
}: {
  featured: Featured;
  photos: Polaroid[];
  timeline: TimelineItem[];
  profile: ProfileFact[];
  notice: Post | null;
  counts: { clips: number; photos: number; posts: number; press: number };
}) {
  const birthday = useSyncExternalStore(noop, birthdaySnapshot, () => null);
  const [days, age] = birthday?.split("|") ?? [];
  const stage = timeline.filter((i) => i.side === "stage").slice(0, 5);
  const off = timeline.filter((i) => i.side === "off").slice(0, 5);
  const glance: [string, string][] = [
    [days ?? "–", "days to her birthday"],
    [String(counts.photos), "photocards"],
    [String(counts.clips), "clips"],
    [String(counts.posts), "posts from her"],
  ];

  return (
    <>
      {/* Floating header in the page's own colors, so it suits every theme. */}
      <div className="fixed inset-x-0 top-3 z-30">
        <div className="pv-container">
          <div className="pv-floating flex items-center justify-between gap-3 py-2 pr-2 pl-4">
            <span className="pv-wordmark !text-2xl">elisia</span>
            <nav aria-label="Preview sections" className="hidden gap-1 text-sm sm:flex">
              {[
                ["#moments", "Moments"],
                ["#stage", "On / Off stage"],
                ["#timeline", "Timeline"],
              ].map(([href, label]) => (
                <a key={href} href={href} className="pv-navlink">
                  {label}
                </a>
              ))}
            </nav>
            <ThemePicker />
          </div>
        </div>
      </div>

      {/* The video sits in a framed "screen" inside the page, so the page keeps
          its theme colors and any dark video stays inside the frame. */}
      <div className="pv-container pt-20 sm:pt-24">
        <FeaturedVideo
          featured={featured}
          className="pv-screen min-h-[68svh]"
          shade="bg-gradient-to-t from-black/70 via-black/10 to-transparent"
        >
          <div className="w-full p-5 text-white sm:p-8 sm:pr-64">
            <p className="text-xs font-bold tracking-[0.16em] text-white/80 uppercase">
              now playing · {featured?.title ?? "elisia archive"}
            </p>
            {featured && (
              <a href={featured.url} target="_blank" rel="noopener noreferrer" className="pv-link pv-link-on-media mt-4">
                <Play className="size-4 fill-current" /> Watch on YouTube
              </a>
            )}
          </div>
        </FeaturedVideo>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
          <h1 className="pv-mega">Elisia</h1>
          <p className="pv-muted max-w-xs pb-2 text-sm sm:text-base">
            The unofficial archive of Elisia Parmisano, kept by the Elysian Fortress.
          </p>
        </div>
      </div>

      {/* At a glance: quiet numbers, no motion, no banner. */}
      <section aria-label="At a glance" className="pv-container">
        <dl className="pv-glance grid grid-cols-2 sm:grid-cols-4">
          {glance.map(([n, label]) => (
            <div key={label}>
              <dt className="pv-muted order-2 text-xs">{label}</dt>
              <dd className="pv-display text-3xl tabular-nums sm:text-4xl">{n}</dd>
            </div>
          ))}
        </dl>
        {notice && (
          <p className="pv-muted mt-4 text-sm">
            <span className="pv-kind">ELFORT notice</span> · {notice.title}
          </p>
        )}
      </section>

      {/* Home shows only the newest few; the full collection belongs on its own paged page. */}
      <Moments photos={photos.slice(0, 12)} rail kicker={`newest ${Math.min(12, photos.length)} of ${photos.length}`} />

      <section id="stage" className="pv-container scroll-mt-6 pt-16">
        <div className="grid gap-4 md:grid-cols-2">
          {(
            [
              ["On stage", "performances · music videos · fancams", stage],
              ["Off stage", "photos · vlogs · her posts", off],
            ] as const
          ).map(([title, sub, items]) => (
            <div key={title} className="pv-tile p-5 sm:p-6">
              <p className="pv-kicker">{sub}</p>
              <h2 className="pv-display mt-1 mb-4 text-4xl sm:text-5xl">{title}</h2>
              <ul className="space-y-2">
                {items.map((item) => (
                  <li key={item.id}>
                    <a href={item.href} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3">
                      {item.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.image} alt="" loading="lazy" className="pv-thumb" />
                      ) : (
                        <span className="pv-thumb grid place-items-center bg-[var(--pv-tile-2)]">♡</span>
                      )}
                      <span className="min-w-0">
                        <span className="pv-muted block text-xs">
                          {formatDate(item.date)} · {item.kind}
                        </span>
                        <span className="line-clamp-2 font-medium group-hover:underline">{item.title}</span>
                      </span>
                    </a>
                  </li>
                ))}
                {items.length === 0 && <li className="pv-muted text-sm">Nothing yet.</li>}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="pv-container pt-4">
        <div className="pv-tile grid gap-6 p-5 sm:p-6 md:grid-cols-[auto_1fr] md:items-center">
          <div className="pv-accent-tile rounded-[inherit] p-5 md:w-56">
            <p className="text-xs font-bold tracking-[0.16em] uppercase opacity-85">bunny&apos;s birthday</p>
            <p className="pv-display mt-2 text-6xl tabular-nums">{days ?? "–"}</p>
            <p className="text-sm opacity-90">{days === "0" ? "is today!" : `days until she turns ${age ?? ""}`}</p>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
            {profile.slice(0, 6).map((f) => (
              <div key={f.label}>
                <dt className="pv-muted text-xs">{f.label}</dt>
                <dd className="font-medium">{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

    </>
  );
}

/* ------------------------------------------------------------------ 3 · profile app */

const TABS = ["Home", "Moments", "Timeline", "ELFORT"] as const;
type Tab = (typeof TABS)[number];

function ProfileApp({
  featured,
  photos,
  timeline,
  profile,
  notice,
  counts,
}: {
  featured: Featured;
  photos: Polaroid[];
  timeline: TimelineItem[];
  profile: ProfileFact[];
  notice: Post | null;
  counts: { clips: number; photos: number; posts: number; press: number };
}) {
  const [tab, setTab] = useState<Tab>("Home");
  const content = useRef<HTMLDivElement>(null);
  const birthday = useSyncExternalStore(noop, birthdaySnapshot, () => null);
  const [days, age] = birthday?.split("|") ?? [];
  const stageName = profile.find((f) => /stage/i.test(f.label))?.value;
  const portrait = photos[0];

  const choose = (t: Tab) => {
    setTab(t);
    // Start the new tab at its top if the visitor had scrolled down.
    const el = content.current;
    if (el && el.getBoundingClientRect().top < 0) {
      window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - 76 });
    }
  };

  return (
    <div className="pv-container grid gap-6 pt-5 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-10 lg:pt-8">
      {/* Profile panel: stays beside the content on wide screens. */}
      <aside className="lg:sticky lg:top-8 lg:self-start">
        <div className="pv-tile relative grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-4 p-4 lg:grid-cols-1 lg:p-5">
          <div className="absolute top-3 right-3">
            <ThemePicker />
          </div>
          {portrait?.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={portrait.imageUrl}
              alt=""
              className="aspect-square w-full rounded-full object-cover lg:aspect-[4/5] lg:rounded-[calc(var(--pv-radius)+4px)]"
            />
          )}
          <div className="min-w-0 pr-10 lg:pr-0">
            <p className="pv-kicker">elysian fortress archive</p>
            <h1 className="pv-display mt-1 text-4xl lg:text-5xl">Elisia</h1>
            <p className="pv-muted mt-1 text-sm">
              {stageName ? `${stageName} · ` : ""}
              {days ? `${days} days to her ${age}th birthday` : "Apr 18"}
            </p>
          </div>
          <dl className="col-span-full hidden gap-3 border-t border-(--pv-line) pt-4 lg:grid">
            {profile.slice(0, 5).map((f) => (
              <div key={f.label} className="flex justify-between gap-3 text-sm">
                <dt className="pv-muted">{f.label}</dt>
                <dd className="text-right font-medium">{f.value}</dd>
              </div>
            ))}
          </dl>
          <dl className="col-span-full grid grid-cols-3 gap-2 text-center lg:border-t lg:border-(--pv-line) lg:pt-4">
            {(
              [
                [counts.photos, "photos"],
                [counts.clips, "clips"],
                [counts.posts, "posts"],
              ] as const
            ).map(([n, label]) => (
              <div key={label}>
                <dd className="pv-display text-2xl tabular-nums">{n}</dd>
                <dt className="pv-muted text-xs">{label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </aside>

      <div ref={content} className="min-w-0">
        {/* App-style tabs that stick to the top while scrolling. */}
        <div className="sticky top-2 z-20 mb-6">
          <div role="tablist" aria-label="Sections" className="pv-floating grid grid-cols-4 gap-1 p-1">
            {TABS.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => choose(t)}
                className="pv-tab"
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div role="tabpanel" aria-label={tab}>
          {tab === "Home" && (
            <>
              <FeaturedVideo
                featured={featured}
                className="pv-screen min-h-[48svh] lg:min-h-[26rem]"
                shade="bg-gradient-to-t from-black/70 via-black/10 to-transparent"
              >
                <div className="w-full p-5 text-white sm:p-7 sm:pr-64">
                  <p className="text-xs font-bold tracking-[0.16em] text-white/80 uppercase">featured clip</p>
                  <p className="pv-display mt-1 text-3xl sm:text-4xl">{featured?.title}</p>
                  {featured && (
                    <a href={featured.url} target="_blank" rel="noopener noreferrer" className="pv-link pv-link-on-media mt-4">
                      <Play className="size-4 fill-current" /> Watch on YouTube
                    </a>
                  )}
                </div>
              </FeaturedVideo>
              <Moments
                photos={photos.slice(0, 12)}
                rail
                title="Moments"
                kicker={`newest ${Math.min(12, photos.length)} of ${photos.length}`}
                wrap="pt-10"
              />
              <section className="pt-6">
                <SectionTitle kicker="just added" title="Latest" />
                <LatestList items={timeline.slice(0, 6)} />
              </section>
            </>
          )}
          {tab === "Moments" && (
            <Moments photos={photos} wrap="" grid="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4" />
          )}
          {tab === "Timeline" && <Timeline items={timeline} wrap="" />}
          {tab === "ELFORT" && (
            <section>
              <SectionTitle kicker="elysian fortress" title="ELFORT" />
              {notice && (
                <div className="pv-tile mb-4 p-5">
                  <p className="pv-kicker flex items-center gap-1.5">
                    <Megaphone className="size-4" /> pinned notice
                  </p>
                  <p className="pv-display mt-2 text-2xl">{notice.title}</p>
                  <p className="pv-muted mt-1 text-sm">{notice.body}</p>
                </div>
              )}
              <LatestList
                items={timeline.filter(
                  (i) => (i.side === "elfort" || i.side === "press") && i.id !== `n-${notice?.id}`,
                )}
              />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ 4 · index */

type Side = TimelineItem["side"];
const SIDES: { id: "all" | Side; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "stage", label: "On stage" },
  { id: "off", label: "Off stage" },
  { id: "press", label: "Press" },
  { id: "elfort", label: "ELFORT" },
];

function IndexLayout({
  featured,
  timeline,
  profile,
}: {
  featured: Featured;
  timeline: TimelineItem[];
  profile: ProfileFact[];
}) {
  const [filter, setFilter] = useState<"all" | Side>("all");
  const [hoverImg, setHoverImg] = useState<string | undefined>();
  const floater = useRef<HTMLDivElement>(null);
  const birthday = useSyncExternalStore(noop, birthdaySnapshot, () => null);
  const [days] = birthday?.split("|") ?? [];
  const stageName = profile.find((f) => /stage/i.test(f.label))?.value;
  const shown = (filter === "all" ? timeline : timeline.filter((i) => i.side === filter)).slice(0, 40);
  const count = (id: "all" | Side) => (id === "all" ? timeline.length : timeline.filter((i) => i.side === id).length);

  return (
    <>
      <header className="pv-container flex items-center justify-between gap-3 py-5">
        <span className="pv-wordmark">
          elisia<span>index</span>
        </span>
        <ThemePicker />
      </header>

      <section className="pv-container grid items-end gap-8 pt-4 lg:grid-cols-[minmax(0,1fr)_24rem] lg:pt-10">
        <div>
          <p className="pv-kicker">the archive · {timeline.length} entries</p>
          <h1 className="pv-index-hero mt-3">Elisia</h1>
          <p className="pv-muted mt-4 max-w-md">
            {stageName ? `${stageName}. ` : ""}Born April 18, 2009{days ? `, her birthday is in ${days} days` : ""}. Kept by the
            Elysian Fortress.
          </p>
        </div>
        {/* A small "now playing" player instead of a big hero. */}
        <div>
          <FeaturedVideo
            featured={featured}
            className="pv-screen aspect-video"
            shade="bg-gradient-to-t from-black/65 via-transparent to-transparent"
          >
            <div className="w-full p-4 pr-40 text-white">
              <p className="text-[11px] font-bold tracking-[0.16em] text-white/75 uppercase">now playing</p>
              <p className="line-clamp-1 text-sm font-semibold">{featured?.title}</p>
            </div>
          </FeaturedVideo>
        </div>
      </section>

      <section className="pv-container pt-14">
        <div className="flex flex-wrap gap-x-6 gap-y-2 border-b border-(--pv-line) pb-3" role="group" aria-label="Filter the index">
          {SIDES.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={filter === s.id}
              onClick={() => setFilter(s.id)}
              className="pv-index-filter"
            >
              {s.label}
              <sup>{count(s.id)}</sup>
            </button>
          ))}
        </div>

        <ol>
          {shown.map((item) => (
            <li key={item.id}>
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="pv-index-row group"
                onPointerEnter={(e) => e.pointerType === "mouse" && setHoverImg(item.image)}
                onPointerLeave={() => setHoverImg(undefined)}
                onPointerMove={(e) => {
                  const el = floater.current;
                  if (el) el.style.transform = `translate(${e.clientX + 24}px, ${e.clientY - 28}px)`;
                }}
              >
                <span className="pv-index-date">
                  {formatDate(item.date)}
                  <span className="md:hidden"> · {item.kind}</span>
                </span>
                <span className="pv-index-name">{item.title}</span>
                <span className="pv-index-kind">{item.kind}</span>
                <ArrowUpRight className="pv-index-arrow size-5" />
                {item.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.image} alt="" loading="lazy" className="pv-index-thumb" />
                )}
              </a>
            </li>
          ))}
        </ol>
        {shown.length === 0 && <p className="pv-muted py-6">Nothing here yet.</p>}
      </section>

      {/* Photo that follows the cursor over a row (mouse only). */}
      <div ref={floater} className="pv-floater" aria-hidden>
        {hoverImg && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={hoverImg} alt="" />
        )}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ 5 · stories wall */

function StoriesWall({
  featured,
  photos,
  timeline,
  notice,
}: {
  featured: Featured;
  photos: Polaroid[];
  timeline: TimelineItem[];
  notice: Post | null;
}) {
  const [filter, setFilter] = useState<"all" | Side>("all");
  const birthday = useSyncExternalStore(noop, birthdaySnapshot, () => null);
  const [days] = birthday?.split("|") ?? [];
  const items = (filter === "all" ? timeline.filter((i) => i.href !== featured?.url) : timeline.filter((i) => i.side === filter)).slice(0, 40);
  const cover = (id: "all" | Side) =>
    id === "all" ? photos[0]?.imageUrl : timeline.find((i) => i.side === id && i.image)?.image;

  return (
    <>
      <header className="pv-container flex items-center justify-between gap-3 py-5">
        <span className="pv-wordmark">
          elisia<span>stories</span>
        </span>
        <ThemePicker />
      </header>

      <div className="pv-container">
        <p className="pv-muted text-sm">
          hi elforts! {days ? `· ${days} days to bunny's birthday` : ""} {notice ? `· ${notice.title}` : ""}
        </p>

        {/* Story circles double as filters. */}
        <div className="pv-rings" role="group" aria-label="Show">
          {SIDES.map((s) => {
            const img = cover(s.id);
            return (
              <button key={s.id} type="button" aria-pressed={filter === s.id} onClick={() => setFilter(s.id)} className="pv-ring">
                <span className="pv-ring-circle">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" />
                  ) : (
                    <span className="pv-display text-xl">{s.label[0]}</span>
                  )}
                </span>
                <span className="text-xs font-medium">{s.label}</span>
              </button>
            );
          })}
        </div>

        <div className="pv-wall">
          {filter === "all" && featured && (
            <div className="pv-wall-card">
              <FeaturedVideo
                featured={featured}
                className="pv-screen aspect-[9/14]"
                shade="bg-gradient-to-t from-black/70 via-transparent to-black/20"
              >
                <div className="w-full p-4 pb-20 text-white">
                  <p className="text-[11px] font-bold tracking-[0.16em] text-white/75 uppercase">featured clip</p>
                  <p className="pv-display mt-1 text-xl leading-tight">{featured.title}</p>
                </div>
              </FeaturedVideo>
            </div>
          )}
          {items.map((item) =>
            item.image ? (
              <a key={item.id} href={item.href} target="_blank" rel="noopener noreferrer" className="pv-wall-card group block">
                <span className="relative block overflow-hidden rounded-(--pv-card-radius)">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.image} alt="" loading="lazy" className="w-full transition duration-500 group-hover:scale-[1.03]" />
                  <span className="pc-tag">{item.kind}</span>
                </span>
                <span className="mt-2 block px-1">
                  <span className="line-clamp-2 text-sm font-medium">{item.title}</span>
                  <span className="pv-muted text-xs">{formatDate(item.date)}</span>
                </span>
              </a>
            ) : (
              <a key={item.id} href={item.href} target="_blank" rel="noopener noreferrer" className="pv-wall-card pv-tile block p-4 hover:border-(--pv-accent)">
                <span className="pv-kind text-xs">{item.kind}</span>
                <span className="pv-display mt-2 block text-xl leading-snug">{item.title}</span>
                <span className="pv-muted mt-3 block text-xs">{formatDate(item.date)}</span>
              </a>
            ),
          )}
        </div>
        {items.length === 0 && <p className="pv-muted py-6">Nothing here yet.</p>}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ 6 · calendar */

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const shiftMonth = (ym: string, d: number) => {
  const [y, m] = ym.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + d, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
};

function CalendarLayout({ featured, timeline }: { featured: Featured; timeline: TimelineItem[] }) {
  const latest = timeline[0]?.date.slice(0, 10) ?? "2026-01-01";
  const [month, setMonth] = useState(latest.slice(0, 7));
  const [day, setDay] = useState<string | null>(latest);
  const today = useSyncExternalStore(noop, todaySnapshot, () => null);
  const birthday = useSyncExternalStore(noop, birthdaySnapshot, () => null);
  const [days] = birthday?.split("|") ?? [];

  const byDay = new Map<string, TimelineItem[]>();
  for (const i of timeline) {
    const k = i.date.slice(0, 10);
    byDay.set(k, [...(byDay.get(k) ?? []), i]);
  }
  const monthCounts = new Map<string, number>();
  for (const i of timeline) monthCounts.set(i.date.slice(0, 7), (monthCounts.get(i.date.slice(0, 7)) ?? 0) + 1);

  const [y, m] = month.split("-").map(Number);
  const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, d) => d + 1)] as (number | null)[];
  const todayKey = today ? `${today.split("|")[1]}-${today.split("|")[0]}` : null;
  const selected = day && day.startsWith(month) ? byDay.get(day) ?? [] : timeline.filter((i) => i.date.startsWith(month));

  const go = (d: number) => {
    setMonth((cur) => shiftMonth(cur, d));
    setDay(null);
  };

  return (
    <>
      <header className="pv-container flex items-center justify-between gap-3 py-5">
        <span className="pv-wordmark">
          elisia<span>calendar</span>
        </span>
        <ThemePicker />
      </header>

      <div className="pv-container grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-label="Calendar" className="min-w-0">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="pv-kicker">{days ? `${days} days to her birthday` : "her birthday · April 18"}</p>
              <h1 className="pv-display mt-1 text-5xl sm:text-6xl">
                {MONTHS[m - 1]} <span className="pv-muted">{y}</span>
              </h1>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => go(-1)} aria-label="Previous month" className="pv-round-line">
                <ChevronLeft className="size-5" />
              </button>
              <button type="button" onClick={() => go(1)} aria-label="Next month" className="pv-round-line">
                <ChevronRight className="size-5" />
              </button>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-7 gap-1.5 text-center sm:gap-2">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <span key={d} className="pv-muted pb-1 text-xs">
                {d}
              </span>
            ))}
            {cells.map((d, idx) => {
              if (d === null) return <span key={`b${idx}`} />;
              const key = `${month}-${String(d).padStart(2, "0")}`;
              const items = byDay.get(key) ?? [];
              const img = items.find((i) => i.image)?.image;
              const isBirthday = m === 4 && d === 18;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDay(key)}
                  aria-pressed={day === key}
                  aria-label={`${MONTHS[m - 1]} ${d}${items.length ? `, ${items.length} entries` : ""}${isBirthday ? ", her birthday" : ""}`}
                  className={`pv-day ${items.length ? "has" : ""} ${key === todayKey ? "today" : ""}`}
                >
                  {img && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" loading="lazy" />
                  )}
                  <span className="pv-day-num">{d}</span>
                  {items.length > 1 && <span className="pv-day-count">{items.length}</span>}
                  {isBirthday && <CalendarHeart className="pv-day-bday size-4" />}
                </button>
              );
            })}
          </div>

          <div className="pv-rail mt-6 !gap-2 !pb-2" aria-label="Months with entries">
            {[...monthCounts.entries()].map(([k, n]) => {
              const [yy, mm] = k.split("-").map(Number);
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={month === k}
                  onClick={() => {
                    setMonth(k);
                    setDay(null);
                  }}
                  className="pv-chip shrink-0"
                >
                  {MONTHS[mm - 1].slice(0, 3)} {yy} · {n}
                </button>
              );
            })}
          </div>
        </section>

        <aside className="min-w-0 lg:sticky lg:top-6 lg:self-start">
          <FeaturedVideo featured={featured} className="pv-screen aspect-video" shade="bg-gradient-to-t from-black/60 via-transparent to-transparent">
            <div className="w-full p-4 pr-40 text-white">
              <p className="line-clamp-1 text-sm font-semibold">{featured?.title}</p>
            </div>
          </FeaturedVideo>
          <h2 className="pv-display mt-6 mb-3 text-2xl">
            {day && day.startsWith(month)
              ? formatDate(day)
              : `All of ${MONTHS[m - 1]}`}
          </h2>
          <LatestList items={selected} className="grid gap-2" />
        </aside>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ 7 · deck */

type DeckCard = { id: string; featured?: boolean; title: string; kind: string; date: string; href?: string; image?: string };

function DeckLayout({ featured, timeline }: { featured: Featured; timeline: TimelineItem[] }) {
  const cards: DeckCard[] = [
    ...(featured ? [{ id: "featured", featured: true, title: featured.title, kind: "Featured clip", date: featured.date, href: featured.url, image: featured.image }] : []),
    ...timeline.filter((i) => i.image && i.href !== featured?.url).slice(0, 30),
  ];
  const [i, setI] = useState(0);
  const touchX = useRef<number | null>(null);
  const card = cards[i];
  const step = (d: number) => setI((cur) => (cur + d + cards.length) % cards.length);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setI((cur) => (cur + 1) % cards.length);
      if (e.key === "ArrowLeft") setI((cur) => (cur - 1 + cards.length) % cards.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cards.length]);

  if (!card) return null;

  return (
    <>
      <header className="pv-container flex items-center justify-between gap-3 py-5">
        <span className="pv-wordmark">
          elisia<span>deck</span>
        </span>
        <ThemePicker />
      </header>

      <div className="pv-container grid items-center gap-10 pt-2 lg:min-h-[calc(100dvh-12rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        {/* The stack: the front card plus two peeking behind it. */}
        <div
          className="relative mx-auto aspect-[3/4] w-full max-w-sm lg:order-2"
          onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchX.current === null) return;
            const dx = e.changedTouches[0].clientX - touchX.current;
            if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
            touchX.current = null;
          }}
        >
          {[2, 1].map((depth) => {
            const c = cards[(i + depth) % cards.length];
            if (!c || cards.length <= depth) return null;
            return (
              <div key={`${c.id}-${depth}`} className="pv-deck-card" data-depth={depth} aria-hidden>
                {c.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.image} alt="" />
                )}
              </div>
            );
          })}
          <div key={card.id} className="pv-deck-card pv-deck-front" data-depth={0}>
            {card.featured ? (
              <FeaturedVideo featured={featured} className="h-full" shade="bg-gradient-to-t from-black/50 via-transparent to-transparent">
                <span />
              </FeaturedVideo>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              card.image && <img src={card.image} alt={card.title} />
            )}
          </div>
        </div>

        <div className="lg:order-1">
          <p className="pv-kicker">
            card {i + 1} of {cards.length} · {card.kind}
          </p>
          <h1 className="pv-display mt-2 text-4xl sm:text-6xl">{card.title}</h1>
          <p className="pv-muted mt-3">{formatDate(card.date)}</p>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => step(-1)} aria-label="Previous card" className="pv-round-line">
              <ChevronLeft className="size-5" />
            </button>
            <button type="button" onClick={() => step(1)} aria-label="Next card" className="pv-round-line">
              <ChevronRight className="size-5" />
            </button>
            {card.href && (
              <a href={card.href} target="_blank" rel="noopener noreferrer" className="pv-link ml-2">
                Open <ArrowUpRight className="size-4" />
              </a>
            )}
          </div>
          <p className="pv-muted mt-4 text-xs">Swipe the card, or use the arrow keys.</p>
        </div>
      </div>

      {/* Jump anywhere in the deck. */}
      <div className="pv-container pt-10">
        <div className="pv-rail !gap-2" aria-label="All cards">
          {cards.map((c, idx) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setI(idx)}
              aria-label={c.title}
              aria-current={idx === i}
              className="pv-deck-thumb"
            >
              {c.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.image} alt="" loading="lazy" />
              )}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ 8 · chat */

function ChatLayout({
  featured,
  photos,
  timeline,
  notice,
}: {
  featured: Featured;
  photos: Polaroid[];
  timeline: TimelineItem[];
  notice: Post | null;
}) {
  const [filter, setFilter] = useState<"all" | Side>("all");
  const birthday = useSyncExternalStore(noop, birthdaySnapshot, () => null);
  const [days] = birthday?.split("|") ?? [];
  // Newest first in the DOM; the column-reverse list shows newest at the bottom
  // and starts scrolled there, like a real chat.
  const msgs = (filter === "all" ? timeline : timeline.filter((i) => i.side === filter)).slice(0, 40);
  const avatar = photos[0]?.imageUrl;

  return (
    <div className="pv-container max-w-2xl pt-3">
      <div className="pv-tile flex h-[calc(100dvh-11.5rem)] flex-col overflow-hidden sm:h-[calc(100dvh-9.5rem)]">
        <div className="flex items-center gap-3 border-b border-(--pv-line) p-3">
          {avatar && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" className="size-11 rounded-full object-cover" />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Elisia</p>
            <p className="pv-muted truncate text-xs">
              elysian fortress archive{days ? ` · ${days} days to her birthday` : ""}
            </p>
          </div>
          <ThemePicker />
        </div>
        {notice && (
          <p className="pv-muted border-b border-(--pv-line) px-4 py-2 text-xs">
            <span className="pv-kind">pinned</span> · {notice.title}
          </p>
        )}

        <ol className="flex flex-1 flex-col-reverse gap-3 overflow-y-auto p-4">
          {msgs.flatMap((m, idx) => {
            const mine = m.side === "elfort" || m.side === "press";
            const isFeatured = featured && m.href === featured.url;
            const bubble = (
              <li key={m.id} className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}>
                {!mine &&
                  (avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={avatar} alt="" className="size-7 shrink-0 rounded-full object-cover" />
                  ) : (
                    <span className="size-7" />
                  ))}
                <div className={`pv-bubble ${mine ? "mine" : ""}`}>
                  <p className="pv-bubble-from">{mine ? (m.side === "press" ? "press clipping" : "ELFORT mods") : `Elisia · ${m.kind}`}</p>
                  {isFeatured ? (
                    <FeaturedVideo featured={featured} className="pv-screen my-1.5 aspect-video w-[min(70vw,22rem)]" shade="">
                      <span />
                    </FeaturedVideo>
                  ) : (
                    m.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={m.image} alt="" loading="lazy" className="my-1.5 max-h-72 w-auto max-w-[min(60vw,16rem)] rounded-xl object-cover" />
                    )
                  )}
                  <a href={m.href} target="_blank" rel="noopener noreferrer" className="block text-sm hover:underline">
                    {m.title}
                  </a>
                </div>
              </li>
            );
            const next = msgs[idx + 1];
            const sep =
              !next || next.date.slice(0, 10) !== m.date.slice(0, 10) ? (
                <li key={`d-${m.id}`} className="pv-muted my-1 text-center text-[11px] font-medium">
                  {formatDate(m.date)}
                </li>
              ) : null;
            return sep ? [bubble, sep] : [bubble];
          })}
        </ol>

        {/* Where a reply box would be: quick filters. */}
        <div className="flex gap-2 overflow-x-auto border-t border-(--pv-line) p-3 [scrollbar-width:none]" role="group" aria-label="Show">
          {SIDES.filter((s) => s.id !== "press").map((s) => (
            <button key={s.id} type="button" aria-pressed={filter === s.id} onClick={() => setFilter(s.id)} className="pv-chip shrink-0">
              {s.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function LatestList({ items, className = "grid gap-2 sm:grid-cols-2" }: { items: TimelineItem[]; className?: string }) {
  if (!items.length) return <p className="pv-muted text-sm">Nothing here yet.</p>;
  return (
    <ul className={className}>
      {items.map((item) => (
        <li key={item.id}>
          <a href={item.href} target="_blank" rel="noopener noreferrer" className="pv-tile group flex-row items-center gap-3 p-3">
            {item.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.image} alt="" loading="lazy" className="pv-thumb" />
            ) : (
              <span className="pv-thumb grid place-items-center bg-(--pv-tile-2)">♡</span>
            )}
            <span className="min-w-0">
              <span className="pv-muted block text-xs">
                {formatDate(item.date)} · <span className="pv-kind">{item.kind}</span>
              </span>
              <span className="line-clamp-2 text-sm font-medium group-hover:underline">{item.title}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ bits */

function SectionTitle({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div className="mb-6">
      <p className="pv-kicker">{kicker}</p>
      <h2 className="pv-display mt-1 text-5xl sm:text-6xl">{title}</h2>
    </div>
  );
}

function LookSwitcher({ look }: { look: Look }) {
  const current = LOOKS.find((l) => l.id === look)!;
  return (
    <div className="pv-switcher fixed inset-x-0 bottom-3 z-40 mx-auto w-[min(96vw,52rem)] rounded-2xl p-2 shadow-2xl">
      <div className="grid grid-cols-4 gap-1 sm:grid-cols-8" role="radiogroup" aria-label="Design look">
        {LOOKS.map((l) => (
          <button
            key={l.id}
            type="button"
            role="radio"
            aria-checked={look === l.id}
            onClick={() => writeLook(l.id)}
            className="rounded-xl px-1 py-2 text-[11px] leading-tight font-semibold sm:text-sm"
          >
            {l.name}
          </button>
        ))}
      </div>
      <p className="mt-1 px-2 text-center text-[11px] opacity-70">
        preview · {current.hint} ·{" "}
        <Link href="/" className="underline">
          live site
        </Link>
      </p>
    </div>
  );
}
