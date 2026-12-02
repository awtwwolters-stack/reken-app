// Simple, explainable mastery tracking - no machine learning.
// Every decision this file makes can be printed as a plain-language reason,
// which is what the parent/debug view (parent.html) shows.

// Level rules are deliberately asymmetric: going up needs more evidence than going down.
// A symmetric rule settles where the child succeeds ~50% of the time; this settles near
// the 75-85% target (0.8^3 is about 0.5). Tuned by simulation, see BACKLOG.md.
const RESULT_WINDOW = 8;
const MIN_TIER = 1;
const CALIBRATION_ATTEMPTS = 6;
const CALIBRATION_UP_STREAK = 3;
const STEADY_UP_MIN_ANSWERS = 8;
const STEADY_UP_RATE = 0.9;
const STEADY_DOWN_MIN_ANSWERS = 6;
const STEADY_DOWN_RATE = 0.5;
const WEAK_MIN_ANSWERS = 5;
const WEAK_RATE = 0.6;
// Below the 75-85% the app aims for: such a skill gets extra practice ("zwak", D23). The lower
// WEAK_RATE stays for what needs clear evidence: a worked example every session (D17) and a
// prerequisite that holds a new skill back.
const ZWAK_RATE = 0.75;
const DAYS_UNTIL_DUE_FOR_REVIEW = 2;
const MIN_SETTLED_SKILLS_FOR_PERSONAL_START = 3;
// A new skill starts this many levels below the groep estimate: the first sums should feel doable
// (a child one level below the estimate otherwise scored only ~50% in their first session).
// Three right in a row still moves up a level, so a child who finds it easy loses only a few sums.
const GENTLE_START_LEVELS = 1;
// A child can climb to at most this many groepen above their own: stay close to the class.
const CEILING_GROEPEN_ABOVE = 1;
// A right answer that took longer than this (pauses excluded) is right, but not yet fluent:
// it counts as correct (never as a mistake) but doesn't help towards a level up.
const SLOW_ANSWER_MS = 90 * 1000;
// Stored in recentResults instead of `true` for such an answer (truthy, so success rates count it).
const SLOW_CORRECT = 'slow';

const MIN_SESSION_SKILLS = 4;
const MAX_SESSION_SKILLS = 6;
const MAX_SKILLS_PER_CATEGORY = 2;
const BUCKET_WEIGHTS = { zwak: 3, nieuw: 3, kalibreren: 3, automatiseren: 2, herhalen: 1, sterk: 1, later: 1 };

function maxTier(skill) {
  return skill.tiers.length;
}

function successRate(skillState) {
  const results = skillState.recentResults;
  if (results.length === 0) return null;
  const correct = results.filter(Boolean).length;
  return correct / results.length;
}

function daysSince(timestamp) {
  if (!timestamp) return Infinity;
  return (Date.now() - timestamp) / (1000 * 60 * 60 * 24);
}

// At the right level a child still misses ~1 in 5, so "struggling" needs clearly more than that.
// Practised, and the recent answers (when there are enough to tell) mostly right.
const GOES_WELL_RATE = 0.75;
function goesWell(skillState) {
  if (!skillState || !skillState.totalAttempts) return false;
  return skillState.recentResults.length < WEAK_MIN_ANSWERS || successRate(skillState) >= GOES_WELL_RATE;
}

function isClearlyStruggling(skillState) {
  const rate = successRate(skillState);
  return skillState.recentResults.length >= WEAK_MIN_ANSWERS && rate < WEAK_RATE;
}

// Calibration: the first answers on a skill, to find its level quickly. It ends early at
// the first step down - the level has been found, and stepping back up would ping-pong.
function isCalibrating(skillState) {
  return skillState.totalAttempts < CALIBRATION_ATTEMPTS && !skillState.calibrationDone;
}

// Updates a skill's state after one answer. Returns the reason if the level changed, else null.
// Only fast right answers count towards a level up.
function isFastCorrect(result) {
  return result === true;
}

// `ceiling` is the highest level this child may reach (groepCeilingTier); `slow` marks a right
// answer that took longer than SLOW_ANSWER_MS. `limits`:
// - calibrationTop: the quick start rule (3 right in a row) lifts a child no higher than this, the
//   level of their own groep. Real use showed why: a child who started well was carried two
//   groepen up in ten minutes, met sums she couldn't do, and started quitting. Above the own
//   groep only the steady rule (8 answers, 90% right and fast) moves up.
// - solutionShown: the worked solution was needed, so the level goes down one at once.
// - noDrop: this skill already went down a level this session; it doesn't go down again (D23). Real
//   use: three worked solutions in one session took a clock skill from level 4 to 1.
function recordAnswer(skill, skillState, wasCorrect, ceiling = maxTier(skill), slow = false, limits = {}) {
  const calibrating = isCalibrating(skillState);
  skillState.recentResults.push(wasCorrect && slow ? SLOW_CORRECT : wasCorrect);
  if (skillState.recentResults.length > RESULT_WINDOW) {
    skillState.recentResults.shift();
  }
  skillState.totalAttempts += 1;
  skillState.lastPracticed = Date.now();

  const results = skillState.recentResults;
  const rate = successRate(skillState);
  let direction = 0;
  let why = '';

  const calibrationTop = limits.calibrationTop === undefined ? Infinity : limits.calibrationTop;
  if (limits.solutionShown) {
    direction = -1;
    why = 'de uitleg was nodig';
  } else if (calibrating) {
    const lastUp = results.slice(-CALIBRATION_UP_STREAK);
    const wrongInLastThree = results.slice(-3).filter((r) => !r).length;
    if (lastUp.length === CALIBRATION_UP_STREAK && lastUp.every(isFastCorrect)) {
      if (skillState.tier < calibrationTop) {
        direction = 1;
        why = `${CALIBRATION_UP_STREAK} keer op rij goed tijdens het bepalen van het niveau`;
      }
    } else if (wrongInLastThree >= 2) {
      direction = -1;
      why = '2 van de laatste 3 niet in één keer goed tijdens het bepalen van het niveau';
    }
  } else if (results.length >= STEADY_UP_MIN_ANSWERS && results.filter(isFastCorrect).length / results.length >= STEADY_UP_RATE) {
    direction = 1;
    why = `laatste ${results.length} antwoorden ${Math.round(rate * 100)}% goed, vlot`;
  } else if (results.length >= STEADY_DOWN_MIN_ANSWERS && rate < STEADY_DOWN_RATE) {
    direction = -1;
    why = `laatste ${results.length} antwoorden maar ${Math.round(rate * 100)}% goed`;
  }

  if (direction === -1 && limits.noDrop) {
    // The level has been found already: calibration ends here too, as it would with the drop.
    skillState.calibrationDone = true;
    return null;
  }

  const from = skillState.tier;
  // Never above the ceiling; bringing a level down to it is applyCeiling's job, not this one's.
  const top = Math.min(maxTier(skill), Math.max(ceiling, from));
  const to = Math.min(top, Math.max(MIN_TIER, from + direction));
  if (to === from) return null;

  if (direction === -1) skillState.calibrationDone = true;
  skillState.tier = to;
  // Answers given at the old level say nothing about the new one: collect fresh evidence.
  skillState.recentResults = [];
  const reason = `niveau ${from} → ${to}: ${why}`;
  skillState.lastTierChange = { at: Date.now(), from, to, reason };
  return reason;
}

// A sum the child checked herself (Zeg het getal without listening, D26): practised, but her own
// verdict says nothing about her level, so no result and no level change. Without this the record
// was wrong (backup of 2026-12-02): the skill showed "lang niet geoefend" after every round, and on
// an iPad that never listened it stayed "nieuw". Between iPads, mergeSkill keeps the level and
// answers of a side that really answered over a side that only did this.
function recordPracticeOnly(skillState) {
  skillState.totalAttempts += 1;
  skillState.lastPracticed = Date.now();
}

// Classifies a skill into a bucket, with a human-readable reason. Used both for
// session selection and for the parent/debug view.
function classifySkill(skill, skillState, allSkillStates) {
  const rate = successRate(skillState);
  const overdue = daysSince(skillState.lastPracticed) >= DAYS_UNTIL_DUE_FOR_REVIEW;

  // Extra practice beyond the method (the tafels of 11 and 12, D21) waits whenever one of its
  // prerequisites doesn't go well, also after it has started: it never pushes those out.
  if (skill.onlyWhenPrerequisitesGoWell && !skill.prerequisites.every((id) => goesWell(allSkillStates[id]))) {
    return { bucket: 'later', reason: 'wacht tot de voorkennis goed gaat' };
  }

  if (skillState.totalAttempts === 0) {
    // A prerequisite only blocks a skill on clear evidence of struggle (the same bar as
    // "zwak") - never because it's unproven or had a few unlucky answers.
    const prereqsMet = skill.prerequisites.every((prereqId) => {
      const prereqState = allSkillStates[prereqId];
      return !prereqState || !isClearlyStruggling(prereqState);
    });
    if (prereqsMet) {
      return { bucket: 'nieuw', reason: 'nog niet geoefend, voorkennis is aanwezig' };
    }
    return { bucket: 'later', reason: 'voorkennis nog niet sterk genoeg' };
  }
  if (isCalibrating(skillState)) {
    return { bucket: 'kalibreren', reason: `niveau wordt nog bepaald (nu ${skillState.tier} van ${maxTier(skill)})` };
  }
  // Too few answers at this level to call it weak or strong yet (e.g. just after a level change).
  if (skillState.recentResults.length < WEAK_MIN_ANSWERS) {
    return { bucket: 'kalibreren', reason: `niveau ${skillState.tier}, nog te weinig antwoorden om te beoordelen` };
  }
  // Extra practice beyond the method (the tafels of 11 and 12) only counts as "zwak" on clear
  // evidence: it must not take the priority slots from the method's own skills.
  if (rate < (skill.onlyWhenPrerequisitesGoWell ? WEAK_RATE : ZWAK_RATE)) {
    return { bucket: 'zwak', reason: `laag slagingspercentage (${Math.round(rate * 100)}%)` };
  }
  if (rate >= STEADY_UP_RATE && overdue) {
    const days = Math.floor(daysSince(skillState.lastPracticed));
    return { bucket: 'automatiseren', reason: `sterk, maar ${days} dag(en) niet geoefend` };
  }
  if (overdue) {
    return { bucket: 'herhalen', reason: 'lang niet geoefend' };
  }
  return { bucket: 'sterk', reason: `${Math.round(rate * 100)}% goed op niveau ${skillState.tier}` };
}

// Where a not-yet-practised skill starts for this child: the curriculum's estimate, shifted
// by how this child does elsewhere (one level below the estimate on average -> start one lower).
// The curriculum's estimate for a child in `groep`: the highest tier labelled at or below it,
// so "level 1" means the same school year for every skill.
function groepStartTier(skill, groep) {
  const fitting = skill.tiers.filter((t) => t.groep <= groep);
  return fitting.length ? fitting[fitting.length - 1].tier : MIN_TIER;
}

// The highest level a child in `groep` may reach: labelled at most one groep above their own.
function groepCeilingTier(skill, groep) {
  return groepStartTier(skill, groep + CEILING_GROEPEN_ABOVE);
}

// A level above the ceiling (reached before the ceiling existed, or after the groep was changed)
// comes down to it. Returns the reason, or null if nothing changed.
function applyCeiling(skill, skillState, groep) {
  const ceiling = groepCeilingTier(skill, groep);
  if (skillState.tier <= ceiling) return null;
  const from = skillState.tier;
  skillState.tier = ceiling;
  skillState.recentResults = [];
  const reason = `niveau ${from} → ${ceiling}: maximaal één groep boven groep ${groep}`;
  skillState.lastTierChange = { at: Date.now(), from, to: ceiling, reason };
  return reason;
}

// A level above the child's own groep that the quick start rule reached, without enough fast right
// answers there to show it fits, goes back to the own-groep level. Checked once per skill, when
// the child next practises it (not when data loads: with cloud sync a device holding an older
// copy must never rewrite a profile on its own). Returns the reason, or null.
const PROVEN_FAST_RIGHT = 5;

function applyFastClimbCorrection(skill, skillState, groep) {
  if (skillState.climbChecked) return null;
  skillState.climbChecked = true;
  const own = groepStartTier(skill, groep);
  const change = skillState.lastTierChange;
  const byQuickStart = !!change && /tijdens het bepalen/.test(change.reason) && change.to > change.from;
  const proven = skillState.recentResults.filter(isFastCorrect).length >= PROVEN_FAST_RIGHT;
  if (skillState.tier <= own || !byQuickStart || proven) return null;
  const from = skillState.tier;
  skillState.tier = own;
  skillState.recentResults = [];
  skillState.calibrationDone = true;
  const reason = `niveau ${from} → ${own}: de snelle start gaat niet hoger dan groep ${groep}`;
  skillState.lastTierChange = { at: Date.now(), from, to: own, reason };
  return reason;
}

// Mastered: at the highest level this child can reach, and (nearly) always right and fast there.
// More of the same teaches nothing and bores: such a skill comes up once per session.
function isMastered(skill, skillState, groep) {
  const results = skillState.recentResults;
  return skillState.tier >= groepCeilingTier(skill, groep) && results.length >= STEADY_UP_MIN_ANSWERS
    && results.filter(isFastCorrect).length / results.length >= STEADY_UP_RATE;
}

// Does this skill first get a worked example? Once for a skill the child doesn't yet do well
// (new, or practised without the app ever having shown how), and again - once per session, the
// caller's job - while it clearly goes badly. A skill that goes well never gets one.
function needsExample(skillState) {
  const results = skillState.recentResults;
  const goesWell = results.length >= CONFIDENT_MIN_ANSWERS && successRate(skillState) >= CONFIDENT_RATE;
  return (!skillState.introSeen && !goesWell) || isClearlyStruggling(skillState);
}

// Skills this child is clearly good at right now, best first: for the first sums of a session and
// for the sum right after a worked solution, so practice opens with (and returns to) success.
const CONFIDENT_MIN_ANSWERS = 4;
const CONFIDENT_RATE = 0.8;

function confidentSkillIds(profileSkillStates, skillsById, excludeIds = []) {
  return Object.entries(profileSkillStates)
    .filter(([id, state]) => skillsById[id] && !excludeIds.includes(id)
      && state.recentResults.length >= CONFIDENT_MIN_ANSWERS && successRate(state) >= CONFIDENT_RATE)
    .sort(([, a], [, b]) => successRate(b) - successRate(a) || b.recentResults.length - a.recentResults.length)
    .map(([id]) => id);
}

// Start one level below the groep estimate (GENTLE_START_LEVELS). Once enough skills have
// settled, also shifted by how this child does elsewhere compared to the estimate.
function personalStartTier(skill, profileSkillStates, skillsById, groep = DEFAULT_GROEP) {
  const estimate = groepStartTier(skill, groep);
  const offsets = Object.entries(profileSkillStates)
    .filter(([id, state]) => skillsById[id] && state.totalAttempts > 0 && !isCalibrating(state))
    .map(([id, state]) => state.tier - groepStartTier(skillsById[id], groep));
  // One skill that dropped after two slips must not shift every new skill: wait for a few.
  // Truncate, not round: only shift when the child is a full level off on average. An uneven
  // child (+1 here, 0 there) should start new skills at the plain estimate.
  const offset = offsets.length < MIN_SETTLED_SKILLS_FOR_PERSONAL_START
    ? 0
    : Math.trunc(offsets.reduce((a, b) => a + b, 0) / offsets.length);
  const start = estimate + offset - GENTLE_START_LEVELS;
  return Math.min(groepCeilingTier(skill, groep), Math.max(MIN_TIER, start));
}

function stateOrNew(skill, profileSkillStates, skillsById, groep = DEFAULT_GROEP) {
  return profileSkillStates[skill.id]
    || emptySkillState(skill, personalStartTier(skill, profileSkillStates, skillsById, groep));
}

// The skills a child in `groep` practises: built, and meant for that groep.
function skillsForGroep(curriculumSkills, groep) {
  return curriculumSkills.filter((s) => s.implemented && s.groepen && s.groepen[0] <= groep && groep <= s.groepen[1]);
}

// `curriculumSkills` is the child's own set (skillsForGroep), so starting levels are only
// estimated from skills this child actually practises.
function classifyAll(curriculumSkills, profileSkillStates, groep) {
  const skillsById = Object.fromEntries(curriculumSkills.map((s) => [s.id, s]));
  return curriculumSkills
    .filter((s) => s.implemented)
    .map((skill) => {
      const state = stateOrNew(skill, profileSkillStates, skillsById, groep);
      return { skill, state, ...classifySkill(skill, state, profileSkillStates) };
    });
}

// Thema-ronde (D24): the themes (curriculum categories) the app offers the child, at most 3: first
// one with a "zwak" skill, then the one furthest below the child's own groep level (only practised
// skills count, so a theme isn't offered just for being new), then the longest not practised (a theme never practised last). Skills
// that wait ("later", like the tafels of 11 and 12 before 6-9 go well) are left out of a theme.
const THEMES_OFFERED = 3;

function suggestThemes(curriculumSkills, profileSkillStates, groep) {
  const byCategory = {};
  classifyAll(curriculumSkills, profileSkillStates, groep)
    .filter((e) => e.bucket !== 'later')
    .forEach((e) => { (byCategory[e.skill.category] = byCategory[e.skill.category] || []).push(e); });
  return Object.entries(byCategory)
    .map(([category, entries]) => ({
      category,
      skillIds: entries.map((e) => e.skill.id),
      weak: entries.some((e) => e.bucket === 'zwak'),
      behind: Math.max(0, ...entries.filter((e) => e.state.totalAttempts > 0).map((e) => groepStartTier(e.skill, groep) - e.state.tier)),
      // Never practised counts as just practised: new topics come through the normal session.
      lastPracticed: Math.max(0, ...entries.map((e) => e.state.lastPracticed || 0)) || Infinity
    }))
    .sort((a, b) => (b.weak - a.weak) || (b.behind - a.behind) || (a.lastPracticed - b.lastPracticed))
    .slice(0, THEMES_OFFERED);
}

// Chooses the 4-6 skills a session focuses on. Returns [{ skillId, bucket, reason }].
function selectSessionSkills(curriculumSkills, profileSkillStates, groep) {
  const entries = classifyAll(curriculumSkills, profileSkillStates, groep);
  const picks = [];
  const perCategory = {};
  const mastered = (entry) => isMastered(entry.skill, entry.state, groep);

  // The caps (2 per category, 1 mastered skill) give way only when a session can't be filled otherwise.
  function canAdd(entry, respectCaps = true) {
    if (picks.includes(entry) || picks.length >= MAX_SESSION_SKILLS) return false;
    if (!respectCaps) return true;
    if (mastered(entry) && picks.some(mastered)) return false;
    return (perCategory[entry.skill.category] || 0) < MAX_SKILLS_PER_CATEGORY;
  }
  function add(entry) {
    picks.push(entry);
    perCategory[entry.skill.category] = (perCategory[entry.skill.category] || 0) + 1;
  }
  function addUpTo(candidates, limit) {
    let added = 0;
    for (const entry of candidates) {
      if (added >= limit) break;
      if (canAdd(entry)) { add(entry); added += 1; }
    }
  }
  const inBucket = (bucket) => entries.filter((e) => e.bucket === bucket);
  const oldestFirst = (a, b) => (a.state.lastPracticed || 0) - (b.state.lastPracticed || 0);

  addUpTo(inBucket('zwak').sort((a, b) => successRate(a.state) - successRate(b.state)), 2);

  // New skills: curriculum order, but first categories the child has never practised, then
  // categories this session doesn't have yet - otherwise late categories (verhaalsommen) starve.
  // On a first session everything is new, so new skills may fill the whole session.
  const nothingPracticedYet = entries.every((e) => e.state.totalAttempts === 0);
  const newLimit = nothingPracticedYet ? MAX_SESSION_SKILLS : 2;
  const practisedCategories = new Set(entries.filter((e) => e.state.totalAttempts > 0).map((e) => e.skill.category));
  const fresh = inBucket('nieuw');
  for (let n = 0; n < newLimit; n++) {
    const unrepresented = (e) => canAdd(e) && !perCategory[e.skill.category];
    const next = fresh.find((e) => unrepresented(e) && !practisedCategories.has(e.skill.category))
      || fresh.find(unrepresented)
      || fresh.find((e) => canAdd(e));
    if (!next) break;
    add(next);
  }

  addUpTo(inBucket('kalibreren').sort(oldestFirst), 2);
  addUpTo(inBucket('automatiseren').sort(oldestFirst), 1);
  addUpTo(inBucket('herhalen').sort(oldestFirst), 1);

  // Top up to the minimum; relax the category cap only if that's the only way to get there.
  const topUpOrder = [
    ...inBucket('nieuw'), ...inBucket('kalibreren'), ...inBucket('zwak'),
    ...inBucket('sterk').sort(oldestFirst), ...inBucket('automatiseren'),
    ...inBucket('herhalen'), ...inBucket('later')
  ];
  for (const entry of topUpOrder) {
    if (picks.length >= MIN_SESSION_SKILLS) break;
    if (canAdd(entry)) add(entry);
  }
  for (const entry of topUpOrder) {
    if (picks.length >= MIN_SESSION_SKILLS) break;
    if (canAdd(entry, false)) add(entry);
  }

  return picks.map((p) => ({ skillId: p.skill.id, bucket: p.bucket, reason: p.reason }));
}

// Picks the next exercise's skill among the session's skills, weighted by the skill's
// *current* bucket (so a skill that turns weak mid-session gets more practice), never
// the same skill twice in a row. Returns { skillId, bucket, reason }.
// `skipIds`: mastered skills that already came up this session (skipped while there is another choice).
function pickNextSkill(sessionSkillIds, skillsById, profileSkillStates, previousSkillId, groep, skipIds = []) {
  let candidates = sessionSkillIds.filter((id) => id !== previousSkillId && !skipIds.includes(id));
  if (candidates.length === 0) candidates = sessionSkillIds.filter((id) => id !== previousSkillId);
  if (candidates.length === 0) candidates = sessionSkillIds;

  const weighted = candidates.map((id) => {
    const skill = skillsById[id];
    const state = stateOrNew(skill, profileSkillStates, skillsById, groep);
    const { bucket, reason } = classifySkill(skill, state, profileSkillStates);
    return { skillId: id, bucket, reason, weight: BUCKET_WEIGHTS[bucket] || 1 };
  });

  const total = weighted.reduce((sum, w) => sum + w.weight, 0);
  let roll = Math.random() * total;
  for (const w of weighted) {
    roll -= w.weight;
    if (roll < 0) return w;
  }
  return weighted[weighted.length - 1];
}
