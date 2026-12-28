// Shared TMDB helpers for coming-soon.mjs, animated.mjs, awards.mjs and worlds.mjs.
// This product uses the TMDB API but is not endorsed or certified by TMDB.
import { mkdir, writeFile } from "node:fs/promises";

const KEY = (process.env.TMDB_API_KEY || "").trim();
if (!KEY) {
  console.error("TMDB_API_KEY is not set. Add it under Settings > Secrets and variables > Actions.");
  process.exit(1);
}

export const DAY = 86400000;
export const day = (d) => new Date(d).toISOString().slice(0, 10);
export const now = Date.now();
export const today = day(now);

// TMDB gives out a short key and a long read token; either one works here.
export async function tmdb(path, params = {}) {
  const url = new URL("https://api.themoviedb.org/3" + path);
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

export async function pool(items, size, fn) {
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

// All the movies a TMDB search finds, with full details.
export async function discover(params, maxPages) {
  const first = await tmdb("/discover/movie", { include_adult: "false", ...params, page: "1" });
  const pages = Array.from({ length: Math.min(maxPages, first.total_pages) - 1 }, (_, i) => String(i + 2));
  const rest = await pool(pages, 3, (page) => tmdb("/discover/movie", { include_adult: "false", ...params, page }));
  const ids = [...new Set([first, ...rest].flatMap((p) => p.results.map((m) => m.id)))];
  return pool(ids, 5, (id) => tmdb(`/movie/${id}`, { append_to_response: "release_dates" }));
}

// A movie or show by IMDb id.
export async function byImdb(id) {
  const r = await tmdb(`/find/${id}`, { external_source: "imdb_id" });
  // TMDB sometimes lists an old re-edit under the same id, so take the entry most people know.
  const hit = [...r.movie_results, ...r.tv_results].sort((a, b) => b.vote_count - a.vote_count)[0];
  if (!hit) throw Error(`${id}: not on TMDB`);
  return { ...(await tmdb(`/${hit.media_type}/${hit.id}`)), imdb_id: id, tv: hit.media_type === "tv" };
}

const image = (path, size) => `https://image.tmdb.org/t/p/${size}${path}`;

// One catalog item. `extra` overrides anything.
export function card(m, extra = {}) {
  const date = extra.date || m.release_date || m.first_air_date;
  let years = date.slice(0, 4);
  if (m.tv) {
    const last = (m.last_air_date || date).slice(0, 4);
    const over = m.status === "Ended" || m.status === "Canceled";
    years = !over ? years + "-" : last === years ? years : `${years}-${last}`;
  }
  const c = {
    id: m.imdb_id,
    type: m.tv ? "series" : "movie",
    name: extra.name || m.title || m.name,
    poster: image(m.poster_path, "w500"),
    posterShape: "poster",
    releaseInfo: years,
    released: date + "T00:00:00.000Z",
  };
  if (m.backdrop_path) c.background = image(m.backdrop_path, "w1280");
  const description = extra.description ?? m.overview;
  if (description) c.description = description;
  if (m.genres?.length) c.genres = m.genres.map((g) => g.name);
  return c;
}

// rows: [{ id, type, name, metas, min }]. Rows that mix movies and shows are typed "series";
// each item inside carries its own type. A row shorter than `min` means something went wrong,
// so nothing is written and the published add-on stays as it is.
export async function writeAddon(dir, { id, name, description, rows }) {
  for (const r of rows) {
    if (r.metas.length < r.min) throw Error(`${r.name}: only ${r.metas.length} titles; keeping the current lists.`);
  }
  for (const r of rows) {
    await mkdir(`${dir}/catalog/${r.type}`, { recursive: true });
    await writeFile(`${dir}/catalog/${r.type}/${r.id}.json`, JSON.stringify({ metas: r.metas }, null, 1) + "\n");
    console.log(`\n${r.name} (${r.metas.length}): ` + r.metas.map((m) => `${m.name} ${m.releaseInfo}`).join(" | "));
  }
  await writeFile(`${dir}/manifest.json`, JSON.stringify({
    id, version: "1.0.0", name,
    description: description + " Uses the TMDB API but is not endorsed or certified by TMDB.",
    resources: ["catalog"], types: [...new Set(rows.map((r) => r.type))], idPrefixes: ["tt"],
    catalogs: rows.map((r) => ({ type: r.type, id: r.id, name: r.name })),
  }, null, 2) + "\n");
}
