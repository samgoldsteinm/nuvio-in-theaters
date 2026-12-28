// Rebuilds the Award Winners add-on (awards/). After each Oscars, add the new winners' IMDb ids at the end of each list.
// Lists are in ceremony order, oldest first, and shown newest first. Names, covers and descriptions come from TMDB.
import { byImdb, card, pool, writeAddon } from "./tmdb.mjs";

const PICTURE = [
  "tt0018578", // Wings
  "tt0019729", // The Broadway Melody
  "tt0020629", // All Quiet on the Western Front
  "tt0021746", // Cimarron
  "tt0022958", // Grand Hotel
  "tt0023876", // Cavalcade
  "tt0025316", // It Happened One Night
  "tt0026752", // Mutiny on the Bounty
  "tt0027698", // The Great Ziegfeld
  "tt0029146", // The Life of Emile Zola
  "tt0030993", // You Can't Take It with You
  "tt0031381", // Gone with the Wind
  "tt0032976", // Rebecca
  "tt0033729", // How Green Was My Valley
  "tt0035093", // Mrs. Miniver
  "tt0034583", // Casablanca
  "tt0036872", // Going My Way
  "tt0037884", // The Lost Weekend
  "tt0036868", // The Best Years of Our Lives
  "tt0039416", // Gentleman's Agreement
  "tt0040416", // Hamlet
  "tt0041113", // All the King's Men
  "tt0042192", // All About Eve
  "tt0043278", // An American in Paris
  "tt0044672", // The Greatest Show on Earth
  "tt0045793", // From Here to Eternity
  "tt0047296", // On the Waterfront
  "tt0048356", // Marty
  "tt0048960", // Around the World in 80 Days
  "tt0050212", // The Bridge on the River Kwai
  "tt0051658", // Gigi
  "tt0052618", // Ben-Hur
  "tt0053604", // The Apartment
  "tt0055614", // West Side Story
  "tt0056172", // Lawrence of Arabia
  "tt0057590", // Tom Jones
  "tt0058385", // My Fair Lady
  "tt0059742", // The Sound of Music
  "tt0060665", // A Man for All Seasons
  "tt0061811", // In the Heat of the Night
  "tt0063385", // Oliver!
  "tt0064665", // Midnight Cowboy
  "tt0066206", // Patton
  "tt0067116", // The French Connection
  "tt0068646", // The Godfather
  "tt0070735", // The Sting
  "tt0071562", // The Godfather Part II
  "tt0073486", // One Flew Over the Cuckoo's Nest
  "tt0075148", // Rocky
  "tt0075686", // Annie Hall
  "tt0077416", // The Deer Hunter
  "tt0079417", // Kramer vs. Kramer
  "tt0081283", // Ordinary People
  "tt0082158", // Chariots of Fire
  "tt0083987", // Gandhi
  "tt0086425", // Terms of Endearment
  "tt0086879", // Amadeus
  "tt0089755", // Out of Africa
  "tt0091763", // Platoon
  "tt0093389", // The Last Emperor
  "tt0095953", // Rain Man
  "tt0097239", // Driving Miss Daisy
  "tt0099348", // Dances With Wolves
  "tt0102926", // The Silence of the Lambs
  "tt0105695", // Unforgiven
  "tt0108052", // Schindler's List
  "tt0109830", // Forrest Gump
  "tt0112573", // Braveheart
  "tt0116209", // The English Patient
  "tt0120338", // Titanic
  "tt0138097", // Shakespeare in Love
  "tt0169547", // American Beauty
  "tt0172495", // Gladiator
  "tt0268978", // A Beautiful Mind
  "tt0299658", // Chicago
  "tt0167260", // The Lord of the Rings: The Return of the King
  "tt0405159", // Million Dollar Baby
  "tt0375679", // Crash
  "tt0407887", // The Departed
  "tt0477348", // No Country for Old Men
  "tt1010048", // Slumdog Millionaire
  "tt0887912", // The Hurt Locker
  "tt1504320", // The King's Speech
  "tt1655442", // The Artist
  "tt1024648", // Argo
  "tt2024544", // 12 Years a Slave
  "tt2562232", // Birdman
  "tt1895587", // Spotlight
  "tt4975722", // Moonlight
  "tt5580390", // The Shape of Water
  "tt6966692", // Green Book
  "tt6751668", // Parasite
  "tt9770150", // Nomadland
  "tt10366460", // CODA
  "tt6710474", // Everything Everywhere All at Once
  "tt15398776", // Oppenheimer
  "tt28607951", // Anora
  "tt30144839", // One Battle After Another
];
const ANIMATED = [
  "tt0126029", // Shrek
  "tt0245429", // Spirited Away
  "tt0266543", // Finding Nemo
  "tt0317705", // The Incredibles
  "tt0312004", // Wallace & Gromit: The Curse of the Were-Rabbit
  "tt0366548", // Happy Feet
  "tt0382932", // Ratatouille
  "tt0910970", // WALL-E
  "tt1049413", // Up
  "tt0435761", // Toy Story 3
  "tt1192628", // Rango
  "tt1217209", // Brave
  "tt2294629", // Frozen
  "tt2245084", // Big Hero 6
  "tt2096673", // Inside Out
  "tt2948356", // Zootopia
  "tt2380307", // Coco
  "tt4633694", // Spider-Man: Into the Spider-Verse
  "tt1979376", // Toy Story 4
  "tt2948372", // Soul
  "tt2953050", // Encanto
  "tt1488589", // Guillermo del Toro's Pinocchio
  "tt6587046", // The Boy and the Heron
  "tt4772188", // Flow
  "tt14205554", // KPop Demon Hunters
];
const INTERNATIONAL = [
  "tt0047528", // La Strada
  "tt0050783", // Nights of Cabiria
  "tt0050706", // Mon Oncle
  "tt0053146", // Black Orpheus
  "tt0053976", // The Virgin Spring
  "tt0055499", // Through a Glass Darkly
  "tt0055910", // Sundays and Cybele
  "tt0056801", // 8½
  "tt0057171", // Yesterday, Today and Tomorrow
  "tt0059527", // The Shop on Main Street
  "tt0061138", // A Man and a Woman
  "tt0060802", // Closely Watched Trains
  "tt0063794", // War and Peace
  "tt0065234", // Z
  "tt0065889", // Investigation of a Citizen Above Suspicion
  "tt0065777", // The Garden of the Finzi-Continis
  "tt0068361", // The Discreet Charm of the Bourgeoisie
  "tt0070460", // Day for Night
  "tt0071129", // Amarcord
  "tt0071411", // Dersu Uzala
  "tt0074972", // Black and White in Color
  "tt0076348", // Madame Rosa
  "tt0078122", // Get Out Your Handkerchiefs
  "tt0078875", // The Tin Drum
  "tt0079579", // Moscow Does Not Believe in Tears
  "tt0082736", // Mephisto
  "tt0084874", // Begin the Beguine
  "tt0083922", // Fanny and Alexander
  "tt0087144", // Dangerous Moves
  "tt0089276", // The Official Story
  "tt0090576", // The Assault
  "tt0092603", // Babette's Feast
  "tt0093713", // Pelle the Conqueror
  "tt0095765", // Cinema Paradiso
  "tt0100470", // Journey of Hope
  "tt0102426", // Mediterraneo
  "tt0104507", // Indochine
  "tt0103791", // Belle Époque
  "tt0111579", // Burnt by the Sun
  "tt0112379", // Antonia's Line
  "tt0116790", // Kolya
  "tt0119448", // Character
  "tt0118799", // Life Is Beautiful
  "tt0185125", // All About My Mother
  "tt0190332", // Crouching Tiger, Hidden Dragon
  "tt0283509", // No Man's Land
  "tt0161860", // Nowhere in Africa
  "tt0338135", // The Barbarian Invasions
  "tt0369702", // The Sea Inside
  "tt0468565", // Tsotsi
  "tt0405094", // The Lives of Others
  "tt0813547", // The Counterfeiters
  "tt1069238", // Departures
  "tt1305806", // The Secret in Their Eyes
  "tt1340107", // In a Better World
  "tt1832382", // A Separation
  "tt1602620", // Amour
  "tt2358891", // The Great Beauty
  "tt2718492", // Ida
  "tt3808342", // Son of Saul
  "tt5186714", // The Salesman
  "tt5639354", // A Fantastic Woman
  "tt6155172", // Roma
  "tt6751668", // Parasite
  "tt10288566", // Another Round
  "tt14039582", // Drive My Car
  "tt1016150", // All Quiet on the Western Front
  "tt7160372", // The Zone of Interest
  "tt14961016", // I'm Still Here
  "tt27714581", // Sentimental Value
];

const row = async (id, name, list) => ({
  id, type: "movie", name, min: list.length,
  metas: (await pool(list.toReversed(), 5, byImdb)).map((m) => {
    if (m.tv || !m.poster_path) throw Error(`${m.imdb_id} ${m.title || m.name}: not a movie or no poster`);
    return card(m);
  }),
});

await writeAddon(process.env.OUT_DIR || "awards", {
  id: "personal.awards",
  name: "Award Winners",
  description: "Every Oscar winner for Best Picture, Best Animated Feature and Best International Feature, newest first.",
  rows: [
    await row("best-picture", "Oscars: Best Picture", PICTURE),
    await row("best-animated", "Oscars: Best Animated Feature", ANIMATED),
    await row("best-international", "Oscars: Best International Feature", INTERNATIONAL),
  ],
});
