// Builds the Arrowverse add-on (arrowverse/). The franchise is finished, so this is run by hand, not on a schedule.
// Episode data comes from Cinemeta, the same source Nuvio uses for ordinary show pages.
import { mkdir, readFile, writeFile } from "node:fs/promises";

// Posters are TMDB's, looked up by IMDb id. A new title needs a line in arrowverse-posters.json too.
const POSTERS = JSON.parse(await readFile(new URL("./arrowverse-posters.json", import.meta.url), "utf8"));
const OUT = process.env.OUT_DIR || "arrowverse";
const BASE = process.env.BASE_URL || "https://samgoldsteinm.github.io/nuvio-in-theaters/arrowverse";
const CINEMETA = "https://v3-cinemeta.strem.io/meta";

// key: [IMDb id, type, name, US premiere, episodes expected]. Listed in release order.
const TITLES = {
  arrow: ["tt2193021", "series", "Arrow", "2012-10-10", 170],
  bloodrush: ["tt3348258", "series", "Arrow: Blood Rush", "2013-11-06", 6],
  flash: ["tt3107288", "series", "The Flash", "2014-10-07", 184],
  constantine: ["tt3489184", "series", "Constantine", "2014-10-24", 13],
  vixen: ["tt4406248", "series", "Vixen", "2015-08-25", 12],
  supergirl: ["tt4016454", "series", "Supergirl", "2015-10-26", 126],
  legends: ["tt4532368", "series", "DC's Legends of Tomorrow", "2016-01-21", 110],
  cisco: ["tt5654736", "series", "The Flash: Chronicles of Cisco", "2016-04-19", 4],
  vixenMovie: ["tt6945882", "movie", "Vixen: The Movie", "2017-05-08"],
  ray: ["tt5957358", "series", "Freedom Fighters: The Ray", "2017-12-08", 12],
  lightning: ["tt6045840", "series", "Black Lightning", "2018-01-16", 58],
  rayMovie: ["tt9293522", "movie", "Freedom Fighters: The Ray (Movie)", "2018-08-28"],
  batwoman: ["tt8712204", "series", "Batwoman", "2019-10-06", 51],
  stargirl: ["tt8722888", "series", "Stargirl", "2020-05-18", 39],
  superman: ["tt11192306", "series", "Superman & Lois", "2021-02-23", 53],
  beebo: ["tt15554088", "movie", "Beebo Saves Christmas", "2021-12-01"],
};
const RELEASE = Object.keys(TITLES);
// Whole titles by where their story starts. The movies are recuts of the web series, so they sit beside them.
const TIMELINE = ["arrow", "bloodrush", "flash", "constantine", "vixen", "vixenMovie", "supergirl", "legends", "cisco",
  "ray", "rayMovie", "lightning", "batwoman", "stargirl", "superman", "beebo"];

const data = {};
await Promise.all(RELEASE.map(async (key) => {
  const [id, type] = TITLES[key];
  const r = await fetch(`${CINEMETA}/${type}/${id}.json`, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw Error(`${key}: ${r.status}`);
  data[key] = (await r.json()).meta;
}));

const short = (s, n) => {
  s = (s || "").replace(/\s+/g, " ").trim();
  return s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n - 1)).replace(/[\s,;:.]+$/, "") + "…";
};
// Cinemeta stores most evening broadcasts as early the next morning, UTC.
const airDay = (iso) => {
  const d = new Date(iso);
  return (d.getUTCHours() ? new Date(d - 6 * 3600e3) : d).toISOString().slice(0, 10);
};

// Broadcast order for episodes that aired the same day.
const NIGHT = ["flash", "stargirl", "supergirl", "arrow", "legends", "batwoman", "lightning", "superman"];
const slot = (e) => {
  if (e.show === "batwoman" && e.s === 1) return 0.5;
  const at = NIGHT.indexOf(e.show);
  return at < 0 ? NIGHT.length : at; // web shorts go after that night's shows
};

const episodes = [];
for (const key of RELEASE) {
  const [id, type, name, , expected] = TITLES[key];
  if (type !== "series") continue;
  const list = data[key].videos.filter((v) => v.season > 0).sort((a, b) => a.season - b.season || a.episode - b.episode);
  if (list.length !== expected) throw Error(`${name}: ${list.length} episodes, expected ${expected}`);
  for (const v of list) episodes.push({
    key: `${key} ${v.season}x${v.episode}`, show: key, s: v.season, e: v.episode, id: `${id}:${v.season}:${v.episode}`,
    title: `${name.replace("DC's ", "")} ${v.season}x${String(v.episode).padStart(2, "0")}: ${v.name}`,
    day: airDay(v.released), overview: short(v.overview || v.description, 220), thumbnail: v.thumbnail,
  });
}
const release = [...episodes].sort((a, b) => a.day.localeCompare(b.day) || slot(a) - slot(b) || a.s - b.s || a.e - b.e);

// Timeline = release order, except where the story itself says otherwise.
const timeline = [...release];
const move = (from, to, where, target) => {
  const take = timeline.filter((x) => from(x) && to(x));
  for (const x of take) timeline.splice(timeline.indexOf(x), 1);
  const at = timeline.findIndex((x) => x.key === target);
  if (!take.length || at < 0) throw Error("bad move near " + target);
  timeline.splice(at + (where === "after" ? 1 : 0), 0, ...take);
};
const any = () => true;
// Barry's trip to Supergirl's Earth happens in the middle of The Flash 2x18.
move((x) => x.show === "supergirl" && x.s === 1, (x) => x.e >= 18, "after", "flash 2x18");
// The Ray is set before Crisis on Earth-X, though it was released after.
move((x) => x.show === "ray", any, "before", "supergirl 3x8");
// Keeps the three Elseworlds parts together.
move((x) => x.key === "legends 4x8", any, "after", "supergirl 4x9");

// One "season" per TV year, so the season picker stays usable.
const tvYear = (e) => Number(e.day.slice(0, 4)) - (e.day.slice(5) < "08-15" ? 1 : 0);
// Episodes carry only `name`: Stremio reads `title` and `name` as one field and rejects a page that has both.
function videos(order) {
  const years = [...new Set(order.map(tvYear))].sort();
  const count = {};
  let season = 1;
  return order.map((e) => {
    season = Math.max(season, years.indexOf(tvYear(e)) + 1);
    count[season] = (count[season] || 0) + 1;
    return { id: e.id, name: e.title, season, episode: count[season], released: e.day + "T00:00:00.000Z", overview: e.overview, thumbnail: e.thumbnail };
  });
}

// The crossover events, in viewing order. Each one becomes a "season".
const CROSSOVERS = [
  ["Flash vs. Arrow", "flash 1x8", "arrow 3x8"],
  ["Heroes Join Forces", "flash 2x8", "arrow 4x8"],
  ["Worlds Finest", "flash 2x18", "supergirl 1x18"],
  ["Invasion!", "supergirl 2x8", "flash 3x8", "arrow 5x8", "legends 2x7"],
  ["Duet", "supergirl 2x16", "flash 3x17"],
  ["Crisis on Earth-X", "supergirl 3x8", "arrow 6x8", "flash 4x8", "legends 3x8"],
  ["Elseworlds", "flash 5x9", "arrow 7x9", "supergirl 4x9"],
  ["Crisis on Infinite Earths", "supergirl 5x9", "batwoman 1x9", "lightning 3x9", "flash 6x9", "arrow 8x8", "legends 5x1"],
  ["Armageddon", "flash 8x1", "flash 8x2", "flash 8x3", "flash 8x4", "flash 8x5"],
  ["It's My Party and I'll Die If I Want To", "flash 9x9"],
];
const crossoverVideos = CROSSOVERS.flatMap(([event, ...keys], i) => keys.map((key, k) => {
  const e = episodes.find((x) => x.key === key);
  if (!e) throw Error("no episode " + key);
  const title = `${event}${keys.length > 1 ? ` (${k + 1} of ${keys.length})` : ""}: ${e.title.split(":")[0]}`;
  return { id: e.id, name: title, season: i + 1, episode: k + 1, released: e.day + "T00:00:00.000Z", overview: e.overview, thumbnail: e.thumbnail };
}));

// The five-part TV event on its own. Black Lightning's tie-in is not one of the five parts; it stays in Crossovers Only.
const CRISIS = ["supergirl 5x9", "batwoman 1x9", "flash 6x9", "arrow 8x8", "legends 5x1"];
const crisisVideos = CRISIS.map((key, i) => {
  const e = episodes.find((x) => x.key === key);
  if (!e) throw Error("no episode " + key);
  return { id: e.id, name: `Part ${i + 1}: ${e.title.split(":")[0]}`, season: 1, episode: i + 1, released: e.day + "T00:00:00.000Z", overview: e.overview, thumbnail: e.thumbnail };
});

const special = (id, name, description, list, releaseInfo = "2012-2024", ext = "png") => ({
  id, type: "series", name, description, list,
  poster: `${BASE}/${id}.${ext}`, posterShape: "poster", releaseInfo,
  background: "https://images.metahub.space/background/medium/tt3107288/img", genres: ["Action", "Adventure", "Superhero"],
});
const SPECIALS = [
  special("arrowverse-release", "Arrowverse: Every Episode, Release Order", "All 838 Arrowverse episodes in one list, in the order they came out. Each season here is one TV year, so all the shows are mixed together the way they aired.", videos(release)),
  special("arrowverse-timeline", "Arrowverse: Every Episode, Timeline Order", "All 838 Arrowverse episodes in one list, in story order. Crossovers play in sequence, and episodes that came out of order are moved to where they happen.", videos(timeline)),
  special("arrowverse-crossovers", "Arrowverse: Crossovers Only", `Just the big crossover events, ${crossoverVideos.length} episodes in viewing order. Each season here is one event, from Flash vs. Arrow to The Flash's final season.`, crossoverVideos, "2014-2023"),
  special("arrowverse-crisis", "Crisis on Infinite Earths", "The five-part Arrowverse event in one place, in order: Supergirl, Batwoman, The Flash, Arrow and Legends of Tomorrow. Heroes from every Earth unite to stop the Anti-Monitor from wiping out all of reality.", crisisVideos, "2019-2020", "jpg"),
];
if (episodes.length !== 838) throw Error(`${episodes.length} episodes; fix the descriptions`);

const card = (key) => {
  const [id, type, name, date] = TITLES[key];
  const m = data[key];
  if (!POSTERS[id]) throw Error(`${name} (${id}): no poster in arrowverse-posters.json`);
  return {
    id, type, name, poster: `https://image.tmdb.org/t/p/w500${POSTERS[id]}`, posterShape: "poster",
    background: `https://images.metahub.space/background/medium/${id}/img`,
    releaseInfo: type === "movie" ? date.slice(0, 4) : (m.releaseInfo || date.slice(0, 4)).replace("–", "-"),
    released: date + "T00:00:00.000Z", description: short(m.description, 400), genres: m.genres || m.genre || [],
  };
};
const save = (path, value) => writeFile(`${OUT}/${path}`, JSON.stringify(value) + "\n");
await mkdir(`${OUT}/catalog/series`, { recursive: true });
await mkdir(`${OUT}/meta/series`, { recursive: true });
for (const [i, [id, keys]] of [["release-order", RELEASE], ["timeline-order", TIMELINE]].entries()) {
  const specials = [SPECIALS[i], SPECIALS[2], SPECIALS[3]].map(({ list, ...meta }) => meta);
  await save(`catalog/series/${id}.json`, { metas: [...specials, ...keys.map(card)] });
}
for (const { list, ...meta } of SPECIALS) await save(`meta/series/${meta.id}.json`, { meta: { ...meta, videos: list } });
await writeFile(`${OUT}/manifest.json`, JSON.stringify({
  id: "personal.arrowverse", version: "1.1.1", name: "Arrowverse",
  description: "Every CW Arrowverse show, web series and movie, in release order and timeline order. Uses the TMDB API but is not endorsed or certified by TMDB.",
  resources: ["catalog", { name: "meta", types: ["series"], idPrefixes: ["arrowverse-"] }],
  types: ["series", "movie"], idPrefixes: ["tt", "arrowverse-"],
  catalogs: [
    { type: "series", id: "release-order", name: "Arrowverse: Release Order" },
    { type: "series", id: "timeline-order", name: "Arrowverse: Timeline Order" },
  ],
}, null, 2) + "\n");
console.log(`${RELEASE.length} titles, ${episodes.length} episodes`);
