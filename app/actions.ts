import { XMLParser } from "fast-xml-parser";
import { Item } from "@/types"; // Adjust import path if necessary

function formatStars(rating?: string | number): string {
  const num = Number(rating);
  if (!num || Number.isNaN(num)) return "";

  return "★".repeat(Math.floor(num)) + (num % 1 >= 0.5 ? "½" : "");
}

function extractReview(rawHtml: string): string {
  const withoutSpoilerNotice = rawHtml.replace(
    /<p\b[^>]*>\s*<em\b[^>]*>[\s\S]*?contain spoilers[\s\S]*?<\/em>\s*<\/p>/i,
    "",
  );
  const withoutPoster = withoutSpoilerNotice
    .replace(/<p\b[^>]*>\s*<img\b[^>]*>\s*<\/p>/gi, "")
    .replace(/<img\b[^>]*>/gi, "");
  const text = withoutPoster
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/p\s*>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code: string) =>
      String.fromCodePoint(parseInt(code, 16)),
    )
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;|&#039;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  return text.length > 150 ? `${text.slice(0, 150).trimEnd()}…` : text;
}

export async function getLatestMovies(): Promise<Item[]> {
  try {
    const response = await fetch("https://letterboxd.com/himanshubalani/rss/");

    const xmlText = await response.text();

    const parser = new XMLParser({ ignoreAttributes: false });
    const result = parser.parse(xmlText);

    const items = result.rss?.channel?.item || [];

    // Sort by watched date descending
    const sortedItems = [...items].sort(
      (a: any, b: any) =>
        Date.parse(b["letterboxd:watchedDate"]) -
        Date.parse(a["letterboxd:watchedDate"])
    );

    // Slice first 4 and map to our internal Item type
    return sortedItems.slice(0, 4).map((item: any) => {
      let poster = "";
      // Extract poster <img> src from HTML description
      if (item.description) {
        const match = item.description.match(/src="([^"]+)"/);
        if (match) poster = match[1];
      }

      const guid = typeof item.guid === "string"
        ? item.guid
        : item.guid?.["#text"] ?? item.guid?.["@_isPermaLink"] ?? item.link;

      return {
        id: String(guid),
        title: item["letterboxd:filmTitle"],
        url: item.link,
        image: poster,
        type: "MOVIES",
        rating: formatStars(item["letterboxd:memberRating"]),
        description: extractReview(String(item.description ?? "")),
        createdAt: item["letterboxd:watchedDate"],
      };
    });
  } catch (error) {
    console.error("Failed to fetch Letterboxd movies:", error);
    return [];
  }
}