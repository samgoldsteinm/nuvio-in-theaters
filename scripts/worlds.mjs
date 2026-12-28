// Rebuilds the Wizarding World & Middle-earth add-on (worlds/). To add a title, add its IMDb id
// in story order. Names, covers and descriptions come from TMDB. A title that is not out yet is left out until it is.
import { byImdb, card, pool, today, writeAddon } from "./tmdb.mjs";

const WIZARDING = [
  "tt3183660", // Fantastic Beasts and Where to Find Them
  "tt4123430", // The Crimes of Grindelwald
  "tt4123432", // The Secrets of Dumbledore
  "tt0241527", // Sorcerer's Stone
  "tt0295297", // Chamber of Secrets
  "tt0304141", // Prisoner of Azkaban
  "tt0330373", // Goblet of Fire
  "tt0373889", // Order of the Phoenix
  "tt0417741", // Half-Blood Prince
  "tt0926084", // Deathly Hallows: Part 1
  "tt1201607", // Deathly Hallows: Part 2
  "tt13918446", // Harry Potter (HBO show)
  // Specials
  "tt16116174", // 20th Anniversary: Return to Hogwarts
  "tt15431326", // Hogwarts Tournament of Houses
  "tt32374361", // Wizards of Baking
  "tt7783322", // A History of Magic
  "tt11709244", // Fantastic Beasts: A Natural History
];
const MIDDLE_EARTH = [
  "tt7631058", // The Rings of Power
  "tt14824600", // The War of the Rohirrim
  "tt0903624", // An Unexpected Journey
  "tt1170358", // The Desolation of Smaug
  "tt2310332", // The Battle of the Five Armies
  "tt32328070", // The Hunt for Gollum
  "tt0120737", // The Fellowship of the Ring
  "tt0167261", // The Two Towers
  "tt0167260", // The Return of the King
  // The older cartoons
  "tt0077687", // The Hobbit (1977)
  "tt0077869", // The Lord of the Rings (1978)
  "tt0079802", // The Return of the King (1980)
];

const NAMES = { tt0241527: "Harry Potter and the Sorcerer's Stone" }; // TMDB uses the British title

const row = async (id, name, list, min) => {
  const all = await pool(list, 5, byImdb);
  const metas = [];
  for (const m of all) {
    const date = m.release_date || m.first_air_date;
    if (!date || date > today) console.log("not out yet:", m.title || m.name, date);
    else if (!m.poster_path) throw Error(`${m.title || m.name}: no poster`);
    else metas.push(card(m, { name: NAMES[m.imdb_id] }));
  }
  return { id, type: "series", name, min, metas };
};

await writeAddon(process.env.OUT_DIR || "worlds", {
  id: "personal.worlds",
  name: "Wizarding World & Middle-earth",
  description: "Every Harry Potter, Fantastic Beasts, Lord of the Rings and Hobbit movie and show, in story order.",
  rows: [
    await row("wizarding-world", "Wizarding World", WIZARDING, 15),
    await row("middle-earth", "Middle-earth", MIDDLE_EARTH, 11),
  ],
});
