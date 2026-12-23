// Het eiland (BACKLOG D30, M-03): season 2 of "Mijn park". It opens the first time a child has
// earned every season-1 animal (2000 ★), counted from the stars of that moment (the parent's
// choice: a child far past 2000 starts fresh instead of getting many chapters at once). Every
// ISLAND_STEP stars after that brings an island animal and a chapter. The island is a second grid
// with its own shop; the spaarpot and the spaardoel are shared with the park (js/park.js).
//
// profile.island = { items, animalTiles, storyRead, land, startStars } (the park's shape, without
// saveFor; startStars: the earned stars when the island opened).

const SEASON_2_FROM = STAR_MILESTONES[STAR_MILESTONES.length - 1];
const ISLAND_STEP = 250;

// Only emoji up to Emoji 13.0, which the oldest iPad (iOS 15) shows. No names of the family's children.
const ISLAND_ANIMALS = [
  { emoji: '\u{1F99C}', name: 'Papegaai Pien' }, { emoji: '\u{1F412}', name: 'Aap Abel' },
  { emoji: '\u{1F9A9}', name: 'Flamingo Flo' }, { emoji: '\u{1F980}', name: 'Krab Kees' },
  { emoji: '\u{1F9A6}', name: 'Otter Otje' }, { emoji: '\u{1F9A5}', name: 'Luiaard Lot' },
  { emoji: '\u{1F40A}', name: 'Krokodil Kai' }, { emoji: '\u{1F998}', name: 'Kangoeroe Kim' },
  { emoji: '\u{1F418}', name: 'Olifant Oscar' }, { emoji: '\u{1F988}', name: 'Haai Hidde' },
  { emoji: '\u{1F405}', name: 'Tijger Teun' }, { emoji: '\u{1F99A}', name: 'Pauw Pepijn' }
];

// The strandtentje. `chapter` as in the park's shop; prices in the same bands.
const ISLAND_ITEMS = [
  { id: 'schelp', emoji: '\u{1F41A}', name: 'Schelp', price: 3, chapter: 0 },
  { id: 'hibiscus', emoji: '\u{1F33A}', name: 'Tropische bloem', price: 3, chapter: 0 },
  { id: 'kokosnoot', emoji: '\u{1F965}', name: 'Kokosnoot', price: 4, chapter: 0 },
  { id: 'parasol', emoji: '\u26F1\uFE0F', name: 'Parasol', price: 8, chapter: 0 },
  { id: 'bananen', emoji: '\u{1F34C}', name: 'Bananen', price: 4, chapter: 1 },
  { id: 'ananas', emoji: '\u{1F34D}', name: 'Ananas', price: 5, chapter: 1 },
  { id: 'hut', emoji: '\u{1F6D6}', name: 'Hut', price: 30, chapter: 2 },
  { id: 'vlieger', emoji: '\u{1FA81}', name: 'Vlieger', price: 10, chapter: 3 },
  { id: 'anker', emoji: '\u2693', name: 'Anker', price: 12, chapter: 4 },
  { id: 'hengel', emoji: '\u{1F3A3}', name: 'Hengel', price: 8, chapter: 5 },
  { id: 'cactus', emoji: '\u{1F335}', name: 'Cactus', price: 5, chapter: 6 },
  { id: 'watermeloen', emoji: '\u{1F349}', name: 'Watermeloen', price: 4, chapter: 6 },
  { id: 'stenen-hoofd', emoji: '\u{1F5FF}', name: 'Stenen hoofd', price: 45, chapter: 7 },
  { id: 'boemerang', emoji: '\u{1FA83}', name: 'Boemerang', price: 15, chapter: 8 },
  { id: 'munt', emoji: '\u{1FA99}', name: 'Gouden munt', price: 10, chapter: 9 },
  { id: 'piratenvlag', emoji: '\u{1F3F4}\u200D\u2620\uFE0F', name: 'Piratenvlag', price: 25, chapter: 10 },
  { id: 'speedboot', emoji: '\u{1F6A4}', name: 'Speedboot', price: 90, chapter: 10 },
  { id: 'edelsteen', emoji: '\u{1F48E}', name: 'Edelsteen', price: 60, chapter: 11 },
  { id: 'schatkaart', emoji: '\u{1F5FA}\uFE0F', name: 'Schatkaart', price: 30, chapter: 11 },
  { id: 'circustent', emoji: '\u{1F3AA}', name: 'Circustent', price: 150, chapter: 12 },
  { id: 'achtbaan', emoji: '\u{1F3A2}', name: 'Achtbaan', price: 250, chapter: 12 }
];

const ISLAND_LAND = { id: 'strandgrond', emoji: '\u{1F7E8}', name: 'Stuk strand', chapter: 0 };

// The secret word: island animals 1-11 each bring one letter, in this order of places, so the word
// can't be guessed from the first letters. Chapter text shows it as {woord}: "_ R _ E _ _ _ _ H _ _".
const ISLAND_WORD = 'VRIENDSCHAP';
const ISLAND_WORD_ORDER = [3, 8, 1, 10, 5, 0, 7, 4, 9, 2, 6];

// "Een brief in een fles". Chapter 0 opens the island; chapter n arrives with island animal n and
// ends with a hint about the next one. The grandparents as in season 1 (D18): opa Peter and oma Elly
// keep the shop, Opa Kip and Opa Haan once hid the word here as boys.
const ISLAND_STORY = [
  {
    title: 'Een brief in een fles',
    text: 'Het feest in het park is net voorbij, als er iets op het strand aanspoelt. Een fles! Er zit een briefje in: "Help! Op ons eiland is het stil geworden. Niemand speelt meer samen." Wim de walvis spuit een hoge straal water. "Ik ken dat eiland," zegt hij. "Klim maar op mijn rug, {naam}!" Opa Peter en oma Elly pakken snel hun spullen. "Wij gaan mee," zegt oma Elly. "Op een eiland is altijd een winkeltje nodig." Opa Kip en Opa Haan kijken elkaar geheimzinnig aan. "Dat eiland..." mompelt Opa Kip. Dan zwemt Wim weg, de zee op. Als ze aankomen, roept iets hoog in een palmboom: "Hallo! Hallo!"'
  },
  {
    title: 'Hallo! Hallo!',
    text: 'Op het strand landt een vogel in alle kleuren. "Hallo! Hallo! Ik ben Pien!" kwettert de papegaai. "Fijn dat je er bent. Iedereen op het eiland zit alleen in zijn eigen hoekje." Pien vliegt naar een groot stenen hoofd. Daarop zit een rij van elf gaatjes. Erboven staat: "Vind het woord, en het eiland wordt weer vrolijk." Pien geeft {naam} een schelp met een letter erop. Het geheime woord tot nu toe: {woord}. Uit de bomen klinkt gegiechel. Er valt een banaan naar beneden. Plok!'
  },
  {
    title: 'Bananen uit de lucht',
    text: 'Tussen de bladeren hangt een aap aan zijn staart. "Hihi, raak!" zegt hij. "Ik ben Abel. Sorry, ik gooi met bananen als ik me verveel." Abel verveelt zich heel erg, want niemand wil met hem spelen. "Wil jij mijn vriend zijn, {naam}?" Natuurlijk! Blij geeft Abel de tweede schelp. Het geheime woord: {woord}. Op het strand bouwen opa Peter en oma Elly ondertussen een strandtentje. En bij het water staat iets roze... op één been.'
  },
  {
    title: 'Op één been',
    text: 'Bij het water staat een flamingo. "Ik ben Flo," zegt ze deftig. "Ik ben de mooiste van het eiland. Maar wat heb je daaraan als niemand komt kijken?" Flo laat {naam} zien hoe je op één been staat. Wiebel, wiebel... plons! Flo moet lachen. Zo hard heeft ze in lange tijd niet gelachen. Ze geeft de derde schelp. Het geheime woord: {woord}. Langs de rotsen loopt iets scheef. Knip, knip!'
  },
  {
    title: 'Knip, knip',
    text: 'Achter een rots zit een krab. "Knip, knip, wie is daar?" "Ik ben {naam}," zeg jij. "En ik ben Kees," bromt de krab. "Ik loop altijd scheef. Daarom lachen ze me uit." "Scheef lopen is juist handig," zegt {naam}. "Zo kun je twee kanten op kijken!" Daar had Kees nog nooit aan gedacht. Trots geeft hij de vierde schelp. Het geheime woord: {woord}. In de rivier spettert het. Iemand drijft daar op haar rug.'
  },
  {
    title: 'Een steen op haar buik',
    text: 'In de rivier drijft een otter op haar rug. Op haar buik ligt een platte steen. "Ik ben Otje," zegt ze. "Met mijn steen kraak ik schelpen open. Kijk maar!" Krak! In de schelp zit... de vijfde letter! Het geheime woord: {woord}. Otje wijst naar de achterkant van het stenen hoofd. Daar staan twee namen, heel klein: Opa Kip en Opa Haan. {naam} kijkt verbaasd. Hoe kan dat nou? Boven in een boom hangt iets heel langzaam heen en weer.'
  },
  {
    title: 'Heel... langzaam',
    text: 'Boven in de boom hangt een luiaard. "Goeie... mor... gen," zegt ze heel langzaam. "Ik... ben... Lot." Lot doet over alles heel lang. Ook over vertellen. "Lang... geleden... kwamen... twee... jongens... met... een... bootje," zegt ze. "Zij... maakten... het... stenen... hoofd." Twee jongens? Wie waren dat? Lot laat de zesde schelp vallen. Het geheime woord: {woord}. In het moeras drijft een boomstam. Maar wacht... die boomstam heeft ogen!'
  },
  {
    title: 'De boomstam met ogen',
    text: 'De boomstam is een krokodil! "Niet bang zijn," zegt hij met een grote grijns. "Ik ben Kai. Ik zie er eng uit, maar ik eet alleen fruit." Niemand gelooft Kai, daarom is hij altijd alleen. {naam} geeft hem een stuk ananas uit het strandtentje. Kai smult ervan. "Eindelijk iemand die niet wegrent!" Hij geeft de zevende schelp. Het geheime woord: {woord}. Over het zand komen grote voetstappen aan. Boing, boing, boing!'
  },
  {
    title: 'Boing, boing!',
    text: 'Boing! Daar springt een kangoeroe. "Hoi, ik ben Kim!" In haar buidel zit een stapel oude foto\'s. Op één foto staan twee jongens bij het stenen hoofd. De ene jongen heeft een kippenveer op zijn pet, de andere een hanenveer. "Dat zijn Opa Kip en Opa Haan!" roept {naam}. "Toen ze nog klein waren!" Kim geeft de achtste schelp. Het geheime woord: {woord}. Achter de heuvel toetert iets. Toeteroe!'
  },
  {
    title: 'Een olifant vergeet nooit',
    text: 'Achter de heuvel staat een olifant. "Toeteroe! Ik ben Oscar," zegt hij. "Een olifant vergeet nooit iets. Ik weet nog precies hoe vrolijk het hier vroeger was." Oscar vertelt over feesten op het strand, met muziek en zandkastelen. "Maar toen kregen we ruzie over wie de belangrijkste was. Dom, hè?" Hij spuit een fontein van water en geeft de negende schelp. Het geheime woord: {woord}. In de zee draait een grijze vin rondjes.'
  },
  {
    title: 'Een vin in de golven',
    text: 'De vin is van een haai. Iedereen zwemt hard weg. Maar de haai roept: "Wacht! Ik ben Hidde. Ik wil alleen maar tikkertje spelen!" {naam} zwemt niet weg. Samen spelen ze tikkertje in de golven, en Wim de walvis doet mee. Hidde is zo blij dat hij een kunstje doet: een sprong door een ring van zeewier. Hij geeft de tiende schelp. Het geheime woord: {woord}. Nog één letter! Diep in de jungle klinkt gebrul.'
  },
  {
    title: 'Gebrul in de jungle',
    text: 'In de jungle ligt een tijger. Hij brult, maar zijn ogen kijken verdrietig. "Ik ben Teun," zegt hij. "Ik was de baas van het eiland. Maar baas zijn is saai als je geen vrienden hebt." {naam} neemt Teun mee naar het strand. Daar bouwen Abel, Flo en Kees samen een zandkasteel. Teun bouwt mee. Dan geeft hij de laatste schelp. Het woord is compleet: {woord}! Boven op het stenen hoofd klinkt een prachtig geluid.'
  },
  {
    title: 'Het woord van het eiland',
    text: 'Boven op het stenen hoofd zit een pauw. Hij spreidt zijn staart: wel honderd kleuren! "Ik ben Pepijn," zegt hij. "Ik heb die fles gestuurd. Ik hoopte dat iemand het woord zou vinden." {naam} legt de schelpen in de gaatjes: {woord}. Het stenen hoofd begint te glimlachen! Alle dieren komen naar het strand. Dan vaart er een bootje aan. Daar zijn Opa Kip en Opa Haan! "Dit woord hebben wij hier lang geleden verstopt," zegt Opa Haan. "Voor als het eiland het ooit nodig had." Opa Peter en oma Elly delen kokosmelk uit. Het eiland is weer vrolijk. Wordt vervolgd...'
  }
];

function islandStart(profile) {
  const start = profile && profile.island && profile.island.startStars;
  return Number.isFinite(start) ? start : null;
}

function islandAnimalsAt(profile, stars) {
  const start = islandStart(profile);
  if (start === null) return 0;
  return Math.max(0, Math.min(ISLAND_ANIMALS.length, Math.floor((stars - start) / ISLAND_STEP)));
}

// Opens the island the first time a child has every season-1 animal. Returns true when it opened
// now (the caller saves).
function ensureIsland(profile) {
  if (islandStart(profile) !== null || (profile.stars || 0) < SEASON_2_FROM) return false;
  profile.island = Object.assign({ items: [], animalTiles: {}, storyRead: 0, land: [] }, profile.island || {},
    { startStars: profile.stars || 0 });
  return true;
}

// The secret word after `chapter`: the letters found so far, the rest as _. Read aloud as the letters.
function islandWord(chapter, forSpeech) {
  const found = new Set(ISLAND_WORD_ORDER.slice(0, Math.min(chapter, ISLAND_WORD.length)));
  if (found.size === ISLAND_WORD.length) return forSpeech ? ISLAND_WORD.toLowerCase() : ISLAND_WORD;
  const letters = ISLAND_WORD.split('');
  if (forSpeech) {
    const known = letters.filter((letter, i) => found.has(i));
    return known.length > 1 ? `de letters ${known.slice(0, -1).join(', ')} en ${known[known.length - 1]}` : `de letter ${known[0]}`;
  }
  return letters.map((letter, i) => (found.has(i) ? letter : '_')).join('\u00a0'); // kept on one line
}

const ISLAND_AREA = {
  key: 'island',
  title: 'Het eiland van',
  switchLabel: '\u{1F3DD}\uFE0F Mijn eiland', // 🏝️
  backLabel: 'Naar mijn eiland',
  gridClass: 'island',
  inName: 'op je eiland',
  yourName: 'je eiland',
  shopName: 'Strandtentje van opa Peter en oma Elly',
  storyEmoji: '\u{1F37E}', // 🍾 the bottle
  animals: ISLAND_ANIMALS,
  story: ISLAND_STORY,
  items: ISLAND_ITEMS,
  land: ISLAND_LAND,
  step: ISLAND_STEP,
  opened: (profile) => islandStart(profile) !== null,
  animalCount: (profile) => islandAnimalsAt(profile, profile.stars || 0),
  nextAnimalAt: (profile) => {
    const count = islandAnimalsAt(profile, profile.stars || 0);
    return count < ISLAND_ANIMALS.length ? islandStart(profile) + (count + 1) * ISLAND_STEP : null;
  },
  fillText: (text, chapter, forSpeech) => text.replace(/\{woord\}/g, () => islandWord(chapter, forSpeech))
};
AREAS.push(ISLAND_AREA);

// The island animals the stars since `starsBefore` brought.
function islandAnimalsBetween(profile, starsBefore) {
  return ISLAND_ANIMALS.slice(islandAnimalsAt(profile, starsBefore), islandAnimalsAt(profile, profile.stars || 0));
}
