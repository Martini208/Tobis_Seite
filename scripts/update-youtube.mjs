import fs from "node:fs";

const CHANNEL_ID = "UCyM7uZhgIKugvQH7dXReK-A";
const FEED_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`;
const NG_FILE = "ng-posts.json";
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

function loadExtraPosts(filePath) {
  try {
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn(`Hinweis: ${filePath} konnte nicht gelesen werden:`, err.message);
    return [];
  }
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

const ngPosts = loadExtraPosts(NG_FILE);

const mergedPosts = [...ytPosts, ...ngPosts].sort((a, b) =>
  String(b.date || "").localeCompare(String(a.date || ""))
);

fs.writeFileSync(OUTPUT_FILE, JSON.stringify(mergedPosts, null, 2) + "\n", "utf8");
console.log(`Erfolgreich ${mergedPosts.length} Posts (${ytPosts.length} YouTube, ${ngPosts.length} Newgrounds) in ${OUTPUT_FILE} geschrieben.`);
