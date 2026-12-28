// Rebuilds the Coming Soon add-on (coming-soon/) from TMDB.
// Keeps major movies whose wide US theatrical release is still ahead, within the next
// 26 weeks, soonest first. A movie leaves this list once In Theaters can pick it up.
import { DAY, card, day, discover, now, today, writeAddon } from "./tmdb.mjs";

const MAX_MOVIES = 40;
const end = day(now + 26 * 7 * DAY);
// Upcoming movies rarely have a budget on TMDB, so a big studio or a lot of interest counts instead.
const STUDIOS = /^(Paramount Pictures|Universal Pictures|Columbia Pictures|TriStar Pictures|Sony Pictures|Screen Gems|Warner Bros\.|New Line Cinema|DC Studios|20th Century|Searchlight Pictures|Walt Disney|Pixar|Marvel Studios|Lucasfilm|DreamWorks|Illumination|Lionsgate|Amazon MGM Studios|Metro-Goldwyn-Mayer|Legendary Pictures|A24|Focus Features|Blumhouse|Miramax)/;

const SKIP = new Set(["tt43621603"]); // Loving Dory, a Pixar short

const movies = await discover({
  region: "US",
  with_release_type: "3",
  "release_date.gte": day(now + DAY),
  "release_date.lte": end,
  sort_by: "popularity.desc",
}, 6);

function reject(m) {
  const us = m.release_dates?.results?.find((r) => r.iso_3166_1 === "US")?.release_dates || [];
  const first = (...types) => us.filter((r) => types.includes(r.type)).map((r) => r.release_date.slice(0, 10)).sort()[0];
  const wide = first(3);
  const home = first(4, 5, 6);
  if (!wide || wide <= today) return "already in theaters or a re-release";
  if (wide > end) return "too far away";
  if (m.release_date && m.release_date < day(now - 365 * DAY)) return "re-release";
  if (home && home <= today) return "already out at home";
  if (SKIP.has(m.imdb_id) || (m.runtime && m.runtime < 40)) return "a short";
  if (!/^tt\d+$/.test(m.imdb_id || "")) return "no IMDb id";
  if (!m.poster_path) return "no poster";
  m.usDate = wide;
  const studio = m.production_companies.some((c) => STUDIOS.test(c.name));
  if (!(m.popularity >= 10 || (m.budget >= 4e7 && m.popularity >= 4) || (studio && m.popularity >= 3))) return "not major";
  return "";
}

const kept = [];
for (const m of movies) {
  const why = reject(m);
  if (why) console.log("skip", m.title, "-", why, m.popularity.toFixed(1));
  else kept.push(m);
}
kept.splice(MAX_MOVIES);
kept.sort((a, b) => (a.usDate < b.usDate ? -1 : a.usDate > b.usDate ? 1 : b.popularity - a.popularity));

const nice = (d) => new Date(d).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" });
await writeAddon(process.env.OUT_DIR || "coming-soon", {
  id: "personal.coming-soon",
  name: "Coming Soon",
  description: "Major movies coming to US theaters in the next 26 weeks, soonest first.",
  rows: [{
    id: "coming-soon", type: "movie", name: "Coming Soon", min: 8,
    metas: kept.map((m) => card(m, { date: m.usDate, description: `In theaters ${nice(m.usDate)}. ${m.overview || ""}`.trim() })),
  }],
});
