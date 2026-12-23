// "Mijn park" (BACKLOG D18, M-02): every child builds their own animal park with the stars they
// earn, and a running story tells why the animals come back.
//
// Two kinds of stars: profile.stars counts every star ever earned and never goes down; the animals
// (motivation.js), the story chapters and the family goal follow it. Buying only empties the
// spaarpot: what is left of the earned stars after the prices of everything bought. So buying
// never takes away an animal or a chapter.
//
// profile.park = { items: [{ id, price, tile }], animalTiles: { animalIndex: tile }, storyRead, saveFor,
//   land: [price paid for each stuk grond] }
// The price paid is stored with each item and piece of land, so the spaarpot stays right if a price
// changes later.

const PARK_COLUMNS = 6;
const PARK_START_ROWS = 3;
// Every new animal opens one more row ("a new piece of park"), up to this many.
const PARK_MAX_ROWS = 10;

// Een stuk grond (BACKLOG D29): one more row, bought with stars, in the shop once less than a row
// is free. Each piece costs more than the one before, so a full spaarpot buys room, not endless room.
const LAND = { id: 'grond', emoji: '\u{1F7EB}', name: 'Stuk grond', chapter: 0 };
const LAND_FIRST_PRICE = 50;
const LAND_PRICE_STEP = 25;

// The shop. `chapter`: the story chapter that brings the item into the shop (0 = from the start).
// Small 3-10 (something after every session), middle 25-60 (save 1-2 sessions), big 80-250
// (save 1-2 weeks). Only emoji up to Emoji 13.0, which the oldest iPad (iOS 15) shows.
const PARK_ITEMS = [
  { id: 'tulp', emoji: '🌷', name: 'Tulp', price: 3, chapter: 0 },
  { id: 'madelief', emoji: '🌼', name: 'Bloem', price: 3, chapter: 0 },
  { id: 'rots', emoji: '🪨', name: 'Rots', price: 5, chapter: 0 },
  { id: 'boom', emoji: '🌳', name: 'Boom', price: 8, chapter: 0 },
  { id: 'bankje', emoji: '🪑', name: 'Bankje', price: 10, chapter: 0 },
  { id: 'kip', emoji: '🐔', name: 'Kip', price: 6, chapter: 0 },
  { id: 'haan', emoji: '🐓', name: 'Haan', price: 6, chapter: 0 },
  { id: 'paddenstoel', emoji: '🍄', name: 'Paddenstoel', price: 4, chapter: 1 },
  { id: 'boomstam', emoji: '🪵', name: 'Boomstam', price: 6, chapter: 1 },
  { id: 'den', emoji: '🌲', name: 'Dennenboom', price: 8, chapter: 1 },
  { id: 'lantaarn', emoji: '🏮', name: 'Lantaarn', price: 10, chapter: 2 },
  { id: 'telescoop', emoji: '🔭', name: 'Telescoop', price: 45, chapter: 2 },
  { id: 'plantje', emoji: '🌱', name: 'Plantje', price: 3, chapter: 3 },
  { id: 'sla', emoji: '🥬', name: 'Moestuin', price: 6, chapter: 3 },
  { id: 'potplant', emoji: '🪴', name: 'Potplant', price: 7, chapter: 3 },
  { id: 'vijver', emoji: '🌊', name: 'Vijver', price: 40, chapter: 4 },
  { id: 'fontein', emoji: '⛲', name: 'Fontein', price: 90, chapter: 4 },
  { id: 'kaars', emoji: '🕯️', name: 'Kaarsje', price: 5, chapter: 5 },
  { id: 'tent', emoji: '⛺', name: 'Tent', price: 30, chapter: 5 },
  { id: 'bamboe', emoji: '🎋', name: 'Bamboe', price: 6, chapter: 6 },
  { id: 'bed', emoji: '🛏️', name: 'Bed', price: 25, chapter: 6 },
  { id: 'palmboom', emoji: '🌴', name: 'Palmboom', price: 10, chapter: 7 },
  { id: 'reuzenrad', emoji: '🎡', name: 'Reuzenrad', price: 200, chapter: 7 },
  { id: 'zeilboot', emoji: '⛵', name: 'Zeilboot', price: 45, chapter: 8 },
  { id: 'strand', emoji: '🏖️', name: 'Strand', price: 60, chapter: 8 },
  { id: 'bladeren', emoji: '🍂', name: 'Bladerhoop', price: 3, chapter: 9 },
  { id: 'appel', emoji: '🍎', name: 'Appel', price: 4, chapter: 9 },
  { id: 'riet', emoji: '🌿', name: 'Riet', price: 4, chapter: 10 },
  { id: 'kano', emoji: '🛶', name: 'Kano', price: 35, chapter: 10 },
  { id: 'regenboog', emoji: '🌈', name: 'Regenboog', price: 120, chapter: 11 },
  { id: 'kasteel', emoji: '🏰', name: 'Kasteel', price: 250, chapter: 11 },
  { id: 'kampvuur', emoji: '🔥', name: 'Kampvuur', price: 15, chapter: 12 },
  { id: 'vulkaan', emoji: '🌋', name: 'Vulkaan', price: 180, chapter: 12 },
  { id: 'bloesem', emoji: '🌸', name: 'Bloesem', price: 4, chapter: 13 },
  { id: 'zonnebloem', emoji: '🌻', name: 'Zonnebloem', price: 4, chapter: 13 },
  { id: 'draaimolen', emoji: '🎠', name: 'Draaimolen', price: 150, chapter: 13 },
  { id: 'vuurwerk', emoji: '🎆', name: 'Vuurwerk', price: 80, chapter: 14 },
  { id: 'eiland', emoji: '🏝️', name: 'Eilandje', price: 220, chapter: 14 }
];

// "Het vergeten park". Chapter 0 opens the park; chapter n arrives with animal n (COLLECTION[n - 1]
// in motivation.js) and ends with a hint about the next animal, to make the child curious.
// {naam} becomes the child's name. Short sentences: the youngest listen with 🔊. The children's own
// grandparents play along (the parent's choice, D18): Opa Kip and Opa Haan built the park and hid
// the treasure hunt, opa Peter and oma Elly keep the shop. They are alive and well in the story:
// the park "slept", nobody grew old or went away.
const STORY = [
  {
    title: 'Het roestige hek',
    text: 'Achter een oude muur vindt {naam} een roestig hek. Het piept als je het openduwt. Daarachter ligt een park vol onkruid, maar er is geen dier te zien. Op de grond ligt een briefje: "Dit park slaapt al heel lang. Maak het weer mooi, dan komen de dieren terug. Elk dier neemt iets mee. Groetjes, Opa Kip en Opa Haan." Vlak bij het hek staat een klein winkeltje. "Welkom!" roepen opa Peter en oma Elly. "Hier kun je spullen kopen voor je park, met de sterren die je verdient." Ineens schiet er iets roods de struiken in. Was dat een staart?'
  },
  {
    title: 'Een vos in de struiken',
    text: 'Uit de struiken stapt een vos met een rode staart. "Ik ben Fien," zegt ze. "Ik woonde hier vroeger. Nu het park weer mooi wordt, durf ik terug te komen." Fien legt een oud papiertje neer, met een vreemd teken erop. "Dit lag in mijn hol. Wat zou het zijn?" Die nacht klinkt er hoog in een boom: oehoe, oehoe...'
  },
  {
    title: 'Oehoe!',
    text: 'In de oude boom zit een uil met grote ogen. "Ik ben Otto," zegt hij. "Laat dat papiertje eens zien." Otto kijkt er heel lang naar. "Dit is een stukje van een kaart! Opa Kip en Opa Haan hebben hem in veertien stukjes geknipt. Elk dier heeft er één." Otto geeft {naam} het tweede stukje. Nog twaalf te gaan! Die middag beweegt er iets heel langzaam door het hoge gras. Iets met een schild...'
  },
  {
    title: 'De oudste bewoner',
    text: 'Heel, heel langzaam komt er een schildpad aan. "Hallo {naam}. Ik ben Tuur, en ik ben al honderd jaar oud." Tuur kent Opa Kip en Opa Haan van vroeger. "Zij hebben dit park gebouwd," vertelt hij. "Toen lieten ze het slapen, tot er een kind zou komen dat het weer wakker maakt. En ze verstopten een schat!" Tuur geeft het derde stukje van de kaart. Bij de oude vijver komen ineens belletjes omhoog. Blub, blub, blub...'
  },
  {
    title: 'Belletjes in de vijver',
    text: 'Uit het water steekt een paarse arm. En nog een. En nog een! "Hoi! Ik ben Olly," zegt een octopus. "Ik heb acht armen, maar mijn vijver is bijna leeg." Misschien heeft het winkeltje van opa Peter en oma Elly een nieuwe vijver? Olly geeft het vierde stukje van de kaart. Er staan golven op getekend. Die nacht klinkt er een harde brul door het park. ROAAAR!'
  },
  {
    title: 'Wie brult daar?',
    text: 'Achter een rots zit een grote leeuw. Hij ziet er stoer uit. "Ik ben Leo," bromt hij. Dan fluistert hij: "Maar ik ben stiekem een beetje bang in het donker. Daarom brul ik zo hard." {naam} belooft dat er lampjes komen. Oma Elly heeft vast lantaarns in het winkeltje. Leo is zo blij dat hij het vijfde stukje van de kaart geeft. Even later ritselt het in het bamboe. Wie eet daar zo luid?'
  },
  {
    title: 'Een slaperige gast',
    text: 'In het bamboe zit een panda. Hij eet, en eet, en valt dan in slaap. Midden in een hap! "Oh, hallo," gaapt hij. "Ik ben Pim." Pim slaapt op het zesde stukje van de kaart, als een kussentje. {naam} mag het hebben, maar dan wil Pim wel een echt bed. Opa Peter weet er vast een. Boven het hek steekt ineens een heel lange nek uit. Wie is er zo groot?'
  },
  {
    title: 'Uitzicht vanaf de top',
    text: 'Over het hek kijkt een giraf. "Ik ben Gijs," zegt hij. "Van hierboven zie ik alles." Hij tilt {naam} op zijn rug. Wat een uitzicht! Achter het park ligt de zee. Dat wist niemand. Gijs heeft het zevende stukje van de kaart tussen zijn hoorntjes. Ver in zee spat het water hoog op. Daar zwemt iets snels...'
  },
  {
    title: 'Een sprong uit de zee',
    text: 'Een dolfijn springt hoog uit het water. "Hoi, ik ben Dex!" roept hij. "Leg alle stukjes van de kaart eens naast elkaar." {naam} legt ze op een rij. Het park staat erop, met overal water eromheen. "Het park ligt op een eiland!" zegt Dex. Hij geeft het achtste stukje. Onder een hoop bladeren prikt er iets. Au!'
  },
  {
    title: 'Het kistje',
    text: 'Onder de bladeren zit een egeltje. "Sorry voor het prikken," zegt ze. "Ik ben Eef, en ik graaf graag." Eef graaft en graaft en vindt iets hards: een oud houten kistje! Op het deksel staat: "Voor wie het park weer wakker maakt. Opa Kip en Opa Haan." Maar het kistje zit op slot. Eef geeft het negende stukje van de kaart. Bij de vijver klinkt het: kwaak, kwaak!'
  },
  {
    title: 'Waar is de sleutel?',
    text: 'Op een blad in de vijver zit een kikker. "Ik ben Koos," kwaakt hij. "Ik weet iets over dat kistje! Opa Kip en Opa Haan verstopten de sleutel waar het glinstert." Maar waar glinstert het in het park? Koos springt weg en laat het tiende stukje van de kaart achter. \'s Avonds glinstert er iets in het gras. Zilveren glitters, als kleine sterretjes...'
  },
  {
    title: 'Glitters in het gras',
    text: 'Een eenhoorn stapt het park in. Overal waar ze loopt, glinstert het gras. "Ik ben Elin," zegt ze zacht. Ze geeft het elfde stukje en raakt alle stukjes aan met haar hoorn. Ze gaan gloeien! Er verschijnt een kruisje op de kaart, maar je ziet het nog maar half. Er missen nog drie stukjes. Achter de heuvel stijgt warme rook op. Daar spuwt iets vuur!'
  },
  {
    title: 'Vuur achter de heuvel',
    text: 'Achter de heuvel zit een draak. Een kleine draak, met lieve ogen. "Niet schrikken," zegt ze. "Ik ben Doris. Ik spuw alleen vuur om lampjes aan te steken." Pfff! Alle lantaarns in het park gaan branden. Leo de leeuw is er heel blij mee. Doris geeft {naam} het twaalfde stukje. In het licht van de lantaarns fladderen ineens heel veel kleurige vleugels.'
  },
  {
    title: 'De weg naar de kust',
    text: 'Honderden vlinders dansen door het park. De mooiste heet Vera. "Volg ons!" zegt ze, en de vlinders vliegen naar het strand. Vera geeft {naam} het dertiende stukje. "Het laatste stukje heeft het grootste dier van allemaal," fluistert ze. Ver op zee spuit een hoge straal water omhoog. Psssjjj!'
  },
  {
    title: 'Het geheim van het park',
    text: 'Een enorme walvis zwemt naar het strand. "Hallo {naam}, ik ben Wim," zegt hij met een diepe stem. "Ik heb lang op je gewacht." Wim geeft het laatste stukje. De kaart is compleet! Het kruisje staat bij de oudste boom. Daar glinstert iets in de grond: de sleutel! Het kistje gaat open. Er zit een gouden medaille in en een brief: "Lieve {naam}, jij hebt het park wakker gemaakt, ster voor ster. Nu is het van jou! Opa Kip en Opa Haan." Dan piept het hek. Daar zijn Opa Kip, Opa Haan, opa Peter en oma Elly! "Wat een prachtig park," zegt oma Elly. "Zullen we een feestje vieren?" Wordt vervolgd...'
  }
];

// Season 1 as an area. js/island.js adds the island (season 2, D30). Every grid function below takes
// an area, the park when none is given; item ids are unique over all areas, so an id alone says
// where a bought thing goes.
const PARK_AREA = {
  key: 'park', // where the area is stored on the profile
  title: 'Het park van', // + the child's name
  switchLabel: '\u{1F3DE}\uFE0F Mijn park', // 🏞️ the button that shows this area
  backLabel: 'Naar mijn park',
  gridClass: '',
  inName: 'in je park', // "staat in je park"
  yourName: 'je park', // "je park is vol"
  shopName: 'Winkeltje van opa Peter en oma Elly',
  storyEmoji: '\u{1F4DC}', // 📜 chapter 0
  animals: COLLECTION,
  story: STORY,
  items: PARK_ITEMS,
  land: LAND,
  opened: () => true,
  animalCount: (profile) => unlockedCharacters(profile.stars || 0).length
};
const AREAS = [PARK_AREA];

function emptyPark() {
  return { items: [], animalTiles: {}, storyRead: 0, saveFor: null };
}

// Read-only view of a child's area (a child who never opened it has none stored yet).
function areaOf(profile, area = PARK_AREA) {
  return Object.assign(emptyPark(), (profile && profile[area.key]) || {});
}

function parkOf(profile) {
  return areaOf(profile, PARK_AREA);
}

// The area as stored, created on the first write.
function ensureArea(profile, area = PARK_AREA) {
  profile[area.key] = Object.assign(emptyPark(), profile[area.key] || {});
  return profile[area.key];
}

function ensurePark(profile) {
  return ensureArea(profile, PARK_AREA);
}

function isLand(id) {
  return AREAS.some((area) => area.land.id === id);
}

// The area an item (or its land) belongs to, or null.
function itemArea(id) {
  return AREAS.find((area) => area.land.id === id || area.items.some((item) => item.id === id)) || null;
}

function parkItem(id) {
  const area = itemArea(id);
  return (area && area.items.find((item) => item.id === id)) || null;
}

// Everything bought, in every area, with land.
function spentStars(profile) {
  return AREAS.reduce((n, area) => {
    const place = areaOf(profile, area);
    return n + place.items.reduce((m, item) => m + (item.price || 0), 0)
      + (place.land || []).reduce((m, price) => m + (price || 0), 0);
  }, 0);
}

// The spaarpot: earned minus spent.
function walletStars(profile) {
  return (profile.stars || 0) - spentStars(profile);
}

function areaOpened(profile, area = PARK_AREA) {
  return area.opened(profile);
}

function animalsInPark(profile, area = PARK_AREA) {
  return areaOpened(profile, area) ? area.animalCount(profile) : 0;
}

function chaptersUnlocked(profile, area = PARK_AREA) {
  return areaOpened(profile, area) ? Math.min(area.story.length, 1 + animalsInPark(profile, area)) : 0;
}

function unreadChapters(profile, area = PARK_AREA) {
  return Math.max(0, chaptersUnlocked(profile, area) - (areaOf(profile, area).storyRead || 0));
}

// New chapters in all areas together (the "Nieuw hoofdstuk!" badge).
function allUnreadChapters(profile) {
  return AREAS.reduce((n, area) => n + unreadChapters(profile, area), 0);
}

function markChapterRead(profile, chapter, area = PARK_AREA) {
  const place = ensureArea(profile, area);
  place.storyRead = Math.max(place.storyRead || 0, chapter + 1);
}

// The chapter's text with the child's name; an area can fill in more (the island's secret word).
// `forSpeech`: the version the 🔊 button reads aloud.
function chapterText(chapter, name, area = PARK_AREA, forSpeech = false) {
  const text = area.story[chapter].text.replace(/\{naam\}/g, name || 'je');
  return area.fillText ? area.fillText(text, chapter, forSpeech) : text;
}

function landRows(profile, area = PARK_AREA) {
  return (areaOf(profile, area).land || []).length;
}

function parkRows(profile, area = PARK_AREA) {
  return Math.min(PARK_MAX_ROWS, PARK_START_ROWS + animalsInPark(profile, area)) + landRows(profile, area);
}

function parkTileCount(profile, area = PARK_AREA) {
  return parkRows(profile, area) * PARK_COLUMNS;
}

// Room for things you buy: what is free now, and never so much that an animal still to come would
// find the full-grown area without a place.
function maxParkItems(profile, area = PARK_AREA) {
  return Math.min(parkTileCount(profile, area) - animalsInPark(profile, area),
    (PARK_MAX_ROWS + landRows(profile, area)) * PARK_COLUMNS - area.animals.length);
}

function landPrice(profile, area = PARK_AREA) {
  return LAND_FIRST_PRICE + LAND_PRICE_STEP * landRows(profile, area);
}

// Land is for sale once less than a row is free.
function landOffered(profile, area = PARK_AREA) {
  return areaOpened(profile, area) && maxParkItems(profile, area) - areaOf(profile, area).items.length < PARK_COLUMNS;
}

// A shop item with this child's price: land costs more with every piece bought.
function shopItem(profile, id) {
  const area = itemArea(id);
  if (!area) return null;
  if (area.land.id === id) return Object.assign({ price: landPrice(profile, area), chapter: 0 }, area.land);
  return parkItem(id);
}

function shopItems(profile, area = PARK_AREA) {
  const chapters = chaptersUnlocked(profile, area);
  const items = area.items.filter((item) => item.chapter < chapters);
  return landOffered(profile, area) ? [shopItem(profile, area.land.id)].concat(items) : items;
}

// Buying happens after practising: on a day this child finished a session (on any iPad).
function shopOpenToday(profile, today = new Date()) {
  return (profile.practiceDays || []).includes(dateKey(today));
}

// Why this item can't be bought now, or null: 'locked' (later chapter, or an area not reached yet),
// 'closed' (not practised today), 'tooExpensive', 'full' (land is never refused for that: it makes
// room).
function buyRefusal(profile, itemId, today = new Date()) {
  const item = shopItem(profile, itemId);
  const area = itemArea(itemId);
  if (!item || item.chapter >= chaptersUnlocked(profile, area)) return 'locked';
  if (!shopOpenToday(profile, today)) return 'closed';
  if (walletStars(profile) < item.price) return 'tooExpensive';
  if (!isLand(itemId) && areaOf(profile, area).items.length >= maxParkItems(profile, area)) return 'full';
  return null;
}

// What stands on each tile: null, { kind: 'animal', index } or { kind: 'item', index } (index into
// the area's animals or its items). Stored tiles are kept; anything without a valid, free tile (a
// new animal, or a clash after a sync) gets the first free tile, animals first.
function parkLayout(profile, area = PARK_AREA) {
  const place = areaOf(profile, area);
  const tiles = new Array(parkTileCount(profile, area)).fill(null);
  const pieces = [];
  for (let i = 0; i < animalsInPark(profile, area); i++) pieces.push({ kind: 'animal', index: i, tile: place.animalTiles[i] });
  place.items.forEach((item, i) => pieces.push({ kind: 'item', index: i, tile: item.tile }));
  const homeless = [];
  pieces.forEach((piece) => {
    const t = piece.tile;
    if (Number.isInteger(t) && t >= 0 && t < tiles.length && !tiles[t]) tiles[t] = { kind: piece.kind, index: piece.index };
    else homeless.push(piece);
  });
  homeless.forEach((piece) => {
    const free = tiles.indexOf(null);
    if (free >= 0) tiles[free] = { kind: piece.kind, index: piece.index };
  });
  return tiles;
}

// Stores where everything stands, so it stays put on every iPad.
function saveParkLayout(profile, tiles, area = PARK_AREA) {
  const place = ensureArea(profile, area);
  place.animalTiles = {};
  tiles.forEach((piece, tile) => {
    if (!piece) return;
    if (piece.kind === 'animal') place.animalTiles[piece.index] = tile;
    else place.items[piece.index].tile = tile;
  });
}

// Buys an item and puts it on the first free tile of its area. Returns that tile, or null when
// refused. Land adds a row at the bottom; it returns that row's first tile.
function buyItem(profile, itemId, today = new Date()) {
  if (buyRefusal(profile, itemId, today)) return null;
  const area = itemArea(itemId);
  const park = ensurePark(profile); // the spaardoel lives here, for every area
  if (isLand(itemId)) {
    const place = ensureArea(profile, area);
    place.land = (place.land || []).concat(landPrice(profile, area));
    if (park.saveFor === itemId) park.saveFor = null;
    return parkTileCount(profile, area) - PARK_COLUMNS;
  }
  const item = parkItem(itemId);
  const tiles = parkLayout(profile, area);
  const tile = tiles.indexOf(null);
  if (tile < 0) return null;
  const place = ensureArea(profile, area);
  place.items.push({ id: item.id, price: item.price, tile });
  tiles[tile] = { kind: 'item', index: place.items.length - 1 };
  saveParkLayout(profile, tiles, area);
  if (park.saveFor === item.id) park.saveFor = null;
  return tile;
}

// Moves what stands on one tile to another; whatever stood there swaps places.
function moveInPark(profile, fromTile, toTile, area = PARK_AREA) {
  const tiles = parkLayout(profile, area);
  if (!tiles[fromTile] || toTile < 0 || toTile >= tiles.length || fromTile === toTile) return false;
  [tiles[fromTile], tiles[toTile]] = [tiles[toTile], tiles[fromTile]];
  saveParkLayout(profile, tiles, area);
  return true;
}

// One spaardoel for every area.
function setSaveFor(profile, itemId) {
  ensurePark(profile).saveFor = itemId;
}

// The item the child saves for, while it is in its shop (land at its current price).
function saveForItem(profile) {
  const id = parkOf(profile).saveFor;
  const item = shopItem(profile, id);
  if (!item) return null;
  const area = itemArea(id);
  if (isLand(id) && !landOffered(profile, area)) return null; // room again: no land in the shop
  return item.chapter < chaptersUnlocked(profile, area) ? item : null;
}

// Where the next animal comes: { area, previous, next, progress 0..1 }, or null when every animal
// has come. Season 1 counts milestones (motivation.js); an area after it counts its own steps.
function nextAnimalGoal(profile) {
  const stars = profile.stars || 0;
  for (const area of AREAS) {
    if (!areaOpened(profile, area)) continue;
    if (area === PARK_AREA) {
      const goal = starGoal(stars);
      if (goal.next) return Object.assign({ area }, goal);
    } else if (area.nextAnimalAt) {
      const next = area.nextAnimalAt(profile);
      if (next !== null) {
        const previous = next - area.step;
        return { area, previous, next, progress: Math.max(0, Math.min(1, (stars - previous) / area.step)) };
      }
    }
  }
  return null;
}
