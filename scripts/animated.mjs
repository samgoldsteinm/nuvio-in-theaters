// Rebuilds the Animated Movies add-on (animated/) from TMDB: popular ones first, then a row per studio, newest first.
// New movies join on their own. EXTRA adds titles TMDB files under another studio; SKIP drops TV specials,
// films a studio only helped with, and one adults-only cartoon.
import { byImdb, card, discover, pool, tmdb, today, writeAddon } from "./tmdb.mjs";

const DISNEY_CLASSICS = [
  "tt0029583", // Snow White and the Seven Dwarfs
  "tt0032910", // Pinocchio
  "tt0032455", // Fantasia
  "tt0033563", // Dumbo
  "tt0034492", // Bambi
  "tt0036326", // Saludos Amigos
  "tt0038166", // The Three Caballeros
  "tt0038718", // Make Mine Music
  "tt0039404", // Fun and Fancy Free
  "tt0040580", // Melody Time
  "tt0041094", // The Adventures of Ichabod and Mr. Toad
  "tt0042332", // Cinderella
  "tt0043274", // Alice in Wonderland
  "tt0046183", // Peter Pan
  "tt0048280", // Lady and the Tramp
  "tt0053285", // Sleeping Beauty
  "tt0055254", // One Hundred and One Dalmatians
  "tt0057546", // The Sword in the Stone
  "tt0061852", // The Jungle Book
  "tt0065421", // The Aristocats
  "tt0070608", // Robin Hood
  "tt0076363", // The Many Adventures of Winnie the Pooh
  "tt0076618", // The Rescuers
  "tt0082406", // The Fox and the Hound
  "tt0088814", // The Black Cauldron
  "tt0091149", // The Great Mouse Detective
  "tt0095776", // Oliver & Company
  "tt0097757", // The Little Mermaid
  "tt0100477", // The Rescuers Down Under
  "tt0101414", // Beauty and the Beast
  "tt0103639", // Aladdin (1992 Disney film)
  "tt0110357", // The Lion King
  "tt0114148", // Pocahontas
  "tt0116583", // The Hunchback of Notre Dame
  "tt0119282", // Hercules
  "tt0120762", // Mulan
  "tt0120855", // Tarzan
  "tt0120910", // Fantasia 2000
  "tt0130623", // Dinosaur
  "tt0120917", // The Emperor's New Groove
  "tt0230011", // Atlantis: The Lost Empire
  "tt0275847", // Lilo & Stitch
  "tt0133240", // Treasure Planet
  "tt0328880", // Brother Bear
  "tt0299172", // Home on the Range
  "tt0371606", // Chicken Little
];
// Nausicaa was made just before Studio Ghibli was founded, and is always counted with it. Its IMDb id leads to
// "Warriors of the Wind", an old cut-down version, on TMDB, so it is fetched by TMDB number instead.
const NAUSICAA = { ...(await tmdb("/movie/81")), imdb_id: "tt0087544" };
const SKIP = new Set([
  "Buzz Lightyear of Star Command: The Adventure Begins", "Ghost in the Shell 2: Innocence", "Fixed", "Shrek's Thrilling Tales",
  "How to Train Your Dragon: Homecoming", "Madly Madagascar", "Puss in Boots: The Three Diablos",
  "Kung Fu Panda: Secrets of the Masters", "Mutant Pumpkins from Outer Space", "Ice Age: The Great Egg-Scapade",
]);

const find = async (params, pages, votes) => (await discover({
  with_genres: "16", "with_runtime.gte": "60", "vote_count.gte": String(votes), "primary_release_date.lte": today, ...params,
}, pages)).filter((m) => /^tt\d+$/.test(m.imdb_id || "") && m.poster_path && m.release_date && m.release_date <= today && !SKIP.has(m.title));

const studio = async (id, name, companies, min, { votes = 50, extra = [], also = [] } = {}) => {
  const movies = await find({ with_companies: companies.join("|"), sort_by: "primary_release_date.desc" }, 6, votes);
  const have = new Set(movies.map((m) => m.imdb_id));
  movies.push(...also, ...await pool(extra.filter((x) => !have.has(x)), 5, byImdb));
  movies.sort((a, b) => (a.release_date < b.release_date ? 1 : -1));
  return { id, type: "movie", name, min, metas: movies.map((m) => card(m)) };
};

const popular = (await find({ sort_by: "popularity.desc" }, 2, 300)).sort((a, b) => b.popularity - a.popularity);

await writeAddon(process.env.OUT_DIR || "animated", {
  id: "personal.animated",
  name: "Animated Movies",
  description: "Popular animated movies, plus Disney, Pixar, DreamWorks, Studio Ghibli, Illumination, Sony and more, each in its own row.",
  rows: [
    { id: "popular", type: "movie", name: "Animated: Popular Now", min: 25, metas: popular.map((m) => card(m)) },
    await studio("disney", "Animated: Disney", [6125], 60, { extra: DISNEY_CLASSICS }),
    await studio("pixar", "Animated: Pixar", [3], 28),
    await studio("dreamworks", "Animated: DreamWorks", [521], 45),
    await studio("ghibli", "Animated: Studio Ghibli", [10342], 22, { also: [NAUSICAA] }),
    await studio("illumination", "Animated: Illumination", [6704], 15),
    await studio("sony", "Animated: Sony", [2251], 24),
    // Blue Sky, Laika, Aardman, Warner Animation Group, Nickelodeon, Paramount Animation
    await studio("more", "Animated: More Studios", [9383, 11537, 297, 25120, 2348, 24955], 45, { votes: 200 }),
  ],
});
