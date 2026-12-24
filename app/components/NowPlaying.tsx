"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { SiYoutubemusic } from "react-icons/si";

const FIREBASE_URL =
  "https://yt-music-tracker-67834-default-rtdb.asia-southeast1.firebasedatabase.app/live_music.json";
const POLL_MS = 15_000;

interface LiveMusicData {
  title?: string;
  artist?: string;
  albumArt?: string;
  albumColor?: string;
  isPlaying?: boolean;
  url?: string;
  videoId?: string;
}

function parseArgb(hex?: string): { r: number; g: number; b: number } | null {
  if (!hex) return null;

  const clean = hex.replace(/^#/, "");
  const offset = clean.length === 8 ? 2 : clean.length === 6 ? 0 : -1;
  if (offset < 0) return null;

  const r = Number.parseInt(clean.slice(offset, offset + 2), 16);
  const g = Number.parseInt(clean.slice(offset + 2, offset + 4), 16);
  const b = Number.parseInt(clean.slice(offset + 4, offset + 6), 16);
  if ([r, g, b].some((channel) => Number.isNaN(channel))) return null;

  return { r, g, b };
}

export default function NowPlaying() {
  const [data, setData] = useState<LiveMusicData | null>(null);

  useEffect(() => {
    let active = true;
    let isRefreshing = false;
    const controller = new AbortController();

    async function refresh() {
      if (isRefreshing) return;
      isRefreshing = true;

      try {
        const response = await fetch(FIREBASE_URL, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) return;

        const json: LiveMusicData | null = await response.json();
        if (active && json && (json.title || json.artist)) {
          setData(json);
        }
      } catch {
        // Keep the header clean when the tracker is unavailable.
      } finally {
        isRefreshing = false;
      }
    }

    void refresh();
    const intervalId = window.setInterval(() => void refresh(), POLL_MS);

    return () => {
      active = false;
      controller.abort();
      window.clearInterval(intervalId);
    };
  }, []);

  if (!data) return null;

  const title = data.title || "Untitled";
  const artist = data.artist || "Unknown artist";
  const isPlaying = Boolean(data.isPlaying);
  const rgb = parseArgb(data.albumColor) ?? { r: 31, g: 122, b: 140 };
  const tintBg = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.14)`;
  const dotColor = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
  const albumArt = data.albumArt?.startsWith("http") ? data.albumArt : undefined;

  const query = [data.title, data.artist].filter(Boolean).join(" ");
  const ytMusicUrl = data.url?.startsWith("http")
    ? data.url
    : data.videoId
    ? `https://music.youtube.com/watch?v=${encodeURIComponent(data.videoId)}`
    : `https://music.youtube.com/search?q=${encodeURIComponent(query || title)}`;

  return (
    <div className="w-full relative z-20">
      {/* Mobile card (< sm) */}
      <a
        href={ytMusicUrl}
        target="_blank"
        rel="noopener noreferrer"
        style={{ backgroundColor: tintBg }}
        className="sm:hidden group flex items-center gap-3 p-2 rounded-2xl backdrop-blur-md border border-black/10 dark:border-white/10 hover:border-black/25 dark:hover:border-white/25 shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-[border-color,transform] duration-150 active:scale-[0.98]"
      >
        <div className="size-14 rounded-xl overflow-hidden relative shrink-0 border border-black/10 dark:border-white/10 bg-neutral-200 dark:bg-neutral-800 flex items-center justify-center">
          {albumArt ? (
            <Image
              src={albumArt}
              alt={`${title} album art`}
              fill
              sizes="56px"
              className="object-cover group-hover:scale-105 transition-transform duration-300 ease-out"
              unoptimized
            />
          ) : (
            <SiYoutubemusic className="size-5 text-neutral-500" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 mb-0.5">
            <span
              style={{ backgroundColor: dotColor }}
              className={`size-1.5 rounded-full shrink-0 ${
                isPlaying ? "animate-pulse" : "opacity-60"
              }`}
            />
            <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              {isPlaying ? "Listening to" : "Last played"}
            </span>
          </div>
          <p className="font-semibold text-sm text-black dark:text-white truncate leading-tight">
            {title}
          </p>
          <p className="text-xs text-neutral-600 dark:text-neutral-400 truncate mt-0.5">
            {artist}
          </p>
        </div>

        <ArrowUpRight className="size-4 stroke-[2.5] text-black/40 dark:text-white/40 shrink-0 mr-1" />
      </a>

      {/* Desktop pill (sm+) */}
      <a
        href={ytMusicUrl}
        target="_blank"
        rel="noopener noreferrer"
        style={{ backgroundColor: tintBg }}
        className="hidden sm:flex group relative items-center gap-2.5 w-full px-2.5 py-0.5 rounded-xl backdrop-blur-md border border-black/10 dark:border-white/10 hover:border-black/25 dark:hover:border-white/25 shadow-[0_2px_10px_rgba(0,0,0,0.02)] transition-[border-color,transform] duration-150 active:scale-[0.98]"
      >
        <SiYoutubemusic className="size-4 shrink-0 text-black/70 dark:text-white/70" />
        <span className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400 shrink-0">
          {isPlaying ? "listening to" : "last played"}
        </span>

        {albumArt && (
          <div className="size-8 rounded-md overflow-hidden relative shrink-0 border border-black/10 dark:border-white/15">
            <Image
              src={albumArt}
              alt={`${title} album art`}
              fill
              sizes="32px"
              className="object-cover group-hover:scale-105 transition-transform duration-300 ease-out"
              unoptimized
            />
          </div>
        )}

        <span className="text-xs font-medium text-black dark:text-white truncate flex-1">
          {title}{" "}
          <span className="text-neutral-500 dark:text-neutral-400 font-normal">
            by {artist}
          </span>
        </span>

        <ArrowUpRight className="size-3.5 stroke-[2.5] text-black/50 dark:text-white/50 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 group-hover:text-black dark:group-hover:text-white transition-[opacity,transform,color] duration-150 shrink-0" />

        {/* Floating Album Art Preview on Hover */}
        {albumArt && (
          <div className="absolute right-[calc(100%+24px)] xl:right-[calc(100%+32px)] top-1/2 -translate-y-1/2 hidden xl:block z-50 opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-[opacity,transform] duration-200 ease-out origin-top-left pointer-events-none">
            <div className="size-36 rounded-2xl overflow-hidden relative border border-black/10 dark:border-white/10 shadow-[0_20px_40px_rgba(0,0,0,0.14)] dark:shadow-[0_20px_40px_rgba(0,0,0,0.45)] bg-neutral-100 dark:bg-neutral-800">
              <Image
                src={albumArt}
                alt={`${title} album art preview`}
                fill
                sizes="144px"
                className="object-cover"
                unoptimized
              />
            </div>
          </div>
        )}
      </a>
    </div>
  );
}