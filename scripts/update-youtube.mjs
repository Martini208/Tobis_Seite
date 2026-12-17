import fs from "node:fs";

const CHANNEL_ID = "UCyM7uZhgIKugvQH7dXReK-A";
const FEED_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`;
const OUTPUT_FILE = "posts.json";

function decodeXml(str = "") {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function extractTag(block, tagName) {
  const match = block.match(new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)</${tagName}>`, "i"));
  return match ? decodeXml(match[1].trim()) : "";
}

function extractLink(block) {
  const match = block.match(/<link[^>]*href="([^"]+)"[^>]*>/i);
  return match ? decodeXml(match[1].trim()) : "";
}

const res = await fetch(FEED_URL);
if (!res.ok) {
  throw new Error(`YouTube Feed Fehler: HTTP ${res.status}`);
}
const xml = await res.text();

const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)].map((m) => m[1]);

const ytPosts = entries.slice(0, 12).map((entry, index) => {
  const videoId = extractTag(entry, "yt:videoId");
  const title = extractTag(entry, "title");
  const published = extractTag(entry, "published");
  const url = extractLink(entry) || (videoId ? `https://www.youtube.com/watch?v=${videoId}` : "");
  const image = videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : "";
  const dateStr = published ? published.slice(0, 10) : "";

  return {
    id: `yt-${videoId || index}`,
    platform: "YouTube",
    handle: "Toby H.",
    date: dateStr,
    title,
    text: "",
    image,
    url
  };
});

// Bestehende Nicht-YouTube-Posts (z. B. Instagram / Twitter / Newgrounds) behalten, falls vorhanden
let existingOtherPosts = [];
if (fs.existsSync(OUTPUT_FILE)) {
  try {
    const current = JSON.parse(fs.readFileSync(OUTPUT_FILE, "utf8"));
    if (Array.isArray(current)) {
      existingOtherPosts = current.filter((p) => p.platform !== "YouTube");
    }
  } catch (_) {}
}

const merged = [...ytPosts, ...existingOtherPosts];
fs.writeFileSync(OUTPUT_FILE, JSON.stringify(merged, null, 2) + "\n", "utf8");
console.log(`${ytPosts.length} YouTube-Beiträge in ${OUTPUT_FILE} geschrieben.`);
