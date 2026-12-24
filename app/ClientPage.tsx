// app/ClientPage.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import rawData from "../data/collections.json";
import { UserData, Item } from "../types";
import { TYPE_THEME } from "../lib/utils";
import { useTheme } from "../hooks/useTheme";

import Header from "./components/Header";
import SearchFilters from "./components/SearchFilters";
import { BookCard, ListItem, MovieCard, LetterboxdProfileCard } from "./components/Cards";
import Footer from "./components/Footer";

const data: UserData = rawData as unknown as UserData;
const LETTERBOXD_PROXY_URL = process.env.NEXT_PUBLIC_LETTERBOXD_PROXY_URL;

function formatStars(rating?: string): string {
  const num = Number(rating);
  if (!num || Number.isNaN(num)) return "";

  const full = Math.floor(num);
  const half = num % 1 >= 0.5 ? "½" : "";
  return "★".repeat(full) + half;
}

function extractReview(rawHtml: string): string {
  const doc = new DOMParser().parseFromString(rawHtml, "text/html");

  const firstEm = doc.querySelector("p > em");
  if (firstEm?.textContent?.toLowerCase().includes("contain spoilers")) {
    firstEm.parentElement?.remove();
  }

  doc.querySelectorAll("img").forEach((img) => {
    const paragraph = img.closest("p");
    if (paragraph && paragraph.textContent?.trim() === "") paragraph.remove();
    else img.remove();
  });

  const clean = (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return "";

  return clean.length > 150 ? clean.slice(0, 150).trimEnd() + "…" : clean;
}

function parseLetterboxdXml(xmlText: string): Item[] {
  const doc = new DOMParser().parseFromString(xmlText, "text/xml");
  if (doc.querySelector("parsererror")) return [];

  const nodes = Array.from(doc.querySelectorAll("item"));

  return nodes
    .map((node) => {
      const watchedDate =
        node.getElementsByTagName("letterboxd:watchedDate")[0]?.textContent ?? "";
      const filmTitle =
        node.getElementsByTagName("letterboxd:filmTitle")[0]?.textContent ?? "";
      const memberRating =
        node.getElementsByTagName("letterboxd:memberRating")[0]?.textContent ?? "";
      const descriptionHtml = node.querySelector("description")?.textContent ?? "";
      const link = node.querySelector("link")?.textContent ?? "";
      const guid = node.querySelector("guid")?.textContent ?? link;
      const poster = descriptionHtml.match(/src="([^"]+)"/)?.[1] ?? "";

      return {
        id: guid,
        title: filmTitle,
        url: link,
        image: poster,
        type: "MOVIES",
        rating: formatStars(memberRating),
        description: extractReview(descriptionHtml),
        createdAt: watchedDate,
      };
    })
    .filter((item) => item.title)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 4);
}

export default function ClientPage({ initialMovies }: { initialMovies: Item[] }) {
  const { mounted, theme, toggleTheme } = useTheme();

  // State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<string>("ALL");
  
  // Track dynamic backgrounds
  const [pillBgLight, setPillBgLight] = useState(TYPE_THEME.ALL.bg.light);
  const [pillBgDark, setPillBgDark] = useState(TYPE_THEME.ALL.bg.dark);
  
  const [letterboxdMovies, setLetterboxdMovies] = useState<Item[]>(initialMovies);

  useEffect(() => {
    if (!LETTERBOXD_PROXY_URL) return;

    const controller = new AbortController();

    fetch(LETTERBOXD_PROXY_URL, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Letterboxd proxy returned ${res.status}`);
        return res.text();
      })
      .then((xml) => {
        const latest = parseLetterboxdXml(xml);
        if (latest.length > 0) setLetterboxdMovies(latest);
      })
      .catch(() => {
        // Keep the build-time `initialMovies` when the refresh fails.
      });

    return () => controller.abort();
  }, []);

  const handleFilterChange = (value: string) => {
    setSelectedFilter(value);
    // Smoothly update the background color using state (handled by CSS transition below)
    const activeTheme = TYPE_THEME[value] ?? TYPE_THEME.ALL;
    setPillBgLight(activeTheme.bg.light);
    setPillBgDark(activeTheme.bg.dark);
  };

  // Merge static JSON with dynamically fetched Letterboxd movies
  const allItems = useMemo(() => {
    const staticItems = data.collections.flatMap((col) => 
      col.items.map((item) => ({ ...item, collectionTitle: col.title, collectionType: col.type }))
    );
    
    // Structure our dynamically fetched movies to perfectly mimic a static collection
    const dynamicMovies = letterboxdMovies.map((movie) => ({
      ...movie,
      collectionTitle: "Letterboxd - Recent Activity",
      collectionType: "MOVIES",
    }));

    const combined = [...staticItems, ...dynamicMovies];
    const nonMovies = combined.filter((item) => item.collectionType !== "MOVIES");
    const movies = combined.filter((item) => item.collectionType === "MOVIES");

    return [...nonMovies, ...movies];
  }, [letterboxdMovies]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return allItems.filter((item) => {
      const matchesSearch = !q || item.title.toLowerCase().includes(q) || item.description?.toLowerCase().includes(q) || item.author?.toLowerCase().includes(q) || item.collectionTitle?.toLowerCase().includes(q);
      return matchesSearch && (selectedFilter === "ALL" || item.collectionType === selectedFilter);
    });
  }, [allItems, searchQuery, selectedFilter]);

  const groupedItems = useMemo(() => {
    const groups: Record<string, Item[]> = {};
    for (const item of filteredItems) {
      (groups[item.collectionTitle!] ??= []).push(item);
    }
    return groups;
  }, [filteredItems]);

  const filterOptions = [
    { label: "All", value: "ALL", count: allItems.length },
    { label: "Videos", value: "VIDEOS", count: allItems.filter(i => i.collectionType === "VIDEOS").length },
    { label: "Podcasts", value: "PODCASTS", count: allItems.filter(i => i.collectionType === "PODCASTS").length },
    { label: "Links", value: "LINKS", count: allItems.filter(i => i.collectionType === "LINKS").length },
    { label: "Books", value: "BOOKS", count: allItems.filter(i => i.collectionType === "BOOKS").length },
    { label: "Movies", value: "MOVIES", count: allItems.filter(i => i.collectionType === "MOVIES").length },
  ];

  const currentCanvasBg = mounted && theme === "dark" ? pillBgDark : pillBgLight;

  return (
    <>
      {/* Static Background that transitions cleanly */}
      <div 
        aria-hidden="true"
        className="fixed inset-0 z-[-1] pointer-events-none transition-colors duration-500 ease-in-out"
        style={{ backgroundColor: currentCanvasBg }}
      />

      <div className="min-h-screen bg-transparent text-[#111] dark:text-[#FAFAFA] transition-colors duration-200 font-sans antialiased selection:bg-[#FFDE59] selection:text-black dark:selection:text-black relative z-10">
        <div className="max-w-3xl mx-auto px-6 py-8 md:py-10">
          
          <Header user={data.user} mounted={mounted} theme={theme} toggleTheme={toggleTheme} />

          <p className="text-neutral-600 dark:text-neutral-400 text-sm leading-relaxed mb-6 max-w-lg text-pretty transition-colors duration-200">
            A curated space of books I&apos;ve read, must-watch tech videos, podcasts, and articles I&apos;ve written. Everything worth revisiting.
          </p>

          <SearchFilters 
            searchQuery={searchQuery} setSearchQuery={setSearchQuery} 
            selectedFilter={selectedFilter} handleFilterChange={handleFilterChange} 
            filterOptions={filterOptions} 
          />

          <main className="space-y-10">
            {Object.keys(groupedItems).length === 0 ? (
              <div className="text-center py-12 border border-black/10 dark:border-white/10 rounded-2xl bg-white/60 dark:bg-white/5 backdrop-blur-sm transition-colors duration-200">
                <p className="text-neutral-500 dark:text-neutral-400 font-mono text-sm">No items matching &ldquo;{searchQuery}&rdquo;</p>
              </div>
            ) : (
              Object.entries(groupedItems).map(([collectionTitle, items]) => {
                const isBooksSection = items.some(i => i.collectionType === "BOOKS");
                const isMoviesSection = items.some(i => i.collectionType === "MOVIES");

                return (
                  <section key={collectionTitle}>
                    <div className="flex items-center justify-between mb-4 pb-2 border-b border-black/10 dark:border-white/10 transition-colors duration-200">
                      <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-neutral-500 dark:text-neutral-400">{collectionTitle}</h2>
                      <span className="font-mono text-[11px] tabular-nums text-neutral-400 dark:text-neutral-500">{items.length}</span>
                    </div>

                    {isMoviesSection ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                        {items.map(item => <MovieCard key={item.id} item={item} />)}
                        
                        <LetterboxdProfileCard profileUrl="https://letterboxd.com/himanshubalani" />
                      </div>
                    ) : isBooksSection ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                        {items.map(item => <BookCard key={item.id} item={item} />)}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {items.map(item => <ListItem key={item.id} item={item} />)}
                      </div>
                    )}
                  </section>
                );
              })
            )}
          </main>

          <Footer />

        </div>
      </div>
    </>
  );
}