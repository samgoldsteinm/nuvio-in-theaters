// Builds the Star Wars add-on (starwars/). Run by hand: node scripts/starwars.mjs. To add a title, add a line to TITLES
// (and to STORY if it has a place in the timeline). Descriptions come from Cinemeta (Stremio's catalog).
// A title Cinemeta does not know stops the build, because Stremio could not open it.
import { mkdir, readFile, writeFile } from "node:fs/promises";

// Posters are TMDB's, looked up by IMDb id. A new title needs a line in starwars-posters.json too.
const POSTERS = JSON.parse(await readFile(new URL("./starwars-posters.json", import.meta.url), "utf8"));
const OUT = process.env.OUT_DIR || "starwars";
// [IMDb id, type (m movie, s series), name, first release, group], sorted by date below.
// Groups: film, show, lego, extra (shorts, specials, parodies), doc (behind the scenes).
const TITLES = [
  ["tt0076759","m","Star Wars: Episode IV - A New Hope","1977-05-25","film"],
  ["tt0080684","m","Star Wars: Episode V - The Empire Strikes Back","1980-05-21","film"],
  ["tt0086190","m","Star Wars: Episode VI - Return of the Jedi","1983-05-25","film"],
  ["tt0087225","m","The Ewok Adventure","1984-11-25","film"],
  ["tt0089110","m","Ewoks: The Battle for Endor","1985-11-24","film"],
  ["tt0120915","m","Star Wars: Episode I - The Phantom Menace","1999-05-19","film"],
  ["tt0121765","m","Star Wars: Episode II - Attack of the Clones","2002-05-16","film"],
  ["tt0121766","m","Star Wars: Episode III - Revenge of the Sith","2005-05-19","film"],
  ["tt1185834","m","Star Wars: The Clone Wars (Movie)","2008-08-15","film"],
  ["tt2488496","m","Star Wars: Episode VII - The Force Awakens","2015-12-18","film"],
  ["tt3748528","m","Rogue One: A Star Wars Story","2016-12-16","film"],
  ["tt2527336","m","Star Wars: Episode VIII - The Last Jedi","2017-12-15","film"],
  ["tt3778644","m","Solo: A Star Wars Story","2018-05-25","film"],
  ["tt2527338","m","Star Wars: Episode IX - The Rise of Skywalker","2019-12-20","film"],
  ["tt30825738","m","The Mandalorian and Grogu","2026-05-22","film"],

  ["tt0088510","s","Star Wars: Droids","1985-09-07","show"],
  ["tt0088515","s","Star Wars: Ewoks","1985-09-07","show"],
  ["tt0361243","s","Star Wars: Clone Wars (2003)","2003-11-07","show"],
  ["tt0458290","s","Star Wars: The Clone Wars","2008-10-03","show"],
  ["tt2930604","s","Star Wars Rebels","2014-10-03","show"],
  ["tt8336340","s","Star Wars Resistance","2018-10-07","show"],
  ["tt8111088","s","The Mandalorian","2019-11-12","show"],
  ["tt12708542","s","Star Wars: The Bad Batch","2021-05-04","show"],
  ["tt13622982","s","Star Wars: Visions","2021-09-22","show"],
  ["tt13668894","s","The Book of Boba Fett","2021-12-29","show"],
  ["tt8466564","s","Obi-Wan Kenobi","2022-05-27","show"],
  ["tt9253284","s","Andor","2022-09-21","show"],
  ["tt20723374","s","Star Wars: Tales of the Jedi","2022-10-26","show"],
  ["tt20674124","s","Star Wars: Young Jedi Adventures","2023-05-04","show"],
  ["tt13622776","s","Ahsoka","2023-08-22","show"],
  ["tt32019314","s","Star Wars: Tales of the Empire","2024-05-04","show"],
  ["tt12262202","s","The Acolyte","2024-06-04","show"],
  ["tt20600980","s","Star Wars: Skeleton Crew","2024-12-02","show"],
  ["tt36414431","s","Star Wars: Tales of the Underworld","2025-05-04","show"],
  ["tt36594331","s","Star Wars: Maul - Shadow Lord","2026-04-06","show"],
  ["tt43337681","s","Star Wars: Visions Presents - The Ninth Jedi","2026-08-05","show"],

  ["tt2008565","m","Lego Star Wars: Revenge of the Brick","2005-05-08","lego"],
  ["tt1509637","m","Lego Star Wars: The Quest for R2-D2","2009-08-27","lego"],
  ["tt1808255","m","Lego Star Wars: Bombad Bounty","2010-11-27","lego"],
  ["tt2005268","m","Lego Star Wars: The Padawan Menace","2011-07-22","lego"],
  ["tt2402600","m","Lego Star Wars: The Empire Strikes Out","2012-09-26","lego"],
  ["tt3014650","s","Lego Star Wars: The Yoda Chronicles","2013-05-29","lego"],
  ["tt7842698","s","Lego Star Wars: Microfighters","2014-01-01","lego"],
  ["tt4855868","s","Lego Star Wars: Droid Tales","2015-07-06","lego"],
  ["tt8352934","s","Lego Star Wars: The Resistance Rises","2016-02-15","lego"],
  ["tt5459566","s","Lego Star Wars: The Freemaker Adventures","2016-06-20","lego"],
  ["tt9297164","s","Lego Star Wars: All-Stars","2018-10-29","lego"],
  ["tt14068896","s","Lego Star Wars: Celebrate the Season","2020-10-01","lego"],
  ["tt12885438","m","The Lego Star Wars Holiday Special","2020-11-17","lego"],
  ["tt15164924","m","Lego Star Wars: Terrifying Tales","2021-10-01","lego"],
  ["tt20784210","m","Lego Star Wars: Summer Vacation","2022-08-05","lego"],
  ["tt32306451","s","Lego Star Wars: Rebuild the Galaxy","2024-09-13","lego"],
  ["tt43679852","m","Lego Star Wars: The Mandalorian","2026-09-02","lego"],

  ["tt0077658","m","Hardware Wars","1978-10-01","extra"],
  ["tt0193524","m","The Star Wars Holiday Special","1978-11-17","extra"],
  ["tt15311622","m","The Story of the Faithful Wookiee","1978-11-17","extra"],
  ["tt0490479","m","Return of the Ewok","1982-01-01","extra"],
  ["tt0094029","m","Star Tours","1987-01-09","extra"],
  ["tt0299485","m","R2-D2: Beneath the Dome","2001-11-01","extra"],
  ["tt1020990","m","Robot Chicken: Star Wars","2007-06-17","extra"],
  ["tt0888817","m","Family Guy: Blue Harvest","2007-09-23","extra"],
  ["tt1334272","m","Robot Chicken: Star Wars Episode II","2008-11-16","extra"],
  ["tt1329665","m","Family Guy: Something, Something, Something, Dark Side","2009-12-22","extra"],
  ["tt1691338","m","Robot Chicken: Star Wars Episode III","2010-12-19","extra"],
  ["tt1701991","m","Family Guy: It's a Trap!","2010-12-21","extra"],
  ["tt1643247","m","Star Tours: The Adventures Continue","2011-05-20","extra"],
  ["tt33336632","m","Phineas and Ferb: Star Wars","2014-07-26","extra"],
  ["tt3816564","m","Star Wars Rebels: Spark of Rebellion","2014-10-03","extra"],
  ["tt6779076","s","Star Wars: Forces of Destiny","2017-07-03","extra"],
  ["tt11281500","s","Star Wars Blips","2017-09-01","extra"],
  ["tt9353248","s","Star Wars Galaxy of Adventures","2018-11-30","extra"],
  ["tt10799452","s","Star Wars Roll Out","2019-08-09","extra"],
  ["tt11382524","s","Star Wars: Jedi Temple Challenge","2020-06-10","extra"],
  ["tt14573402","m","The Simpsons: The Force Awakens from Its Nap","2021-05-04","extra"],
  ["tt14578676","m","Star Wars Biomes","2021-05-04","extra"],
  ["tt14578626","s","Star Wars Vehicle Flythroughs","2021-05-04","extra"],
  ["tt15516280","s","Star Wars Galaxy of Sounds","2021-09-29","extra"],
  ["tt15719948","s","Star Wars Galaxy of Creatures","2021-10-01","extra"],
  ["tt15829632","m","The Simpsons in Plusaversary","2021-11-12","extra"],
  ["tt19712356","s","Star Wars Galactic Pals","2022-04-12","extra"],
  ["tt23626160","m","Zen - Grogu and Dust Bunnies","2022-11-12","extra"],
  ["tt32638141","s","Star Wars: Fun with Nubs","2024-02-01","extra"],
  ["tt34932446","s","Grogu Cutest in the Galaxy","2024-03-01","extra"],
  ["tt32268303","m","The Simpsons: May the 12th Be with You","2024-05-10","extra"],

  ["tt0295414","m","The Making of Star Wars","1977-09-16","doc"],
  ["tt1113745","m","Star Wars: Music by John Williams","1980-05-18","doc"],
  ["tt0344288","m","SP FX: The Empire Strikes Back","1980-09-22","doc"],
  ["tt0400304","m","Classic Creatures: Return of the Jedi","1983-11-21","doc"],
  ["tt0295270","m","From Star Wars to Jedi: The Making of a Saga","1983-12-03","doc"],
  ["tt0477094","m","Star Wars: The Magic & the Mystery","1997-02-01","doc"],
  ["tt0220472","m","From Star Wars to Star Wars: The Story of Industrial Light & Magic","1999-06-01","doc"],
  ["tt0458432","m","The Mythology of Star Wars","1999-06-18","doc"],
  ["tt0354408","m","The Beginning: Making Episode I","2001-10-16","doc"],
  ["tt0416716","m","Empire of Dreams: The Story of the Star Wars Trilogy","2004-09-20","doc"],
  ["tt0427053","m","The Characters of Star Wars","2004-09-21","doc"],
  ["tt0427263","m","The Force Is with Them: The Legacy of Star Wars","2004-09-21","doc"],
  ["tt0459164","m","Star Wars: A Musical Journey","2005-05-03","doc"],
  ["tt0458284","s","Science of Star Wars","2005-05-16","doc"],
  ["tt1039988","m","Star Wars: The Legacy Revealed","2007-05-28","doc"],
  ["tt1325014","m","The People vs. George Lucas","2010-03-14","doc"],
  ["tt1657302","m","Industrial Light & Magic: Creating the Impossible","2010-11-12","doc"],
  ["tt3648510","m","Plastic Galaxy: The Story of Star Wars Toys","2014-01-14","doc"],
  ["tt5301770","m","How Star Wars Changed the World","2015-12-01","doc"],
  ["tt6289242","m","Star Wars: Evolution of the Lightsaber Duel","2015-12-15","doc"],
  ["tt5532610","m","Secrets of The Force Awakens: A Cinematic Journey","2016-04-18","doc"],
  ["tt4558042","m","Elstree 1976","2016-05-06","doc"],
  ["tt6821234","m","The Stories: The Making of Rogue One","2017-03-24","doc"],
  ["tt8080556","m","The Director and the Jedi","2018-03-12","doc"],
  ["tt6561400","s","Looking for Leia","2019-11-01","doc"],
  ["tt11975230","m","The Skywalker Legacy","2020-03-13","doc"],
  ["tt12162902","s","Disney Gallery: The Mandalorian","2020-05-04","doc"],
  ["tt15715890","m","Under the Helmet: The Legacy of Boba Fett","2021-11-12","doc"],
  ["tt19881256","s","Disney Gallery: The Book of Boba Fett","2022-05-04","doc"],
  ["tt19896784","s","Light & Magic","2022-07-27","doc"],
  ["tt21860836","m","Obi-Wan Kenobi: A Jedi's Return","2022-09-08","doc"],
  ["tt13021790","m","A Disturbance in the Force","2023-12-05","doc"],
  ["tt41027540","s","Star Wars: Icons of the Force","2025-12-15","doc"],
];

// Story order, earliest in the timeline first. Leaves out Lego, Visions, shorts and documentaries, which have no fixed place.
const STORY = [
  "tt20674124", // Young Jedi Adventures
  "tt12262202", // The Acolyte
  "tt0120915", // Episode I
  "tt20723374", // Tales of the Jedi
  "tt0121765", // Episode II
  "tt0361243", // Clone Wars (2003)
  "tt1185834", // The Clone Wars movie
  "tt0458290", // The Clone Wars
  "tt0121766", // Episode III
  "tt32019314", // Tales of the Empire
  "tt12708542", // The Bad Batch
  "tt36594331", // Maul - Shadow Lord
  "tt36414431", // Tales of the Underworld
  "tt0088510", // Droids
  "tt3778644", // Solo
  "tt8466564", // Obi-Wan Kenobi
  "tt9253284", // Andor
  "tt2930604", // Rebels
  "tt3748528", // Rogue One
  "tt0076759", // Episode IV
  "tt0080684", // Episode V
  "tt0088515", // Ewoks
  "tt0087225", // The Ewok Adventure
  "tt0089110", // The Battle for Endor
  "tt0086190", // Episode VI
  "tt8111088", // The Mandalorian
  "tt13668894", // The Book of Boba Fett
  "tt20600980", // Skeleton Crew
  "tt13622776", // Ahsoka
  "tt30825738", // The Mandalorian and Grogu
  "tt8336340", // Resistance
  "tt2488496", // Episode VII
  "tt2527336", // Episode VIII
  "tt2527338", // Episode IX
];

// Fixes for gaps and mistakes in Cinemeta.
const FIXES = {
  tt33336632: { description: "Phineas and Ferb live next door to Luke Skywalker on Tatooine, and end up chasing the Rebels across the galaxy to return the Death Star plans." },
  tt1020990: { description: "The Robot Chicken crew takes on Star Wars in a half hour of stop-motion sketches." },
  tt1334272: { description: "A second helping of Robot Chicken's stop-motion Star Wars sketches." },
  tt0458284: { description: "A documentary series on the real science and technology behind the ideas in Star Wars." },
  tt0088515: { releaseInfo: "1985-1986" },
};

TITLES.sort((a, b) => a[3] < b[3] ? -1 : a[3] > b[3] ? 1 : 0);
const ids = (...groups) => TITLES.filter((t) => groups.includes(t[4])).map((t) => t[0]);
// Rows that mix movies and shows are typed "series"; each item inside carries its own type.
const CATALOGS = [
  ["everything", "series", "Star Wars: Everything", TITLES.map((t) => t[0])],
  ["story-order", "series", "Star Wars: Story Order", STORY],
  ["movies", "movie", "Star Wars: Movies", ids("film")],
  ["shows", "series", "Star Wars: Shows", ids("show")],
  ["lego", "series", "Star Wars: Lego", ids("lego")],
  ["extras", "series", "Star Wars: Shorts, Specials & Behind the Scenes", ids("extra", "doc")],
];

const cards = new Map();
await Promise.all(TITLES.map(async ([id, t, name, day]) => {
  const type = t === "m" ? "movie" : "series";
  const r = await fetch(`https://v3-cinemeta.strem.io/meta/${type}/${id}.json`, { signal: AbortSignal.timeout(30000) });
  const m = r.ok && (await r.json()).meta;
  if (!m?.name) throw Error(`${name} (${id}): not in Cinemeta`);
  if (!POSTERS[id]) throw Error(`${name} (${id}): no poster in starwars-posters.json`);
  cards.set(id, {
    id, type, name, poster: `https://image.tmdb.org/t/p/w500${POSTERS[id]}`, posterShape: "poster",
    background: `https://images.metahub.space/background/medium/${id}/img`,
    releaseInfo: type === "movie" ? day.slice(0, 4) : (m.releaseInfo || day.slice(0, 4)).replace("–", "-").replace(/^(\d{4})-\1$/, "$1"),
    released: day + "T00:00:00.000Z", description: m.description || "", genres: m.genres || m.genre || [], ...FIXES[id],
  });
}));

for (const [id, type, name, list] of CATALOGS) {
  await mkdir(`${OUT}/catalog/${type}`, { recursive: true });
  const metas = list.map((x) => cards.get(x));
  await writeFile(`${OUT}/catalog/${type}/${id}.json`, JSON.stringify({ metas }) + "\n");
  console.log(`${name}: ${metas.length}`);
}
await writeFile(`${OUT}/manifest.json`, JSON.stringify({
  id: "personal.star-wars", version: "1.0.2", name: "Star Wars",
  description: "Every Star Wars movie and show, plus Lego, cartoons, shorts, specials and documentaries. Uses the TMDB API but is not endorsed or certified by TMDB.",
  resources: ["catalog"], types: ["movie", "series"], idPrefixes: ["tt"],
  catalogs: CATALOGS.map(([id, type, name]) => ({ type, id, name })),
}, null, 2) + "\n");
