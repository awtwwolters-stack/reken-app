// Self-check: makes every kind of sum at every level many times and checks that the sum, its
// answer, its hints and its pictures are sound - on this device, in this browser. Run from the
// Ouder overzicht ("Controleer de app op dit apparaat") and before every release. It exists
// because faults used to show up only on the children's iPads (BACKLOG D13).

const SELFTEST_SUMS_PER_LEVEL = 150;
const SELFTEST_MAX_PROBLEMS_SHOWN = 8;

function isWholeNumber(value) {
  return Number.isInteger(value) && value >= 0;
}

// Returns what is wrong with a picture, or null.
function pictureProblem(visual) {
  if (!visual) return null;
  for (const v of [].concat(visual)) {
    if (v.type === 'strook') {
      if (!(isWholeNumber(v.parts) && v.parts >= 1 && isWholeNumber(v.coloured) && v.coloured <= v.parts)) return 'strook klopt niet';
    } else if (v.type === 'dots') {
      const total = v.parts.reduce((n, p) => n + p.count, 0);
      if (!v.parts.every((p) => isWholeNumber(p.count) && ['a', 'b', 'gone', 'hidden'].includes(p.kind)) || total > 20) return 'stippen kloppen niet';
      if (v.crossable !== undefined && !(isWholeNumber(v.crossable) && v.crossable >= 1 && v.crossable <= total)) return 'weg te tikken stippen kloppen niet';
    } else if (v.type === 'clock') {
      if (!(isWholeNumber(v.hour) && v.hour >= 1 && v.hour <= 12 && isWholeNumber(v.minute) && v.minute <= 59)) return 'klok klopt niet';
    } else if (v.type === 'splits') {
      if (!(isWholeNumber(v.whole) && isWholeNumber(v.part) && v.part < v.whole)) return 'splitsplaatje klopt niet';
    } else {
      return `onbekend plaatje "${v.type}"`;
    }
  }
  return null;
}

// Whether the text names this number as a number of its own: 24 is not "in" 124 or 2.400.
function namesNumber(text, value) {
  const written = formatNumberNL(value).replace(/\./g, '\\.');
  return new RegExp(`(^|[^\\d.])(${written}|${value})(?![\\d]|\\.\\d)`).test(text);
}

// Returns what is wrong with one sum, or null.
function exerciseProblem(exercise) {
  if (!exercise.prompt || typeof exercise.prompt !== 'string') return 'geen vraag';
  if (!exercise.answerFields || exercise.answerFields.length === 0) return 'geen antwoordvak';
  const answers = exercise.answerFields.map((field) => exercise.correctAnswer[field.key]);
  if (!answers.every(isWholeNumber)) return `antwoord is geen heel getal (${JSON.stringify(exercise.correctAnswer)})`;
  if (exercise.checkAnswer && !exercise.checkAnswer(exercise.correctAnswer)) return 'het goede antwoord wordt fout gerekend';
  for (let level = 1; level <= 3; level++) {
    const hint = getHint(exercise.exerciseType, level, exercise.hintContext);
    if (typeof hint !== 'string' || hint.trim() === '') return `hint ${level} ontbreekt`;
    if (/\b(undefined|NaN|null)\b/.test(hint)) return `hint ${level} bevat een fout ("${hint}")`;
    // The last hint is the worked solution: the right answer has to be in it (a time as 3:05).
    const named = exercise.answerLayout === 'time'
      ? hint.includes(tijdTekst(exercise.correctAnswer.uur, exercise.correctAnswer.minuten))
      : answers.every((value) => namesNumber(hint, value));
    if (level === 3 && !named) return `de uitleg noemt het goede antwoord niet ("${hint}")`;
  }
  return timeProblem(exercise) || tipProblem(exercise) || helpSumProblem(exercise)
    || pictureProblem(exercise.visual) || pictureProblem(exercise.hintVisual);
}

// "4.500 : 9 = ?" -> 500: a sum read back from its text and recalculated, or NaN.
function computeSum(text) {
  const parts = text.match(/^([\d.]+) ([×:]) ([\d.]+) = \?$/);
  if (!parts) return NaN;
  const [a, b] = [parseDutchInteger(parts[1]), parseDutchInteger(parts[3])];
  return parts[2] === '×' ? a * b : a / b;
}

// Mistake tips (D22, D23): never for a right answer (also the other dagdeel of a clock time
// without one), and readable.
function tipProblem(exercise) {
  const tips = exercise.mistakeTips || [];
  const right = [exercise.correctAnswer];
  if (exercise.answerLayout === 'time') {
    const other = { uur: (exercise.correctAnswer.uur + 12) % 24, minuten: exercise.correctAnswer.minuten };
    if (exercise.checkAnswer(other)) right.push(other);
  }
  for (const tip of tips) {
    if (typeof tip.match !== 'function' || typeof tip.text !== 'string' || /\b(undefined|NaN|null)\b/.test(tip.text)) return `een tip is niet goed gemaakt ("${tip.text}")`;
    if (right.some((values) => tip.match(values))) return `een tip past op het goede antwoord ("${tip.text}")`;
  }
  return null;
}

// The hulpsom (D23): a smaller sum that is right itself, with a readable line after it.
function helpSumProblem(exercise) {
  const help = exercise.helpSum;
  if (!help) return null;
  if (!isWholeNumber(help.answer) || computeSum(help.prompt) !== help.answer) return `de hulpsom klopt niet ("${help.prompt}" met ${help.answer})`;
  if (!(help.answer < exercise.correctAnswer.antwoord)) return 'de hulpsom is niet kleiner dan de som';
  if (/\b(undefined|NaN|null)\b/.test(`${help.intro || ''} ${help.after}`)) return `de hulpsom-tekst bevat een fout ("${help.after}")`;
  if (!namesNumber(help.after, help.answer)) return 'na de hulpsom staat het antwoord van de hulpsom er niet bij';
  return null;
}

// Clock sums: the picture shows the asked time, and the right hours are accepted and no others
// (3:15 and 15:15 without a dagdeel; only the 24-hour time with one).
function timeProblem(exercise) {
  const clock = [].concat(exercise.visual || [], exercise.hintVisual || []).find((v) => v.type === 'clock');
  if (!clock) return null;
  if (exercise.answerLayout !== 'time') {
    return clock.hour === exercise.correctAnswer.antwoord && clock.minute === 0 ? null : 'de klok toont een andere tijd dan het antwoord';
  }
  const { uur, minuten } = exercise.correctAnswer;
  if (clock.hour % 12 !== uur % 12 || clock.minute !== minuten) return 'de klok toont een andere tijd dan het antwoord';
  const accepts = (u, m) => exercise.checkAnswer({ uur: u, minuten: m });
  const other = (uur + 12) % 24;
  const withDagdeel = !!exercise.hintContext.dagdeel;
  if (accepts(other, minuten) === withDagdeel) return withDagdeel ? 'met dagdeel wordt ook de 12-uurs tijd goed gerekend' : 'zonder dagdeel wordt de andere dagdeel-tijd fout gerekend';
  if (accepts((uur + 1) % 24, minuten) || accepts(uur, (minuten + 1) % 60)) return 'een verkeerde tijd wordt goed gerekend';
  return null;
}

// The Dutch time words are easy to get wrong around "half" and around 12: known pairs.
const TIJD_IN_WOORDEN_VOORBEELDEN = [
  [3, 0, '3 uur'], [3, 5, '5 over 3'], [3, 10, '10 over 3'], [3, 15, 'kwart over 3'], [3, 20, '10 voor half 4'],
  [3, 25, '5 voor half 4'], [3, 30, 'half 4'], [3, 35, '5 over half 4'], [3, 40, '10 over half 4'],
  [3, 45, 'kwart voor 4'], [3, 50, '10 voor 4'], [3, 55, '5 voor 4'], [3, 17, '13 voor half 4'],
  [3, 43, '13 over half 4'], [3, 58, '2 voor 4'], [12, 0, '12 uur'], [12, 30, 'half 1'], [12, 45, 'kwart voor 1'],
  [11, 55, '5 voor 12'], [11, 30, 'half 12'], [15, 45, 'kwart voor 4'], [0, 10, '10 over 12'], [23, 50, '10 voor 12']
];

function timeWordsProblems() {
  return TIJD_IN_WOORDEN_VOORBEELDEN
    .filter(([uur, minuten, woorden]) => tijdInWoorden(uur, minuten) !== woorden)
    .map(([uur, minuten, woorden]) => `Tijd in woorden: ${tijdTekst(uur, minuten)} hoort "${woorden}" te zijn, maar is "${tijdInWoorden(uur, minuten)}"`);
}

// Tempo-ronde (js/tempo.js): every sum is read back from its text and recalculated, and a
// simulated child plays rounds to check the locks, the record and the stars.
// `tables`: the tafels this child may get (tempoTables).
// `form`: 'plus' or 'min' for a round of Plus en min (D25), otherwise null (the tafels).
function tempoSumProblem(sum, tables, form = null) {
  const answer = sum.correctAnswer.antwoord;
  const filled = sum.prompt.replace('?', answer);
  if (form) {
    const pm = filled.match(/^(\d+) ([+-]) (\d+) = (\d+)$/);
    if (!pm || filled !== sum.solved) return 'de som is niet te lezen';
    const [a, b, c] = [Number(pm[1]), Number(pm[3]), Number(pm[4])];
    if ((pm[2] === '+') !== (form === 'plus')) return `een ${pm[2] === '+' ? 'plus' : 'min'}som in de ronde met ${form}sommen`;
    if (pm[2] === '+' ? a + b !== c : a - b !== c) return `het antwoord ${answer} klopt niet`;
    // The two small numbers: both 2 to 9, together over het tiental.
    const [small1, small2, whole] = pm[2] === '+' ? [a, b, c] : [b, c, a];
    const inRange = (n) => n >= TEMPO_PLUSMIN_MIN && n <= TEMPO_PLUSMIN_MAX;
    if (!inRange(small1) || !inRange(small2) || whole <= 10) return 'de som gaat niet over het tiental of valt buiten 2 tot 9';
    return null;
  }
  const parts = filled.match(/^(\d+) ([×:]) (\d+) = (\d+)$/);
  if (!parts || filled !== sum.solved) return 'de som is niet te lezen';
  const [a, b, c] = [Number(parts[1]), Number(parts[3]), Number(parts[4])];
  if (parts[2] === '×' ? a * b !== c : b * c !== a) return `het antwoord ${answer} klopt niet`;
  // "7 × 6" and "42 : 6 = 7" are both the tafel van 6, times 7.
  const table = b;
  const multiplier = parts[2] === '×' ? a : c;
  if (!tables.includes(table) || !(multiplier >= TEMPO_FACTOR_MIN && multiplier <= tempoMultiplierMax(table))) return 'de som valt buiten de tafels';
  return null;
}

function tempoProblems() {
  const problems = [];
  // A child who hasn't practised the tafels of 11 and 12 yet, and one who has (D21).
  const plain = tempoTables({ skills: {} });
  const early = tempoTables({ skills: { vermenigvuldigen_tafel_12: { tier: TEMPO_EXTRA_FROM_TIER - 1, totalAttempts: 9 } } });
  const withExtra = tempoTables({ skills: { vermenigvuldigen_tafel_11: { tier: TEMPO_EXTRA_FROM_TIER, totalAttempts: 30 }, vermenigvuldigen_tafel_12: { tier: TEMPO_EXTRA_FROM_TIER + 1, totalAttempts: 40 } } });
  if (plain.some((t) => t > TEMPO_FACTOR_MAX) || early.some((t) => t > TEMPO_FACTOR_MAX)) problems.push('Tempo: de tafels van 11 en 12 komen al voordat ze tot × 12 geoefend zijn');
  if (!withExtra.includes(11) || !withExtra.includes(12)) problems.push('Tempo: de tafels van 11 en 12 komen niet na het oefenen');
  [plain, withExtra].forEach((tables) => {
    TEMPO_KINDS.forEach((kind) => {
      for (let round = 1; round <= TEMPO_ROUNDS; round++) {
        const form = kind.roundForms ? kind.roundForms[round - 1] : null;
        let previous = null;
        let found = null;
        for (let i = 0; i < SELFTEST_SUMS_PER_LEVEL && !found; i++) {
          try {
            const sum = tempoSum(kind.id, previous, tables, round);
            found = tempoSumProblem(sum, tables, form) || (sum.prompt === previous ? 'dezelfde som twee keer achter elkaar' : null);
            if (found) found += ` bij "${sum.prompt}"`;
            previous = sum.prompt;
          } catch (e) {
            found = `de som kan niet gemaakt worden (${e.message})`;
          }
        }
        if (found) problems.push(`Tempo, ${kind.name}, ronde ${round}: ${found}`);
      }
    });
  });
  // Plus en min: every sum of the method's test can come up, in both rounds (36 plus, 36 min).
  ['plus', 'min'].forEach((form, i) => {
    const seen = new Set();
    for (let n = 0; n < 5000; n++) seen.add(tempoSum('plusmin', null, plain, i + 1).prompt);
    if (seen.size !== 36) problems.push(`Tempo, Plus en min: ${seen.size} van de 36 ${form}sommen komen voor`);
  });
  // With 11 and 12 practised, 12 × 12 can come up: the multiplier of those tafels goes to 12.
  let twelveTimesTwelve = false;
  for (let i = 0; i < 3000 && !twelveTimesTwelve; i++) twelveTimesTwelve = tempoSum('tafels', null, withExtra).prompt === '12 × 12 = ?';
  if (!twelveTimesTwelve) problems.push('Tempo: 12 × 12 komt nooit voor');

  const open = (profile) => tempoKindsFor(profile).filter((k) => k.open).length;
  const child = (groep) => ({ groep, groepSchoolYear: schoolYearOf(), stars: 0 });
  if (open(child(TEMPO_ALL_OPEN_GROEP)) !== TEMPO_KINDS.length) problems.push('Tempo: groep 6 heeft niet alle soorten open');
  const young = child(TEMPO_MIN_GROEP);
  // Groep 5 starts with Plus en min and the tafels open (D25), the rest behind a lock.
  const openIds = (profile) => tempoKindsFor(profile).filter((k) => k.open).map((k) => k.kind.id).join();
  if (openIds(young) !== 'plusmin,tafels') problems.push(`Tempo: groep 5 begint niet met plus en min en de tafels (${openIds(young)})`);
  const first = recordTempoRound(young, 'tafels', TEMPO_UNLOCK_SCORE, 0);
  if (!first.first || first.isRecord || first.stars !== TEMPO_STARS.done) problems.push('Tempo: de eerste ronde telt als record of geeft verkeerde sterren');
  if (open(young) !== 2) problems.push('Tempo: de volgende soort gaat te vroeg open');
  const lower = recordTempoRound(young, 'tafels', TEMPO_UNLOCK_SCORE - 1, 2);
  if (lower.isRecord || young.tempo.tafels.best !== TEMPO_UNLOCK_SCORE) problems.push('Tempo: een lagere score verandert het record');
  if (open(young) !== 2) problems.push('Tempo: een score onder de drempel telt mee voor het slotje');
  // Good rounds of Plus en min open nothing: the tafels chain has its own locks.
  recordTempoRound(young, 'plusmin', TEMPO_UNLOCK_SCORE + 5, 0);
  recordTempoRound(young, 'plusmin', TEMPO_UNLOCK_SCORE + 6, 0);
  if (open(young) !== 2) problems.push('Tempo: plus en min opent een soort van de tafels');
  const higher = recordTempoRound(young, 'tafels', TEMPO_UNLOCK_SCORE + 1, 0);
  if (!higher.isRecord || higher.stars !== TEMPO_STARS.done + TEMPO_STARS.record) problems.push('Tempo: een hogere score is geen record');
  if (openIds(young) !== 'plusmin,tafels,omgekeerd') problems.push(`Tempo: de volgende soort gaat niet open na genoeg goede rondes (${openIds(young)})`);
  // 3 tafel rounds (one a record) and 2 plus/min rounds (the second a record).
  if (young.stars !== 5 * TEMPO_STARS.done + 2 * TEMPO_STARS.record) problems.push(`Tempo: de sterren kloppen niet (${young.stars})`);
  if (recordTempoRound(young, 'tafels', 0, 0).stars !== 0) problems.push('Tempo: een ronde zonder goede som geeft sterren');
  if ((young.practiceDays || []).length) problems.push('Tempo: een ronde telt als oefendag');

  const misses = tempoMisses([
    { solved: 'a', correct: true, ms: TEMPO_SLOW_MS + 1 }, { solved: 'b', correct: true, ms: 1000 },
    { solved: 'c', correct: false, ms: 1000 }, { solved: 'd', correct: true, ms: TEMPO_SLOW_MS + 2000 }
  ]);
  if (misses.join() !== 'c,d,a') problems.push(`Tempo: de sommen na afloop kloppen niet (${misses.join()})`);
  return problems;
}

// The park (js/park.js): shop and story data, and a simulated child buying until refused.
function parkProblems(today = new Date()) {
  const problems = [];
  const ids = new Set();
  PARK_ITEMS.forEach((item) => {
    if (ids.has(item.id)) problems.push(`Park: "${item.id}" staat dubbel in de winkel`);
    ids.add(item.id);
    if (!(Number.isInteger(item.price) && item.price > 0)) problems.push(`Park: ${item.name} heeft geen goede prijs (${item.price})`);
    if (!(Number.isInteger(item.chapter) && item.chapter >= 0 && item.chapter < STORY.length)) problems.push(`Park: ${item.name} hoort bij geen bestaand hoofdstuk`);
    if (!item.emoji || !item.name) problems.push(`Park: "${item.id}" mist een plaatje of naam`);
  });
  if (STORY.length !== COLLECTION.length + 1) problems.push(`Verhaal: ${STORY.length} hoofdstukken voor ${COLLECTION.length} dieren`);
  STORY.forEach((chapter, i) => {
    const text = chapter.title && chapter.text ? chapterText(i, 'Sam') : '';
    if (!text) problems.push(`Verhaal: hoofdstuk ${i + 1} mist een titel of tekst`);
    else if (/[{}]|\b(undefined|null|NaN)\b/.test(text)) problems.push(`Verhaal: hoofdstuk ${i + 1} bevat een fout`);
    // Each chapter is about its own animal: "Vos Fien" is called Fien in the story.
    const animal = i > 0 && COLLECTION[i - 1] ? COLLECTION[i - 1].name.split(' ').pop() : null;
    if (animal && !text.includes(animal)) problems.push(`Verhaal: hoofdstuk ${i + 1} noemt ${animal} niet`);
  });

  // A child with stars but no session today may look, not buy; without stars nothing is affordable.
  const looker = { stars: 500, practiceDays: [] };
  if (buyRefusal(looker, 'tulp', today) !== 'closed') problems.push('Park: kopen lukt zonder vandaag te rekenen');
  const poor = { stars: 0, practiceDays: [dateKey(today)] };
  if (buyRefusal(poor, 'tulp', today) !== 'tooExpensive') problems.push('Park: kopen lukt zonder genoeg sterren');
  if (buyRefusal(poor, 'eiland', today) !== 'locked') problems.push('Park: iets uit een later hoofdstuk is al te koop');

  // A rich child buys the cheapest thing in the shop until the park is full.
  const rich = { stars: 5000, practiceDays: [dateKey(today)] };
  const cheapest = shopItems(rich).reduce((a, b) => (b.price < a.price ? b : a));
  let refusal = null;
  for (let i = 0; i < 200 && !refusal; i++) {
    refusal = buyRefusal(rich, cheapest.id, today);
    if (!refusal && buyItem(rich, cheapest.id, today) === null) refusal = 'buyItem weigerde';
    if (walletStars(rich) < 0) return problems.concat('Park: de spaarpot komt onder nul');
  }
  if (refusal !== 'full') problems.push(`Park: kopen stopte met "${refusal}" in plaats van "vol"`);
  if (parkOf(rich).items.length !== maxParkItems(rich)) problems.push('Park: het park liep niet precies vol');
  const tiles = parkLayout(rich);
  if (tiles.filter(Boolean).length !== parkOf(rich).items.length + animalsInPark(rich)) problems.push('Park: niet alles heeft een eigen plek');
  if (walletStars(rich) !== rich.stars - parkOf(rich).items.length * cheapest.price) problems.push('Park: de spaarpot klopt niet met wat er gekocht is');
  // Moving swaps two tiles, is stored, and loses nothing.
  const last = tiles.length - 1;
  const piece = (p) => (p ? `${p.kind}${p.index}` : '-');
  const before = tiles.map(piece);
  moveInPark(rich, 0, last);
  const after = parkLayout(rich).map(piece);
  if (after[last] !== before[0] || after[0] !== before[last]) problems.push('Park: verplaatsen zet de dingen niet op hun nieuwe plek');
  if (JSON.stringify(before.slice().sort()) !== JSON.stringify(after.slice().sort())) problems.push('Park: verplaatsen laat iets verdwijnen');

  // A full park sells land (D29): a row of places more, each piece dearer than the last.
  const sellsLand = (child) => shopItems(child).some((item) => item.id === LAND.id);
  if (!sellsLand(rich)) problems.push('Park: een vol park verkoopt geen grond');
  if (buyRefusal(rich, LAND.id, today) !== null) problems.push('Park: een vol park weigert grond');
  const landCost = landPrice(rich);
  const walletBefore = walletStars(rich);
  const roomBefore = maxParkItems(rich);
  if (buyItem(rich, LAND.id, today) === null) return problems.concat('Park: grond kopen lukt niet');
  if (maxParkItems(rich) !== roomBefore + PARK_COLUMNS) problems.push('Park: grond geeft geen rij nieuwe plekken');
  if (walletStars(rich) !== walletBefore - landCost) problems.push('Park: grond haalt de prijs niet uit de spaarpot');
  if (landPrice(rich) !== landCost + LAND_PRICE_STEP) problems.push('Park: het volgende stuk grond wordt niet duurder');
  if (sellsLand(rich)) problems.push('Park: er is grond te koop terwijl er nog een rij vrij is');
  let extra = 0;
  while (extra < 50 && !buyRefusal(rich, cheapest.id, today)) {
    if (buyItem(rich, cheapest.id, today) === null) break;
    extra += 1;
  }
  if (extra !== PARK_COLUMNS) problems.push(`Park: op een nieuw stuk grond passen ${extra} dingen in plaats van ${PARK_COLUMNS}`);
  if (parkLayout(rich).filter(Boolean).length !== parkOf(rich).items.length + animalsInPark(rich)) problems.push('Park: op de grond heeft niet alles een eigen plek');
  if (!sellsLand(rich)) problems.push('Park: een weer vol park verkoopt geen grond meer');
  // Land bought on two iPads before they sync: both pieces are kept, and the items too.
  const synced = { stars: 400, practiceDays: [], park: { items: [], animalTiles: {}, storyRead: 1, saveFor: null, land: [50] } };
  const landHere = copyData(synced);
  landHere.park.land.push(75);
  const itemThere = copyData(synced);
  itemThere.park.items.push({ id: 'tulp', price: 3, tile: 2 });
  const together = mergeProfile(synced, landHere, itemThere);
  if ((together.park.land || []).join() !== '50,75' || together.park.items.length !== 1) problems.push('Park: gekochte grond gaat verloren bij het samenvoegen');
  if (walletStars(together) !== 400 - 50 - 75 - 3) problems.push('Park: de spaarpot klopt niet na het samenvoegen van grond');
  // Without a common start (an iPad's first link) the fullest park wins, but land is never lost.
  const firstLink = mergeProfile(null, landHere, Object.assign(copyData(itemThere), { park: Object.assign(copyData(itemThere.park), { land: [] }) }));
  if ((firstLink.park.land || []).join() !== '50,75') problems.push('Park: grond gaat verloren bij een eerste koppeling');
  // A spaardoel on land disappears with the land from the shop once there is room again.
  const saver = { stars: 30, practiceDays: [], park: { items: [], animalTiles: {}, storyRead: 0, saveFor: LAND.id } };
  if (saveForItem(saver)) problems.push('Park: een spaardoel op grond blijft staan terwijl er geen grond te koop is');
  return problems;
}

// The island (js/island.js, season 2, D30): its data and story, when it opens, the pace of its
// animals, buying on it, and combining two iPads' islands.
function islandProblems(today = new Date()) {
  const problems = [];
  const fail = (text) => problems.push(`Eiland: ${text}`);
  const ids = new Set(PARK_ITEMS.map((item) => item.id).concat(AREAS.map((area) => area.land.id)));
  ISLAND_ITEMS.forEach((item) => {
    if (ids.has(item.id)) fail(`"${item.id}" staat al in een winkel`);
    ids.add(item.id);
    if (!(Number.isInteger(item.price) && item.price > 0)) fail(`${item.name} heeft geen goede prijs (${item.price})`);
    if (!(Number.isInteger(item.chapter) && item.chapter >= 0 && item.chapter < ISLAND_STORY.length)) fail(`${item.name} hoort bij geen bestaand hoofdstuk`);
    if (!item.emoji || !item.name) fail(`"${item.id}" mist een plaatje of naam`);
  });
  if (ISLAND_STORY.length !== ISLAND_ANIMALS.length + 1) fail(`${ISLAND_STORY.length} hoofdstukken voor ${ISLAND_ANIMALS.length} dieren`);
  if (ISLAND_WORD_ORDER.length !== ISLAND_WORD.length || new Set(ISLAND_WORD_ORDER).size !== ISLAND_WORD.length
    || ISLAND_WORD_ORDER.some((i) => !(i >= 0 && i < ISLAND_WORD.length))) fail('de letters van het geheime woord kloppen niet');
  ISLAND_STORY.forEach((chapter, i) => {
    const text = chapter.title && chapter.text ? chapterText(i, 'Sam', ISLAND_AREA) : '';
    const speech = text ? chapterText(i, 'Sam', ISLAND_AREA, true) : '';
    if (!text) fail(`hoofdstuk ${i + 1} mist een titel of tekst`);
    else if (/[{}_]|\b(undefined|null|NaN)\b/.test(speech) || /[{}]|\b(undefined|null|NaN)\b/.test(text)) fail(`hoofdstuk ${i + 1} bevat een fout`);
    const animal = i > 0 ? ISLAND_ANIMALS[i - 1].name.split(' ').pop() : null;
    if (animal && !text.includes(animal)) fail(`hoofdstuk ${i + 1} noemt ${animal} niet`);
    // Chapters 1-11 each show one more letter of the word.
    if (i >= 1 && i <= ISLAND_WORD.length) {
      const shown = islandWord(i, false).replace(/[_\u00a0]/g, '').length;
      if (shown !== i || !text.includes(islandWord(i, false))) fail(`hoofdstuk ${i + 1} toont ${shown} letters in plaats van ${i}`);
    }
  });

  // It opens at 2000 ★, once, and counts from the stars of that moment.
  const young = { stars: SEASON_2_FROM - 500, practiceDays: [dateKey(today)] };
  if (ensureIsland(young) || areaOpened(young, ISLAND_AREA)) fail('het eiland opent voor 2000 ★');
  if (buyRefusal(young, 'schelp', today) !== 'locked') fail('eilandspullen zijn te koop zonder eiland');
  if (allUnreadChapters(young) !== unreadChapters(young)) fail('een kind zonder eiland heeft ongelezen eilandhoofdstukken');
  const crossing = { stars: SEASON_2_FROM - 10 };
  crossing.stars += 20;
  if (!ensureIsland(crossing) || chaptersUnlocked(crossing, ISLAND_AREA) !== 1) fail('het eiland opent niet bij 2000 ★');
  if (ensureIsland(crossing)) fail('het eiland opent twee keer');
  const far = { stars: 2600 };
  ensureIsland(far);
  if (chaptersUnlocked(far, ISLAND_AREA) !== 1) fail('een kind ver boven 2000 ★ krijgt meer dan hoofdstuk 1');
  far.stars = 2600 + ISLAND_STEP - 1;
  if (animalsInPark(far, ISLAND_AREA) !== 0) fail('het eerste eilanddier komt te vroeg');
  far.stars = 2600 + ISLAND_STEP;
  if (animalsInPark(far, ISLAND_AREA) !== 1 || islandAnimalsBetween(far, far.stars - 1).length !== 1) fail(`het eerste eilanddier komt niet na ${ISLAND_STEP} ★`);
  const goal = nextAnimalGoal(far);
  if (!goal || goal.area !== ISLAND_AREA || goal.next !== 2600 + 2 * ISLAND_STEP) fail('het doel voor het volgende eilanddier klopt niet');
  far.stars = 2600 + ISLAND_STEP * (ISLAND_ANIMALS.length + 5);
  if (chaptersUnlocked(far, ISLAND_AREA) !== ISLAND_STORY.length || nextAnimalGoal(far) !== null) fail('het laatste hoofdstuk komt niet, of er komt er een te veel');

  // Buying on the island until it is full, then a stuk strand; the spaarpot counts both areas.
  const rich = { stars: 9000, practiceDays: [dateKey(today)],
    park: { items: [{ id: 'tulp', price: 3, tile: 20 }], animalTiles: {}, storyRead: 0, saveFor: null } };
  ensureIsland(rich);
  let refusal = null;
  for (let i = 0; i < 200 && !refusal; i++) {
    refusal = buyRefusal(rich, 'schelp', today);
    if (!refusal && buyItem(rich, 'schelp', today) === null) refusal = 'buyItem weigerde';
  }
  const islandItems = areaOf(rich, ISLAND_AREA).items.length;
  if (refusal !== 'full' || islandItems !== maxParkItems(rich, ISLAND_AREA)) fail(`kopen stopte met "${refusal}" na ${islandItems} schelpen`);
  if (parkOf(rich).items.length !== 1) fail('kopen op het eiland verandert het park');
  if (walletStars(rich) !== 9000 - 3 - islandItems * 3) fail('de spaarpot telt het park en het eiland niet samen');
  if (!shopItems(rich, ISLAND_AREA).some((item) => item.id === ISLAND_LAND.id)) fail('een vol eiland verkoopt geen strand');
  if (shopItems(rich, PARK_AREA).some((item) => item.id === ISLAND_LAND.id)) fail('het park verkoopt eilandstrand');
  if (buyItem(rich, ISLAND_LAND.id, today) === null || (areaOf(rich, ISLAND_AREA).land || []).length !== 1
    || (parkOf(rich).land || []).length !== 0) fail('een stuk strand komt niet op het eiland');
  if (buyRefusal(rich, 'schelp', today) !== null) fail('na een stuk strand kan er nog steeds niets bij');
  const tiles = parkLayout(rich, ISLAND_AREA);
  if (tiles.filter(Boolean).length !== islandItems) fail('op het eiland heeft niet alles een plek');
  if (!moveInPark(rich, 0, tiles.length - 1, ISLAND_AREA) || parkLayout(rich, ISLAND_AREA)[tiles.length - 1] === null) fail('verplaatsen op het eiland werkt niet');
  setSaveFor(rich, 'achtbaan');
  if (saveForItem(rich)) fail('een spaardoel uit een later eilandhoofdstuk telt al');
  setSaveFor(rich, 'parasol');
  if (!saveForItem(rich) || saveForItem(rich).id !== 'parasol') fail('een spaardoel op het eiland werkt niet');

  // Two iPads: what each bought on the island is kept, and it opened at the lowest start.
  const base = { stars: 2700, island: { items: [], animalTiles: {}, storyRead: 1, land: [], startStars: 2600 } };
  const a = copyData(base);
  a.island.items.push({ id: 'schelp', price: 3, tile: 4 });
  const b = copyData(base);
  b.island.land.push(50);
  b.island.storyRead = 2;
  const m = mergeProfile(base, a, b);
  if (!m.island || m.island.items.length !== 1 || (m.island.land || []).join() !== '50' || m.island.storyRead !== 2) fail('samenvoegen verliest iets van het eiland');
  const before = { stars: 2650 };
  const here = Object.assign(copyData(before), { island: { items: [{ id: 'kokosnoot', price: 4, tile: 0 }], animalTiles: {}, storyRead: 1, land: [], startStars: 2650 } });
  const there = Object.assign(copyData(before), { island: { items: [], animalTiles: {}, storyRead: 0, land: [], startStars: 2600 } });
  const both = mergeProfile(before, here, there);
  if (!both.island || both.island.startStars !== 2600 || both.island.items.length !== 1) fail('twee iPads die het eiland openden, voegen niet goed samen');
  return problems;
}

// Combining two iPads' copies of a child and the one-time repairs (js/storage.js, BACKLOG D20), on
// a made-up child. The first case is what happened in October 2026: one iPad was signed out, and
// the child practised on both.
function syncProblems(now = new Date(2026, 9, 25, 12).getTime()) {
  const problems = [];
  const fail = (text) => problems.push(`Samenvoegen: ${text}`);
  const at = (day, hour = 17, minute = 0) => new Date(2026, 9, day, hour, minute).getTime();
  const skill = (tier, attempts, practisedAt, extra = {}) => Object.assign(
    { tier, recentResults: [true], totalAttempts: attempts, lastPracticed: practisedAt, calibrationDone: true, lastTierChange: null }, extra);
  const base = {
    name: 'Test', groep: 6, groepSchoolYear: 2026, stars: 100, weekGoal: 2, practiceDays: ['2026-10-16'],
    skills: { a: skill(2, 20, at(16)), b: skill(1, 10, at(16)) },
    park: { items: [{ id: 'tulp', price: 3, tile: 4 }], animalTiles: { 0: 0 }, storyRead: 3, saveFor: 'reuzenrad' },
    tempo: { tafels: { best: 29, passes: 0, rounds: [{ at: '2026-10-15T16:45:03.000Z', score: 29, wrong: 1 }] } }
  };
  // iPad A, signed in: 39 stars, a level up in a, a bench bought.
  const a = copyData(base);
  a.stars = 139;
  a.practiceDays.push('2026-10-21');
  a.skills.a = skill(3, 51, at(21));
  a.park.items.push({ id: 'bankje', price: 10, tile: 5 });
  // iPad B, signed out with the old copy: 21 stars, a level up in b, a tulip bought (same tile),
  // the first tulip moved, a tempo round.
  const b = copyData(base);
  b.stars = 121;
  b.practiceDays.push('2026-10-22');
  b.skills.b = skill(2, 31, at(22));
  b.park.items[0].tile = 7;
  b.park.items.push({ id: 'tulp', price: 3, tile: 5 });
  b.tempo.tafels = { best: 32, passes: 1, rounds: b.tempo.tafels.rounds.concat({ at: '2026-10-22T16:00:00.000Z', score: 32, wrong: 0 }) };

  // B signs in again and combines with the cloud, which has A's copy.
  const m = mergeProfile(base, b, a);
  if (m.stars !== 160) fail(`${m.stars} sterren in plaats van 160`);
  if ((m.practiceDays || []).join() !== '2026-10-16,2026-10-21,2026-10-22') fail('oefendagen gaan verloren');
  if (m.skills.a.tier !== 3 || m.skills.a.totalAttempts !== 51) fail('wat op de ene iPad geoefend is gaat verloren');
  if (m.skills.b.tier !== 2 || m.skills.b.totalAttempts !== 31) fail('wat op de andere iPad geoefend is gaat verloren');
  if (m.park.items.map((item) => item.id).join() !== 'tulp,bankje,tulp') fail('gekochte dingen gaan verloren');
  if (m.park.items[0].tile !== 7) fail('een verplaatst ding staat weer op de oude plek');
  if (walletStars(m) !== 160 - 16) fail('de spaarpot klopt niet');
  if (parkLayout(m).filter(Boolean).length !== m.park.items.length + animalsInPark(m)) fail('in het park heeft niet alles een plek');
  if (m.tempo.tafels.rounds.length !== 2 || m.tempo.tafels.best !== 32 || m.tempo.tafels.passes !== 1) fail('tempo-rondes gaan verloren');
  const other = mergeProfile(base, a, b);
  if (other.stars !== 160 || other.skills.a.tier !== 3 || other.skills.b.tier !== 2 || other.park.items.length !== 3) fail('het maakt uit welke iPad eerst is');
  if (!sameData(mergeProfile(base, m, m), m)) fail('nog een keer samenvoegen verandert iets');
  if (!sameData(mergeProfile(base, base, a), a) || !sameData(mergeProfile(base, b, base), b)) fail('een kant zonder wijzigingen telt toch mee');

  // Both iPads practised the same skill: the latest level, every sum counted.
  const c = copyData(base);
  c.skills.a = skill(3, 25, at(21));
  const d = copyData(base);
  d.skills.a = skill(1, 28, at(22));
  const both = mergeProfile(base, c, d).skills.a;
  if (both.tier !== 1 || both.totalAttempts !== 33) fail(`dezelfde vaardigheid op twee iPads: niveau ${both.tier}, ${both.totalAttempts} sommen`);

  // A restored backup wins whole, even though it has fewer stars.
  const restored = Object.assign(copyData(base), { stars: 50, restoredAt: at(23) });
  if (mergeProfile(base, b, restored).stars !== 50 || mergeProfile(base, restored, a).stars !== 50) fail('een teruggezette back-up wordt weer overschreven');

  // No common start (an iPad's first sign-in): the most stars, per skill the copy with most sums.
  const first = mergeProfile(null, a, b);
  if (first.stars !== 139 || first.skills.a.tier !== 3 || first.skills.b.tier !== 2) fail('de eerste keer inloggen voegt niet goed samen');

  // Coming in while the child practises: the same skill objects, with the new content.
  const target = copyData(base);
  const held = target.skills.a;
  replaceProfileInPlace(target, m);
  if (target.skills.a !== held || held.tier !== 3 || target.stars !== 160) fail('bijwerken tijdens het oefenen vervangt de vaardigheid');
  const state = { profiles: { p: copyData(b) }, sessions: [] };
  applyRemoteChange(state, { kind: 'profile', id: 'p', data: copyData(a), base: copyData(base) });
  if (state.profiles.p.stars !== 160) fail('een wijziging van een andere iPad wordt niet samengevoegd');
  const unchanged = { profiles: { p: copyData(base) }, sessions: [] };
  applyRemoteChange(unchanged, { kind: 'profile', id: 'p', data: copyData(a), base: copyData(base) });
  if (!sameData(unchanged.profiles.p, a)) fail('een iPad zonder eigen wijzigingen neemt de cloud niet over');

  // A fresh iPad has every conversion done, so cloud data is never converted twice.
  const fresh = freshState();
  if (!MIGRATIONS.every((name) => fresh.migrations[name] === true)) fail('een nieuwe iPad zet niveaus nog een keer om');
  const converted = migrateState({ profiles: { p: { skills: { optellen_tot_100000: skill(4, 5, at(16)) } } }, sessions: [], migrations: fresh.migrations });
  if (converted.profiles.p.skills.optellen_tot_100000.tier !== 4) fail('een nieuwe iPad verhoogt een niveau');

  // Repair 1: a finished session the child's progress lost. 30 solved, 1 shown, 1 level up: 38 stars.
  const record = {
    id: 1, profileId: 'p', completed: true,
    exercises: Array.from({ length: 31 }, (_, i) => ({
      at: new Date(at(21, 17, i)).toISOString(), skillId: 'a', solutionShown: i === 0,
      levelChange: i === 30 ? 'niveau 2 → 3: laatste 8 antwoorden 100% goed, vlot' : null
    }))
  };
  const fixed = repairProfile(copyData(base), [record], now);
  if (!fixed || fixed.stars !== 138 || !fixed.practiceDays.includes('2026-10-21') || fixed.skills.a.totalAttempts !== 31) {
    fail(`een verloren sessie wordt niet goed hersteld (${fixed ? `${fixed.stars} sterren` : 'niets'})`);
  }
  if (fixed && repairProfile(fixed, [record], now)) fail('een verloren sessie wordt twee keer hersteld');
  const later = Object.assign(copyData(record), { exercises: record.exercises.map((e) => Object.assign({}, e, { at: e.at.replace('2026-10-21', '2026-10-27') })) });
  if (repairProfile(copyData(base), [later], now + 3 * 86400000)) fail('een sessie van na deze versie telt als verloren');
  const midnight = Object.assign(copyData(record), { exercises: [Object.assign({}, record.exercises[0], { at: new Date(2026, 9, 20, 23, 58).toISOString() })] });
  if (repairProfile(Object.assign(copyData(base), { practiceDays: ['2026-10-16', '2026-10-21'] }), [midnight], now)) fail('een sessie over middernacht telt als verloren');

  // Repair 2: a minus level converted twice (3 before the conversion, 5 now; 4 is right).
  const twice = { skills: { aftrekken_tot_100000: skill(5, 4, at(16), { lastTierChange: { at: new Date(2026, 8, 24).getTime(), from: 4, to: 3, reason: 'test' } }) } };
  const lowered = repairProfile(twice, [], now);
  if (!lowered || lowered.skills.aftrekken_tot_100000.tier !== 4) fail('een twee keer omgezet niveau wordt niet hersteld');
  if (lowered && repairProfile(lowered, [], now)) fail('een niveau wordt twee keer hersteld');
  const once = copyData(twice);
  once.skills.aftrekken_tot_100000.tier = 4;
  if (repairProfile(once, [], now)) fail('een goed niveau wordt verlaagd');

  // Zeg het getal (D26): iPad B listened and the level went up; later iPad A only had the child
  // check herself (recordPracticeOnly). B's level and answers stay, with A's later date and both sums.
  const speakBase = skill(1, 10, at(16));
  const listened = Object.assign(copyData(speakBase), { tier: 2, recentResults: [], totalAttempts: 18, lastPracticed: at(17, 10) });
  const selfChecked = Object.assign(copyData(speakBase), { totalAttempts: 13, lastPracticed: at(17, 11) });
  const speak = mergeSkill(speakBase, selfChecked, listened, true);
  if (speak.tier !== 2 || speak.totalAttempts !== 21 || speak.lastPracticed !== at(17, 11)) {
    fail(`zelf nakijken op de ene iPad gooit de antwoorden van de andere weg (niveau ${speak.tier}, ${speak.totalAttempts} sommen)`);
  }
  // A skill both iPads started since the shared version: no base for it, still combined.
  try {
    if (!mergeSkill(undefined, selfChecked, listened, true)) fail('een nieuw onderwerp op twee iPads verdwijnt');
  } catch (e) {
    fail(`een nieuw onderwerp op twee iPads geeft een fout (${e.message})`);
  }
  return problems;
}

// Minsommen tot 20 (D22): level 2 shows the starting dots to tap away, the full picture as the first
// hint; every level has the tip for typing the starting number.
function minusProblems() {
  const problems = [];
  const skill = CURRICULUM.skills.find((s) => s.id === 'min_tot_20');
  if (!skill) return ['Minsommen: staan niet in het curriculum'];
  skill.tiers.forEach((tier) => {
    for (let i = 0; i < 50; i++) {
      const ex = Exercises.min_tot_20(tier, skill);
      const [a, b] = ex.prompt.match(/\d+/g).map(Number);
      const fail = (text) => problems.push(`Minsommen niveau ${tier.tier}: ${text} bij "${ex.prompt}"`);
      const tip = (ex.mistakeTips || [])[0];
      if (!tip || !tip.match({ antwoord: a }) || tip.match({ antwoord: a - b }) || !tip.text.includes(`${b} `)) { fail('de tip voor het begingetal klopt niet'); break; }
      if (tier.dots === 'cross') {
        const shown = ex.visual && ex.visual.parts;
        if (!shown || shown.length !== 1 || shown[0].count !== a || shown[0].kind !== 'a' || ex.visual.crossable !== b) { fail('niet de beginstippen om weg te tikken'); break; }
        if (!ex.hintVisual || !ex.hintVisual.parts.some((p) => p.kind === 'gone' && p.count === b)) { fail('de hint toont niet het hele plaatje'); break; }
        if (!ex.speech.includes(`Tik ${b} `)) { fail('voorlezen zegt niet hoeveel weg te tikken'); break; }
      } else if (ex.visual && ex.visual.crossable) { fail('stippen om weg te tikken op het verkeerde niveau'); break; }
    }
  });
  if (!skill.tiers.some((t) => t.dots === 'cross')) problems.push('Minsommen: er is geen niveau met wegstrepen');
  return problems;
}

// The tafels of 11 and 12 (D21) only while the tafels 6-9 go well, also after they have started.
function extraTafelProblems() {
  const problems = [];
  const skill = CURRICULUM.skills.find((s) => s.id === 'vermenigvuldigen_tafel_12');
  if (!skill) return ['Tafel van 12: staat niet in het curriculum'];
  const state = (results, attempts = 20) => ({ tier: 2, recentResults: results, totalAttempts: attempts, lastPracticed: Date.now(), calibrationDone: true, lastTierChange: null });
  const good = Array(8).fill(true);
  const shaky = [true, false, true, false, true, true, false, true]; // 63%: not "clearly struggling", not going well
  const prereqs = (seven) => ({ vermenigvuldigen_tafel_6: state(good), vermenigvuldigen_tafel_7: seven, vermenigvuldigen_tafel_8: state(good), vermenigvuldigen_tafel_9: state(good) });
  const fresh = state([], 0);
  const started = state(good);
  if (classifySkill(skill, fresh, prereqs(state(good))).bucket !== 'nieuw') problems.push('Tafel van 12: komt niet als de tafels 6 t/m 9 goed gaan');
  if (classifySkill(skill, fresh, prereqs(state(shaky))).bucket !== 'later') problems.push('Tafel van 12: komt al terwijl de tafel van 7 nog niet goed gaat');
  if (classifySkill(skill, started, prereqs(state(shaky))).bucket !== 'later') problems.push('Tafel van 12: gaat door terwijl de tafel van 7 niet meer goed gaat');
  if (classifySkill(skill, fresh, prereqs(undefined)).bucket !== 'later') problems.push('Tafel van 12: komt al zonder de tafel van 7 geoefend te hebben');
  return problems;
}

// Rekenen met nullen (D23), also keersommen level 1 and delen level 4: the sum is right, the
// hulpsom is the tafelsom with the answer 10, 100 or 1000 times smaller, the forgotten-zero answer
// gets its tip, and hint 2 names the right number of zeros.
function nullenProblems() {
  const problems = [];
  const cases = [['rekenen_met_nullen', null], ['vermenigvuldigen_grote_getallen', 1], ['delen_zonder_rest', 4]];
  cases.forEach(([id, onlyTier]) => {
    const skill = CURRICULUM.skills.find((s) => s.id === id);
    if (!skill) { problems.push(`${id}: staat niet in het curriculum`); return; }
    skill.tiers.filter((t) => onlyTier === null || t.tier === onlyTier).forEach((tier) => {
      for (let i = 0; i < 100; i++) {
        const ex = Exercises[skill.exerciseType](tier, skill);
        const fail = (text) => problems.push(`${skill.name} niveau ${tier.tier}: ${text} bij "${ex.prompt}"`);
        const answer = ex.correctAnswer.antwoord;
        if (computeSum(ex.prompt) !== answer) { fail('de som klopt niet'); break; }
        if (!ex.helpSum) { fail('geen hulpsom'); break; }
        const factor = answer / ex.helpSum.answer;
        if (![10, 100, 1000].includes(factor)) { fail(`het antwoord is ${factor} keer de hulpsom`); break; }
        const tip = (ex.mistakeTips || []).find((t) => t.match({ antwoord: ex.helpSum.answer }));
        if (!tip || !tip.text.includes('klopt')) { fail('geen tip als de nul vergeten is'); break; }
        if (ex.exerciseType === 'nullen') {
          const zeros = getHint('nullen', 2, ex.hintContext).match(/een 0|(\d+) nullen/);
          const n = zeros && (zeros[1] ? Number(zeros[1]) : 1);
          if (ex.helpSum.answer * 10 ** n !== answer) { fail('hint 2 noemt het verkeerde aantal nullen'); break; }
        }
      }
    });
  });
  return problems;
}

// Delen door splitsen (D23): 72 : 3 splits in 60 (a multiple of 10 × 3) and 12, the parts add up,
// the hulpsom is the first part, and the level also keeps deeltafels.
function splitsenProblems() {
  const problems = [];
  const skill = CURRICULUM.skills.find((s) => s.id === 'delen_zonder_rest');
  const tier = skill && skill.tiers.find((t) => t.splitsen);
  if (!tier) return ['Delen: er is geen niveau met splitsen'];
  let split = 0;
  for (let i = 0; i < 300; i++) {
    const ex = Exercises.delen_zonder_rest(tier, skill);
    const fail = (text) => problems.push(`Delen door splitsen: ${text} bij "${ex.prompt}"`);
    if (!ex.hintContext.splitsen) continue;
    split += 1;
    const { dividend, divisor, quotient } = ex.hintContext;
    const s = deelSplitsing(dividend, divisor);
    if (s.tensPart % (10 * divisor) !== 0 || s.tensPart + s.rest !== dividend || s.rest <= 0 || s.rest >= 10 * divisor) { fail('de splitsing klopt niet'); break; }
    if (s.tensAnswer + s.restAnswer !== quotient || s.restAnswer * divisor !== s.rest) { fail('de delen tellen niet op'); break; }
    if (ex.helpSum.answer !== s.tensAnswer || !ex.helpSum.intro.includes(`${s.tensPart} en ${s.rest}`)) { fail('de hulpsom is niet het eerste deel'); break; }
    if (quotient <= 10 || quotient % 10 === 0 || dividend > 200) { fail('geen splitssom'); break; }
  }
  if (split === 0 || split === 300) problems.push(`Delen door splitsen: ${split} van de 300 sommen waren splitssommen`);
  return problems;
}

// Kloktips (D23): each tip comes with the mistake it is meant for. Wrong tips for right answers are
// checked for every clock sum in tipProblem.
function klokTipProblems() {
  const problems = [];
  const tipFor = (tijd, inWords, values) => klokTips(tijd, inWords).find((t) => t.match(values));
  const time = (uur12, minuten, uur24 = null, dagdeel = null) => ({ uur12, uur24, minuten, dagdeel });
  const expect = (label, tijd, inWords, values, word) => {
    const tip = tipFor(tijd, inWords, values);
    if (!tip || !tip.text.includes(word)) problems.push(`Kloktip: ${label} geeft niet de tip ("${tip ? tip.text : 'geen tip'}")`);
  };
  expect('kwart voor 4 als 4:45', time(3, 45), true, { uur: 4, minuten: 45 }, 'nog geen 4 uur');
  expect('half 4 als 4:30', time(3, 30), true, { uur: 4, minuten: 30 }, 'Het uur is dus 3');
  expect('kwart voor 4 als 3:15', time(3, 45), true, { uur: 3, minuten: 15 }, '45');
  expect('kwart over 4 als 4:45', time(4, 15), true, { uur: 4, minuten: 45 }, 'ná het hele uur');
  expect('kwart over 4 als 14:15', time(4, 15), true, { uur: 14, minuten: 15 }, '4 + 12 = 16');
  expect('wijzerklok 4:45 als 5:45', time(4, 45), false, { uur: 5, minuten: 45 }, 'bijna bij de 5');
  expect('wijzerklok 2:45 als 2:15', time(2, 45), false, { uur: 2, minuten: 15 }, 'op de 9');
  expect("'s middags 16:15 als 4:15", time(4, 15, 16, "'s middags"), false, { uur: 4, minuten: 15 }, '4 + 12 = 16');
  if (tipFor(time(9, 15, 9, "'s ochtends"), false, { uur: 19, minuten: 15 })) problems.push("Kloktip: 's ochtends krijgt de tip voor de 24-uursklok");
  return problems;
}

// The level rules of D23: "zwak" below 75% (5 of 8 is, 6 of 8 isn't), a worked example only below
// 60%, and at most one level down per skill per session.
function masteryRuleProblems() {
  const problems = [];
  const skill = CURRICULUM.skills.find((s) => s.id === 'vermenigvuldigen_grote_getallen');
  const state = (results, tier = 2) => ({ tier, recentResults: results, totalAttempts: 30, lastPracticed: Date.now(), calibrationDone: true, lastTierChange: null, introSeen: true });
  const ofEight = (right) => Array(8).fill(true).fill(false, right);
  if (classifySkill(skill, state(ofEight(5)), {}).bucket !== 'zwak') problems.push('Keuzeregel: 5 van 8 goed is niet "zwak"');
  if (classifySkill(skill, state(ofEight(6)), {}).bucket === 'zwak') problems.push('Keuzeregel: 6 van 8 goed is "zwak"');
  if (needsExample(state([true, true, true, true, true, false, false]))) problems.push('Keuzeregel: een voorbeeld bij 71% goed');
  const once = state(ofEight(8), 3);
  recordAnswer(skill, once, false, 4, false, { solutionShown: true });
  if (once.tier !== 2) problems.push('Keuzeregel: de uitleg verlaagt het niveau niet');
  const twice = state(ofEight(8), 3);
  recordAnswer(skill, twice, false, 4, false, { solutionShown: true, noDrop: true });
  if (twice.tier !== 3) problems.push('Keuzeregel: een tweede daling in één sessie gaat toch door');
  // Zeg het getal, checked by the child herself (D26): practised, so not "lang niet geoefend" or
  // "nieuw" again in the next round, but her own verdict changes neither the level nor the results.
  const speak = CURRICULUM.skills.find((s) => s.exerciseType === 'getal_zeggen');
  if (speak) {
    const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
    const practised = state(ofEight(8), 1);
    practised.lastPracticed = weekAgo;
    recordPracticeOnly(practised);
    // 8 of 8 right, practised just now: "sterk" (a week-old date would make it "automatiseren").
    if (classifySkill(speak, practised, {}).bucket !== 'sterk') problems.push('Keuzeregel: zelf nagekeken telt niet als geoefend');
    if (practised.tier !== 1 || practised.recentResults.length !== 8) problems.push('Keuzeregel: zelf nagekeken verandert het niveau');
    const fresh = { tier: 1, recentResults: [], totalAttempts: 0, lastPracticed: null, calibrationDone: false, lastTierChange: null, introSeen: true };
    recordPracticeOnly(fresh);
    if (classifySkill(speak, fresh, {}).bucket === 'nieuw') problems.push('Keuzeregel: zelf nagekeken blijft "nieuw"');
  }
  return problems;
}

// Thema-ronde (D24): at most 3 themes, each one category of the child's own skills, a theme with a
// "zwak" skill first, and no waiting skill (the tafels of 11 and 12 before 6-9 go well) in a theme.
function themeProblems() {
  const problems = [];
  const skills = skillsForGroep(CURRICULUM.skills, 6);
  const byId = Object.fromEntries(skills.map((s) => [s.id, s]));
  const state = (results, tier) => ({ tier, recentResults: results, totalAttempts: 20, lastPracticed: Date.now(), calibrationDone: true, lastTierChange: null, introSeen: true });
  const good = Array(8).fill(true);
  const states = {
    vermenigvuldigen_tafel_6: state(good, 3), vermenigvuldigen_tafel_8: state(good, 3), vermenigvuldigen_tafel_9: state(good, 3),
    vermenigvuldigen_tafel_7: state([true, false, true, false, true, true, false, true], 3),
    klokkijken: state([true, true, true, true, true, false, false, false], 2),
    optellen_tot_100000: state(good, 1)
  };
  const themes = suggestThemes(skills, states, 6);
  if (themes.length === 0 || themes.length > 3) problems.push(`Thema-ronde: ${themes.length} thema's voorgesteld`);
  if (!themes.length || themes[0].category !== 'Klok') problems.push(`Thema-ronde: het thema met een zwak onderwerp komt niet eerst (${themes.map((t) => t.category).join(', ')})`);
  themes.forEach((t) => {
    if (!t.skillIds.length || t.skillIds.some((id) => !byId[id] || byId[id].category !== t.category)) problems.push(`Thema-ronde: ${t.category} bevat onderwerpen van buiten het thema`);
    if (t.skillIds.includes('vermenigvuldigen_tafel_12')) problems.push('Thema-ronde: de tafel van 12 zit in een thema terwijl de tafel van 7 niet goed gaat');
  });
  return problems;
}

// Kleuters (D26): what is wrong with a sum's cards, or null. Every card different, whole, 0 to
// 20, the answer among them, as many as the level says; the answer within the level's numbers.
function choiceProblem(exercise, tier) {
  const answer = exercise.correctAnswer.antwoord;
  const low = tier.min !== undefined ? tier.min : 0;
  if (answer < low || answer > tier.max) return `antwoord ${answer} valt buiten het niveau`;
  if (exercise.answerMode === 'speak') {
    if (numbersInSpeech(exercise.speech).includes(answer)) return 'het voorlezen verraadt het getal';
    return null;
  }
  const cards = exercise.choices || [];
  if (exercise.answerMode !== 'choices') return 'geen kaartjes';
  if (cards.length !== tier.choices) return `${cards.length} kaartjes in plaats van ${tier.choices}`;
  if (new Set(cards).size !== cards.length) return 'twee dezelfde kaartjes';
  if (!cards.every((c) => isWholeNumber(c) && c <= 20)) return 'een kaartje is geen getal van 0 tot 20';
  if (!cards.includes(answer)) return 'het goede kaartje ontbreekt';
  if (exercise.exerciseType === 'getal_kiezen' && !numbersInSpeech(exercise.speech).includes(answer)) return 'het voorlezen noemt het getal niet';
  if (namesNumber(exercise.prompt, answer) && exercise.exerciseType !== 'stippen_kiezen') return 'de vraag verraadt het antwoord';
  return null;
}

function kleuterProblems() {
  const problems = [];
  const skills = CURRICULUM.skills.filter((s) => s.groepen && s.groepen[0] === 2);
  if (skills.length !== 4) problems.push(`Kleuters: ${skills.length} onderwerpen in plaats van 4`);
  skills.forEach((skill) => skill.tiers.forEach((tier) => {
    let mixUpSeen = false;
    for (let i = 0; i < 300; i++) {
      const ex = Exercises[skill.exerciseType](tier, skill);
      const problem = choiceProblem(ex, tier);
      if (problem) { problems.push(`${skill.name} niveau ${tier.tier}: ${problem} bij "${ex.logPrompt}"`); break; }
      const n = ex.correctAnswer.antwoord;
      if (tier.tricky && n >= 13 && n <= 19 && ex.choices.includes(n - 10)) mixUpSeen = true;
    }
    if (tier.tricky && !mixUpSeen) problems.push(`${skill.name} niveau ${tier.tier}: nooit 4 naast 14 als lastig kaartje`);
  }));
  // The check itself must catch a broken sum: the right card left out.
  const skill = skills.find((s) => s.exerciseType === 'getal_kiezen');
  if (skill) {
    const tier = skill.tiers[0];
    const ex = Exercises.getal_kiezen(tier, skill);
    const broken = Object.assign({}, ex, { choices: ex.choices.map((c) => (c === ex.correctAnswer.antwoord ? c + 50 : c)) });
    if (!choiceProblem(broken, tier)) problems.push('Kleuters: de controle ziet een ontbrekend goed kaartje niet');
  }
  // What the iPad hears, to the number the child said.
  [[['veertien'], 14, 14], [['Eén'], 1, 1], [['14'], 14, 14], [['hallo'], 3, null], [['vier', 'veertien'], 14, 4], [['hallo', 'veertien'], 14, 14], [['Vijf tien'], 15, 15], [['een tien'], 1, 1],
    [['vier'], 14, 4], [['Achttien.'], 18, 18], [['tweede'], 2, null], [['nul'], 0, 0], [[], 5, null]]
    .forEach(([heard, expected, want]) => {
      const got = heardNumber(heard, expected);
      if (got !== want) problems.push(`Kleuters: "${heard.join(' / ')}" wordt ${got} in plaats van ${want}`);
    });
  return problems;
}

function deviceReport() {
  const report = [];
  const speech = 'speechSynthesis' in window;
  const dutch = speech && window.speechSynthesis.getVoices().some((v) => v.lang.replace('_', '-').toLowerCase().startsWith('nl'));
  report.push(speech ? `voorlezen: ja${dutch ? ', Nederlandse stem gevonden' : ' (Nederlandse stem nog niet zichtbaar)'}` : 'voorlezen: niet beschikbaar op dit apparaat');
  report.push(window.visualViewport ? 'passend maken boven het toetsenbord: ja' : 'passend maken boven het toetsenbord: niet beschikbaar');
  report.push(window.SpeechRecognition || window.webkitSpeechRecognition
    ? 'luisteren (Zeg het getal, groep 2): ja' : 'luisteren (Zeg het getal, groep 2): niet beschikbaar, het kind kijkt zelf na');
  let storage = false;
  try { localStorage.setItem('reken-app-selftest', '1'); localStorage.removeItem('reken-app-selftest'); storage = true; } catch (e) { storage = false; }
  report.push(storage ? 'voortgang bewaren: ja' : 'voortgang bewaren: LUKT NIET (privémodus?)');
  report.push(`cloud: ${window.Cloud ? window.Cloud.state + (window.Cloud.problem ? ` (${window.Cloud.problem})` : '') : 'niet geladen'}`);
  return report;
}

// Returns { skills, levels, sums, problems: ['Tafel van 6 niveau 2: ...'], device: [...] }.
function runSelfTest() {
  const problems = timeWordsProblems().concat(parkProblems(), islandProblems(), tempoProblems(), syncProblems(), extraTafelProblems(), minusProblems(),
    nullenProblems(), splitsenProblems(), klokTipProblems(), masteryRuleProblems(), themeProblems(), kleuterProblems());
  let levels = 0;
  let sums = 0;
  const skills = CURRICULUM.skills.filter((s) => s.implemented);
  skills.forEach((skill) => {
    skill.tiers.forEach((tier) => {
      levels += 1;
      let found = null;
      for (let i = 0; i < SELFTEST_SUMS_PER_LEVEL && !found; i++) {
        sums += 1;
        try {
          const exercise = Exercises[skill.exerciseType](tier, skill);
          const problem = exerciseProblem(exercise);
          if (problem) found = `${problem} bij "${exercise.prompt}"`;
        } catch (e) {
          found = `de som kan niet gemaakt worden (${e.message})`;
        }
      }
      if (found) problems.push(`${skill.name}, niveau ${tier.tier}: ${found}`);
    });
  });
  return { skills: skills.length, levels, sums, problems, device: deviceReport() };
}

function selfTestSummary(result) {
  const lines = result.problems.length === 0
    ? [`✓ Alles in orde: ${result.skills} soorten sommen op ${result.levels} niveaus, ${formatNumberNL(result.sums)} sommen gecontroleerd.`]
    : [`✗ ${result.problems.length} probleem/problemen gevonden (maak een foto en stuur hem door):`,
      ...result.problems.slice(0, SELFTEST_MAX_PROBLEMS_SHOWN)];
  return lines.concat(result.device.map((line) => `· ${line}`), `· versie ${APP_VERSION}`);
}
