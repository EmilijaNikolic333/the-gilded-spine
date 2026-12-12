// Builds catalog.js from Project Gutenberg's own OPDS catalog feed.
// Run:  node scripts/build-catalog.js
// For each genre it takes the most downloaded English books, removes duplicates
// and writes ../catalog.js. Book details are cached in scripts/cache.json so reruns are quick.

const fs = require("fs");
const path = require("path");

const PER_GENRE = 24;
const BASE = "https://www.gutenberg.org";
// Order here = order on the bookcase. `claim` decides which genre gets a book first when it fits several.
const GENRES = [
  { key: "literature", name: "Classic Literature", query: "fiction", claim: 99 },
  { key: "romance", name: "Romance", query: "love stories", claim: 1 },
  { key: "adventure", name: "Adventure", query: "adventure", claim: 3 },
  { key: "mystery", name: "Mystery & Detective", query: "detective", claim: 2 },
  { key: "gothic", name: "Gothic & Horror", query: "horror", claim: 2 },
  { key: "scifi", name: "Science Fiction", query: "science fiction", claim: 1 },
  { key: "fantasy", name: "Fantasy & Fairy Tales", query: "fairy tales", claim: 2 },
  { key: "children", name: "Children's Classics", query: "juvenile fiction", claim: 4 },
  { key: "poetry", name: "Poetry", query: "poetry", claim: 1 },
  { key: "drama", name: "Plays & Drama", query: "drama", claim: 1 },
  { key: "philosophy", name: "Philosophy", query: "philosophy", claim: 1 },
  { key: "history", name: "History & Biography", query: "biography", claim: 2 },
];

// ---- ručno uređivanje kataloga ----
// izdanja-duplikati i knjige koje ne pripadaju žanru
const REMOVE = new Set([42671, 15, 41445, 42324, 43, 28885, 19033, 17396, 2199, 20, 41537, 2264, 1112, 52521, 11027, 19068,
  5314, 27200, 32571, 66688, 17860, 30120, 2488, 148, 15877, 10661, 48320, 1250, 14975, 3188, 42709, 80001, 79979, 57426,
  27827, 51143, 55822, 6761, 4085, 2160, 37106, 45839, 43936, 1170, 60979, 7213, 12116,
  9294, 60976, 3189, 72890, 62940, 11505, 1001, 26073, 31591, 70593]);
// knjiga -> tačan žanr
const MOVES = { 345: "gothic", 42: "gothic", 932: "gothic", 10007: "gothic", 6087: "gothic", 8492: "gothic", 174: "gothic",
  68283: "gothic", 84: "scifi", 55: "children", 11: "children", 16: "children", 236: "children", 1514: "drama",
  51356: "philosophy", 1974: "philosophy", 28: "fantasy", 2554: "literature", 7849: "literature", 5200: "literature",
  708: "fantasy", 54: "children", 501: "children", 1342: "romance", 1260: "romance", 768: "romance", 158: "romance", 1399: "romance", 2701: "adventure", 1184: "adventure" };
const AUTHOR_FIX = {
  "Emperor of Rome Marcus Aurelius": "Marcus Aurelius", "of Hippo Augustine": "Saint Augustine", "da Vinci Leonardo": "Leonardo da Vinci",
  "Emperor of Hindustan Babur": "Babur", "Emmuska Orczy Orczy": "Baroness Orczy", "George Gordon Byron Byron": "Lord Byron",
  "Edwin Abbott Abbott": "Edwin A. Abbott", "Mary Wollstonecraft Shelley": "Mary Shelley", "T. Smollett": "Tobias Smollett",
  "Miguel de Cervantes Saavedra": "Miguel de Cervantes", "Friedrich Wilhelm Nietzsche": "Friedrich Nietzsche",
  "Anton Pavlovich Chekhov": "Anton Chekhov", "H. C. Andersen": "Hans Christian Andersen", "Elizabeth Cleghorn Gaskell": "Elizabeth Gaskell",
  "Ann Ward Radcliffe": "Ann Radcliffe", "Empress of Russia Catherine II": "Catherine the Great", "Joseph Sheridan Le Fanu": "Sheridan Le Fanu", "da Vinci Leonardo": "Leonardo da Vinci", "Elizabeth Von Arnim": "Elizabeth von Arnim", "Benedictus de Spinoza": "Baruch Spinoza",
};
const YEARS_FIX = { "Homer": "c. 8th century BC", "Hesiod": "c. 700 BC", "Laozi": "c. 6th century BC" };
const normTitle = (t) => t.toLowerCase().replace(/^(the|a|an)\s+/, "").replace(/[^a-z0-9]+/g, " ").split(" ").slice(0, 5).join(" ").trim();

const OVERRIDES = JSON.parse(fs.readFileSync(path.join(__dirname, "descriptions.json"), "utf8"));
const CACHE_FILE = path.join(__dirname, "cache.json");
const cache = fs.existsSync(CACHE_FILE) ? JSON.parse(fs.readFileSync(CACHE_FILE, "utf8")) : {};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, tries = 3) {
  for (let i = 1; i <= tries; i++) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 45000);
      const res = await fetch(url, { signal: ctrl.signal, headers: { "User-Agent": "library-catalog-builder" } });
      clearTimeout(t);
      if (!res.ok) throw new Error("HTTP " + res.status);
      await sleep(350); // be gentle with gutenberg.org
      return await res.text();
    } catch (e) {
      if (i === tries) throw e;
      await sleep(2000 * i);
    }
  }
}

const decode = (s) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, " ").trim();

function parseSearch(xml) {
  return xml.split("<entry>").slice(1).map((e) => {
    const id = (e.match(/<id>https?:\/\/www\.gutenberg\.org\/ebooks\/(\d+)\.opds<\/id>/) || [])[1];
    return id ? { id: +id } : null;
  }).filter(Boolean);
}

function parseBook(xml) {
  const entry = xml.split("<entry>")[1] || "";
  const field = (name) => {
    const m = entry.match(new RegExp(`<p>\\s*${name}:\\s*([\\s\\S]*?)</p>`));
    return m ? decode(m[1]) : "";
  };
  const fields = (name) => [...entry.matchAll(new RegExp(`<p>\\s*${name}:\\s*([\\s\\S]*?)</p>`, "g"))].map((m) => decode(m[1]));
  return {
    title: decode((entry.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || ""),
    author: field("Author") || field("Creator") || field("Editor"),
    summary: field("Summary").replace(/\s*\(This is an automatically generated summary\.\)\s*$/i, ""),
    language: fields("Language").join(", "),
    category: field("Category"),
    downloads: +field("Downloads") || 0,
  };
}

// "Austen, Jane, 1775-1817" -> { name: "Jane Austen", years: "1775–1817" }
function parseAuthor(s) {
  if (!s) return { name: "Unknown", years: "" };
  const yearsM = s.match(/,\s*((?:\d{1,4}\??(?:\s*BCE?)?|\?)\s*-\s*(?:\d{1,4}\??(?:\s*BCE?)?|\?)?|\d{1,4}\??\s*BCE?\s*-.*|active.*)$/i);
  let years = yearsM ? yearsM[1].replace(/\s*-\s*/, "–").trim() : "";
  let rest = yearsM ? s.slice(0, yearsM.index) : s;
  rest = rest.replace(/\s*\[.*?\]/g, "").replace(/\s*\(.*?\)/g, "");
  const [last, first] = rest.split(/,\s*/);
  return { name: first ? `${first} ${last}`.trim() : last.trim(), years };
}

const shortTitle = (t) => {
  let s = t.split(/[:;]|, or,? /i)[0].trim();
  if (s.length > 34) s = s.split(/[,—(]/)[0].trim();
  return s;
};
const SKIP = /\b(index|complete works|works of|volume [ivx\d]|vol\.? ?[ivx\d]|part [ivx\d]|\bbook [ivx\d]+\b|letters of|collected|anthology|magazine|journal|no\. ?\d)/i;

(async () => {
  // 1) candidate ids per genre (sorted by downloads)
  const candidates = {};
  for (const g of GENRES) {
    process.stdout.write(`→ ${g.name}: `);
    let ids = [];
    for (const start of [1, 26, 51]) {
      const xml = await get(`${BASE}/ebooks/search.opds/?query=${encodeURIComponent(g.query)}&sort_order=downloads&start_index=${start}`);
      ids = ids.concat(parseSearch(xml).map((x) => x.id));
    }
    candidates[g.key] = [...new Set(ids)];
    console.log(candidates[g.key].length, "candidates");
  }

  // 2) details per book (cached)
  const detail = async (id) => {
    if (!cache[id]) {
      cache[id] = parseBook(await get(`${BASE}/ebooks/${id}.opds`));
      fs.writeFileSync(CACHE_FILE, JSON.stringify(cache));
    }
    return cache[id];
  };

  // 3) assign books to genres (lower claim first), skipping duplicates
  const seen = new Set();
  const seenTitles = new Set();
  const picked = {};
  GENRES.forEach((g) => (picked[g.key] = []));
  const makeBook = (id, d, genre) => {
    const a = parseAuthor(d.author);
    const author = AUTHOR_FIX[a.name] || a.name;
    return { id, genre, title: d.title, spine: shortTitle(d.title), author, years: YEARS_FIX[author] || a.years,
      desc: OVERRIDES[id] || d.summary, _dl: d.downloads };
  };
  for (const [id, genre] of Object.entries(MOVES)) {
    const d = await detail(+id);
    seen.add(+id); seenTitles.add(normTitle(d.title));
    picked[genre].push(makeBook(+id, d, genre));
  }
  for (const g of [...GENRES].sort((a, b) => a.claim - b.claim)) {
    for (const id of candidates[g.key]) {
      if (picked[g.key].length >= PER_GENRE) break;
      if (seen.has(id) || REMOVE.has(id)) continue;
      const d = await detail(id);
      if (!/English/.test(d.language) || d.category !== "Text" || !d.title || !d.author) continue;
      if (SKIP.test(d.title) && !OVERRIDES[id]) continue;
      if (seenTitles.has(normTitle(d.title))) continue;
      if (!d.summary && !OVERRIDES[id]) continue;
      seen.add(id); seenTitles.add(normTitle(d.title));
      picked[g.key].push(makeBook(id, d, g.key));
      process.stdout.write(".");
    }
    console.log(` ${g.name}: ${picked[g.key].length}`);
  }

  const genres = GENRES.map((g) => ({ key: g.key, name: g.name, query: g.query }));
  const books = GENRES.flatMap((g) => picked[g.key].sort((a, b) => b._dl - a._dl).slice(0, PER_GENRE))
    .map(({ _dl, ...b }) => b);
  const out = `// Generated by scripts/build-catalog.js on ${new Date().toISOString().slice(0, 10)}.\n` +
    `// Source: Project Gutenberg catalog (gutenberg.org). All books are public domain in the USA.\n` +
    `const GENRES = ${JSON.stringify(genres, null, 1)};\n` +
    `const CATALOG = ${JSON.stringify(books, null, 1)};\n`;
  fs.writeFileSync(path.join(__dirname, "..", "catalog.js"), out);
  console.log(`Done: ${books.length} books in ${genres.length} genres.`);
})().catch((e) => { console.error(e); process.exit(1); });
