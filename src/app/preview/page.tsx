import type { Metadata } from "next";
import { Bricolage_Grotesque, Fredoka, Instrument_Serif, Inter_Tight } from "next/font/google";
import { getFeaturedMedia, getFeed, getMedia, getPolaroids, getPosts, getPress, getProfile } from "@/lib/data";
import { PreviewShell, type TimelineItem } from "./preview-shell";
import "./preview.css";

// Redesign preview: the same real content in three looks, so the direction
// can be judged on a phone before the live site changes. Not linked from the
// site and kept out of search engines.

export const metadata: Metadata = {
  title: "Redesign preview",
  robots: { index: false, follow: false },
};

const editorial = Instrument_Serif({ variable: "--pv-editorial", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });
const sans = Inter_Tight({ variable: "--pv-sans", subsets: ["latin"] });
const soft = Fredoka({ variable: "--pv-soft", subsets: ["latin"] });
const stage = Bricolage_Grotesque({ variable: "--pv-stage", subsets: ["latin"] });

const ON_STAGE = new Set(["mv", "performance", "live", "fancam"]);

export default async function PreviewPage() {
  const [featured, media, polaroids, posts, press, feed, profile] = await Promise.all([
    getFeaturedMedia(),
    getMedia(),
    getPolaroids(),
    getPosts(),
    getPress(),
    getFeed(),
    getProfile(),
  ]);

  // One dated line for everything: the core of the "timeline" idea.
  const timeline: TimelineItem[] = [
    ...media.map((m) => ({
      id: `m-${m.id}`,
      kind: "Clip",
      side: ON_STAGE.has(m.category) ? ("stage" as const) : ("off" as const),
      title: m.title,
      date: m.date,
      href: m.url,
      image: m.youtubeId ? `https://i.ytimg.com/vi/${m.youtubeId}/hqdefault.jpg` : undefined,
    })),
    ...polaroids.map((p) => ({
      id: `p-${p.id}`,
      kind: "Photo",
      side: "off" as const,
      title: p.caption,
      date: p.date,
      href: p.creditUrl,
      image: p.imageUrl,
    })),
    ...feed.map((f) => ({
      id: `f-${f.id}`,
      kind: f.platform === "tiktok" ? "TikTok" : f.platform === "instagram" ? "Instagram" : "Post",
      side: "off" as const,
      title: f.caption || "New post",
      date: f.date,
      href: f.url,
      image: f.thumbUrl,
    })),
    ...press.map((p) => ({
      id: `r-${p.id}`,
      kind: "Press",
      side: "press" as const,
      title: p.headline,
      date: p.date,
      href: p.url,
    })),
    ...posts.map((p) => ({
      id: `n-${p.id}`,
      kind: "ELFORT",
      side: "elfort" as const,
      title: p.title,
      date: p.date,
      href: p.link,
    })),
  ]
    .filter((i) => i.date)
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className={`${editorial.variable} ${sans.variable} ${soft.variable} ${stage.variable}`}>
      <PreviewShell
        featured={
          featured
            ? {
                title: featured.title,
                url: featured.url,
                date: featured.date,
                category: featured.category,
                youtubeId: featured.youtubeId,
                image: featured.youtubeId ? `https://i.ytimg.com/vi/${featured.youtubeId}/maxresdefault.jpg` : undefined,
              }
            : null
        }
        photos={polaroids}
        timeline={timeline}
        profile={profile}
        notice={posts.find((p) => p.pinned) ?? posts[0] ?? null}
        counts={{ clips: media.length, photos: polaroids.length, posts: feed.length, press: press.length }}
      />
    </div>
  );
}
