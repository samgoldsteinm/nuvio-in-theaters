// Rebuilds the In Theaters catalog from TMDB.
// Keeps major movies that had a wide US theatrical release in the last 20 weeks and
// are not out digitally in the US yet. Major = earned $10M+, cost $15M+, or is very
// popular right now (new releases often have no box office total yet).
// This product uses the TMDB API but is not endorsed or certified by TMDB.
import { mkdir, writeFile } from "node:fs/promises";

const KEY = (process.env.TMDB_API_KEY || "").trim();
const API = process.env.TMDB_API_URL || "https://api.themoviedb.org/3";
const OUT = process.env.OUT_DIR || ".";
const WEEKS = 20;
const PAGES = 3;
const MAX_MOVIES = 30;
const MIN_MOVIES = Number(process.env.MIN_MOVIES || 8);

if (!KEY) {
  console.error("TMDB_API_KEY is not set. Add it under Settings > Secrets and variables > Actions.");
  process.exit(1);
}

const day = (d) => d.toISOString().slice(0, 10);
const now = process.env.TODAY ? new Date(process.env.TODAY) : new Date();
const today = day(now);
const start = day(new Date(now.getTime() - WEEKS * 7 * 86400000));

// TMDB gives out a short key and a long read token; either one works here.
async function tmdb(path, params = {}) {
  const url = new URL(API + path);
  for (const [k, v] of Object.entries({ language: "en-US", ...params })) url.searchParams.set(k, v);
  const headers = {};
  if (KEY.length > 40) headers.Authorization = "Bearer " + KEY;
  else url.searchParams.set("api_key", KEY);
  for (let i = 0; ; i++) {
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(15000) }).catch(() => null);
    if (r?.ok) return r.json();
    if (r?.status === 401) throw Error("TMDB rejected the key (401)");
    if (i >= 2) throw Error(`TMDB ${path} failed (${r ? r.status : "no answer"})`);
    await new Promise((done) => setTimeout(done, 1000 * (i + 1)));
  }
}

async function pool(items, size, fn) {
  const out = [];
  let i = 0;
  const worker = async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await fn(items[k]);
    }
  };
  await Promise.all(Array.from({ length: size }, worker));
  return out;
}

const pages = await pool(Array.from({ length: PAGES }, (_, i) => i + 1), PAGES, (page) =>
  tmdb("/discover/movie", {
    region: "US",
    with_release_type: "3",
    "release_date.gte": start,
    "release_date.lte": today,
    sort_by: "popularity.desc",
    include_adult: "false",
    page: String(page),
  })
);
const ids = [...new Set(pages.flatMap((p) => p.results.map((m) => m.id)))];
const movies = await pool(ids, 5, (id) => tmdb(`/movie/${id}`, { append_to_response: "release_dates" }));

const millions = (n) => "$" + ((n || 0) / 1e6).toFixed(1) + "M";
const stats = (m) => `earned ${millions(m.revenue)}, cost ${millions(m.budget)}, popularity ${Math.round(m.popularity)}`;

function reject(m) {
  const us = m.release_dates?.results?.find((r) => r.iso_3166_1 === "US")?.release_dates || [];
  const first = (...types) => us.filter((r) => types.includes(r.type)).map((r) => r.release_date.slice(0, 10)).sort()[0];
  const theaters = first(2, 3);
  const wide = first(3);
  const digital = first(4);
  if (!wide || wide > today) return "no wide US release yet";
  if (theaters < start) return "older than 20 weeks or a re-release";
  if (m.release_date && m.release_date < day(new Date(new Date(start) - 365 * 86400000))) return "re-release";
  if (digital && digital <= today) return "out digitally since " + digital;
  if (!/^tt\d+$/.test(m.imdb_id || "")) return "no IMDb id";
  if (!m.poster_path) return "no poster";
  m.usDate = wide;
  // A sequel in its first two weeks may have no money figures on TMDB yet.
  const newSequel = wide >= day(new Date(now.getTime() - 14 * 86400000)) && !m.revenue && !m.budget && m.belongs_to_collection && m.popularity >= 25;
  if (!(m.revenue >= 1e7 || m.budget >= 1.5e7 || m.popularity >= 100 || newSequel)) return `not major (${stats(m)})`;
  return "";
}

const kept = [];
for (const m of movies) {
  const why = reject(m);
  if (why) console.log("skip", m.title, "-", why);
  else kept.push(m);
}
kept.sort((a, b) => b.popularity - a.popularity);
kept.splice(MAX_MOVIES);

// A very short list means something went wrong, so leave the published one alone.
if (kept.length < MIN_MOVIES) {
  console.error(`Only ${kept.length} movies found; keeping the current list.`);
  process.exit(1);
}

const image = (path, size) => `https://image.tmdb.org/t/p/${size}${path}`;
const metas = kept.map((m) => {
  const meta = {
    id: m.imdb_id,
    type: "movie",
    name: m.title,
    poster: image(m.poster_path, "w500"),
    posterShape: "poster",
    releaseInfo: m.usDate.slice(0, 4),
    released: m.usDate + "T00:00:00.000Z",
  };
  if (m.backdrop_path) meta.background = image(m.backdrop_path, "w1280");
  if (m.overview) meta.description = m.overview;
  if (m.genres?.length) meta.genres = m.genres.map((g) => g.name);
  return meta;
});

const manifest = {
  id: "personal.in-theaters",
  version: `2.${today.slice(0, 4)}.${Number(today.slice(5, 7) + today.slice(8, 10))}`,
  name: "In Theaters",
  description: "Major movies in US theaters, released in the last 20 weeks. Uses the TMDB API but is not endorsed or certified by TMDB.",
  resources: ["catalog"],
  types: ["movie"],
  idPrefixes: ["tt"],
  catalogs: [{ type: "movie", id: "in-theaters", name: "In Theaters" }],
};

await mkdir(`${OUT}/catalog/movie`, { recursive: true });
await writeFile(`${OUT}/catalog/movie/in-theaters.json`, JSON.stringify({ metas }, null, 2) + "\n");
await writeFile(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 2) + "\n");
for (const m of kept) console.log("keep", m.usDate, m.title, `(${stats(m)})`);
console.log(`${kept.length} movies, ${start} to ${today}`);
