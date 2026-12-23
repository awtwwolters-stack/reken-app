// Parent/debug view: session history, backup, and what the adaptive system knows per skill.
// Deliberately functional rather than polished. All text is set with textContent, never as
// HTML, because a restored backup file is outside data.

function formatDate(timestamp) {
  if (!timestamp) return 'nooit';
  const d = new Date(timestamp);
  return d.toLocaleDateString('nl-NL') + ' ' + d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
}

function node(tag, text, className) {
  const e = document.createElement(tag);
  if (text !== undefined && text !== null) e.textContent = String(text);
  if (className) e.className = className;
  return e;
}

function tableRow(cells, cellTag = 'td') {
  const tr = document.createElement('tr');
  cells.forEach((c) => tr.appendChild(node(cellTag, c)));
  return tr;
}

function skillName(skillsById, id) {
  return skillsById[id] ? skillsById[id].name : id;
}

function helpText(ex) {
  // Zeg het getal (D26): what the iPad heard, and a sum the child checked herself (not counted).
  const heard = (ex.heard ? ` · gehoord: ${ex.heard.map((n) => (n === null ? '?' : n)).join(', ')}` : '')
    + (ex.listen ? ` · microfoon: ${ex.listen.join(', ')}` : '');
  if (ex.selfChecked) return `zelf nagekeken: ${ex.answers[ex.answers.length - 1] || '-'} (telt niet mee)${heard}`;
  if (heard) return `${helpTextTyped(ex)}${heard}`;
  return helpTextTyped(ex);
}

function helpTextTyped(ex) {
  if (ex.firstTryCorrect) return ex.slow ? 'meteen goed, maar traag (telt niet om omhoog te gaan)' : 'meteen goed';
  const hints = ex.hintsShown === 1 ? '1 hint' : `${ex.hintsShown} hints`;
  // D23: the hulpsom's answer, and a wrong answer typed twice (the tip wasn't read).
  const extra = [ex.helpSum !== undefined ? `hulpsom: ${ex.helpSum}` : '', ex.repeated ? 'zelfde antwoord nog eens' : ''].filter(Boolean).join(', ');
  return `${ex.solutionShown ? `${hints} + uitleg getoond` : `${hints}, toen goed`}${extra ? ` (${extra})` : ''}`;
}

const ALL_CHILDREN = 'all';
const OVERVIEW_DAYS = 7;

// Named children only ('' for the old unnamed test profile and removed children).
function childName(state, profileId) {
  const profile = state.profiles[profileId];
  return profile && profile.name ? profile.name : '';
}

// "niveau 2 → 3: ..." (several joined by "; "): how often a level went up and down.
function levelMoves(exercises) {
  let up = 0;
  let down = 0;
  exercises.forEach((ex) => {
    const matches = (ex.levelChange || '').match(/niveau \d+ → \d+/g) || [];
    matches.forEach((m) => {
      const [from, to] = m.match(/\d+/g).map(Number);
      if (to > from) up += 1; else down += 1;
    });
  });
  return { up, down };
}

// Where a child stands compared with their own groep: the average over practised skills of
// (level - the level that fits the start of their groep).
function levelVersusGroep(profile, skillsById) {
  const groep = practiceGroep(profile);
  const practised = Object.entries(profile.skills || {}).filter(([id, st]) => skillsById[id] && st.totalAttempts > 0);
  if (practised.length === 0) return '-';
  const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  const level = average(practised.map(([, st]) => st.tier));
  const versus = average(practised.map(([id, st]) => st.tier - groepStartTier(skillsById[id], groep)));
  const nl = (n) => n.toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const place = Math.abs(versus) < 0.25 ? `op het niveau van groep ${groep}` : `${nl(Math.abs(versus))} ${versus > 0 ? 'boven' : 'onder'} groep ${groep}`;
  return `${nl(level)} (${place})`;
}

// One row per child for the last week: how much they practised and which way their levels moved.
function renderOverview(state, skillsById) {
  const tbody = document.getElementById('overview-body');
  tbody.innerHTML = '';
  const since = Date.now() - OVERVIEW_DAYS * 24 * 60 * 60 * 1000;
  listProfiles(state).forEach(({ id, profile }) => {
    const sessions = (state.sessions || []).filter((s) => s.profileId === id && Array.isArray(s.exercises) && s.exercises.length > 0 && new Date(s.startedAt).getTime() >= since);
    const exercises = sessions.flatMap((s) => s.exercises);
    const firstTry = exercises.filter((e) => e.firstTryCorrect).length;
    const moves = levelMoves(exercises);
    tbody.appendChild(tableRow([
      profile.name,
      currentGroep(profile),
      // Thema-rondes (D24) are counted apart: they are extra, not the session.
      `${sessions.filter((s) => s.kind !== 'thema').length} (${sessions.filter((s) => s.completed && s.kind !== 'thema').length} afgerond)${themeRounds(sessions)}`,
      Math.round(sessions.reduce((n, s) => n + (s.activeSeconds || 0), 0) / 60),
      exercises.length,
      exercises.length ? `${Math.round((firstTry / exercises.length) * 100)}%` : '-',
      `${moves.up} omhoog, ${moves.down} omlaag`,
      levelVersusGroep(profile, skillsById),
      `${profile.stars || 0} ★ verdiend, ${walletStars(profile)} ★ in de spaarpot`
    ]));
  });
}

function themeRounds(sessions) {
  const n = sessions.filter((s) => s.kind === 'thema').length;
  return n ? ` + ${n} thema-${n === 1 ? 'ronde' : 'rondes'}` : '';
}

function renderSessions(state, skillsById, profileId) {
  const container = document.getElementById('parent-sessions');
  container.innerHTML = '';
  const everyone = profileId === ALL_CHILDREN;
  const sessions = (state.sessions || []).filter((s) => everyone ? childName(state, s.profileId) : s.profileId === profileId).reverse();
  if (sessions.length === 0) {
    container.appendChild(node('p', 'Nog geen sessies gedaan.'));
    return;
  }

  sessions.forEach((s) => {
    const details = node('details');
    const exercises = s.exercises;

    if (!Array.isArray(exercises)) {
      // Session saved before the answer history existed: only totals are known.
      details.appendChild(node('summary', `${formatDate(s.startedAt || s.date)} — ${s.totalCorrect} van ${s.totalAttempts} goed (geen details bewaard)`));
      container.appendChild(details);
      return;
    }

    const minutes = Math.round((s.activeSeconds || 0) / 60);
    const firstTry = exercises.filter((e) => e.firstTryCorrect).length;
    const pct = exercises.length ? Math.round((firstTry / exercises.length) * 100) : 0;
    // The child's name first: with several children the list is scanned by who did what.
    const summary = node('summary', '');
    summary.appendChild(node('strong', childName(state, s.profileId)));
    if (s.kind === 'thema') summary.appendChild(document.createTextNode(` — Thema-ronde: ${s.theme}`));
    summary.appendChild(document.createTextNode(` — ${formatDate(s.startedAt)} — ${minutes} min, ${exercises.length} ${exercises.length === 1 ? 'som' : 'sommen'}, ${pct}% meteen goed — `));
    summary.appendChild(s.completed ? node('span', 'afgerond') : node('strong', `gestopt na ${minutes} min`, 'stopped'));
    details.appendChild(summary);

    const skills = (s.skills || []).map((k) => `${skillName(skillsById, k.skillId)} (${k.reason})`).join('; ');
    details.appendChild(node('p', `Gekozen vaardigheden: ${skills}`));

    const table = node('table');
    table.appendChild(tableRow(['Tijd', 'Vaardigheid', 'Niveau', 'Som', 'Antwoorden', 'Hulp', 'Seconden', 'Waarom gekozen', 'Niveauwijziging'], 'th'));
    exercises.forEach((ex) => {
      table.appendChild(tableRow([
        new Date(ex.at).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }),
        skillName(skillsById, ex.skillId),
        ex.tier,
        ex.prompt,
        (ex.answers || []).join(' → '),
        helpText(ex),
        ex.seconds,
        ex.reason,
        ex.levelChange || ''
      ]));
    });
    details.appendChild(table);
    container.appendChild(details);
  });
}

// "3 / 4", or "3 / 4 (max 3 voor groep 5)" when the ceiling is below the top level.
function levelText(skill, skillState, groep) {
  const ceiling = groepCeilingTier(skill, groep);
  // A stored level above the ceiling comes down at the child's next sum; show where it will be.
  const text = `${Math.min(skillState.tier, ceiling)} / ${maxTier(skill)}`;
  return ceiling < maxTier(skill) ? `${text} (max ${ceiling} voor groep ${groep})` : text;
}

function renderSkills(state, profileId) {
  document.getElementById('skills-section').classList.toggle('hidden', profileId === ALL_CHILDREN);
  document.getElementById('skills-choose-child').classList.toggle('hidden', profileId !== ALL_CHILDREN);
  if (profileId === ALL_CHILDREN) return;
  const profile = state.profiles[profileId];
  const profileSkills = (profile && profile.skills) || {};
  const tbody = document.getElementById('parent-table-body');
  tbody.innerHTML = '';

  // Only this child's skills; the not-yet-built groep-6 topics are listed for the older children.
  const groep = practiceGroep(profile);
  const childSkills = skillsForGroep(CURRICULUM.skills, groep);
  const childSkillsById = Object.fromEntries(childSkills.map((s) => [s.id, s]));
  const unbuilt = groep >= 5 ? CURRICULUM.skills.filter((s) => !s.implemented) : [];
  [...childSkills, ...unbuilt].forEach((skill) => {
    if (!skill.implemented) {
      const row = tableRow([skill.name, skill.domain]);
      const note = node('td', 'nog niet gebouwd (staat in de data, wachtend op implementatie)', 'not-implemented');
      note.colSpan = 7;
      row.appendChild(note);
      tbody.appendChild(row);
      return;
    }

    const skillState = stateOrNew(skill, profileSkills, childSkillsById, groep);
    const rate = successRate(skillState);
    const { bucket, reason } = classifySkill(skill, skillState, profileSkills);
    const change = skillState.lastTierChange;
    tbody.appendChild(tableRow([
      skill.name,
      skill.domain,
      levelText(skill, skillState, groep),
      rate === null ? '-' : `${Math.round(rate * 100)}%`,
      skillState.totalAttempts,
      formatDate(skillState.lastPracticed),
      bucket,
      reason,
      change ? `${formatDate(change.at)}: ${change.reason}` : '-'
    ]));
  });
}

function renderBackupStatus(state) {
  const status = document.getElementById('backup-status');
  if (!state.lastBackupAt) {
    status.textContent = 'Nog geen back-up gemaakt. De voortgang staat alleen in deze browser.';
    return;
  }
  const days = Math.floor((Date.now() - state.lastBackupAt) / (1000 * 60 * 60 * 24));
  status.textContent = `Laatste back-up: ${formatDate(state.lastBackupAt)} (${days === 0 ? 'vandaag' : `${days} dag(en) geleden`}).`;
}

function renderParentView() {
  const state = loadState();
  const skillsById = Object.fromEntries(CURRICULUM.skills.map((s) => [s.id, s]));
  const profileId = renderChildSelect(state);
  renderOverview(state, skillsById);
  renderBackupStatus(state);
  renderStars(state, profileId);
  renderTempo(state, profileId);
  renderSessions(state, skillsById, profileId);
  renderSkills(state, profileId);
}

// Earned stars never go down; the spaarpot is what is left after buying in the park (js/park.js).
function renderStars(state, profileId) {
  const box = document.getElementById('parent-stars');
  const profile = state.profiles[profileId];
  if (!profile) {
    box.textContent = '';
    return;
  }
  // Park and island (D30): the story per season, the last things bought and the land in each.
  const opened = AREAS.filter((area) => areaOpened(profile, area));
  const story = opened.map((area, i) => {
    const read = Math.min(areaOf(profile, area).storyRead || 0, area.story.length);
    return `seizoen ${i + 1} ${read} van ${area.story.length} gelezen (${chaptersUnlocked(profile, area)} vrijgespeeld)`;
  }).join(', ');
  const bought = opened.map((area) => {
    const place = areaOf(profile, area);
    const last = place.items.slice(-5).reverse()
      .map((b) => { const item = parkItem(b.id); return `${item ? `${item.emoji} ${item.name}` : b.id} (${b.price})`; });
    const land = (place.land || []).length;
    const parts = last.concat(land ? [`${land}× ${area.land.name.toLowerCase()} (${place.land.reduce((n, p) => n + p, 0)})`] : []);
    return parts.length ? `${capitalizedName(area.yourName.replace('je ', ''))}: ${parts.join(', ')}` : '';
  }).filter(Boolean);
  box.textContent = `Sterren: ${profile.stars || 0} verdiend · ${spentStars(profile)} uitgegeven · `
    + `${walletStars(profile)} in de spaarpot. Verhaal: ${story}.`
    + (bought.length ? ` Laatst gekocht: ${bought.join('. ')}.` : ' Nog niets gekocht.');
}

function capitalizedName(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Tempo-ronde (js/tempo.js): per kind the record and the latest scores, oldest first.
function renderTempo(state, profileId) {
  const box = document.getElementById('parent-tempo');
  const profile = state.profiles[profileId];
  const played = profile ? TEMPO_KINDS.filter((kind) => tempoEntry(profile, kind.id).rounds.length > 0) : [];
  box.textContent = played.length === 0 ? '' : `Tempo-ronde (goed in ${TEMPO_ROUNDS} minuten): ` + played.map((kind) => {
    const entry = tempoEntry(profile, kind.id);
    return `${kind.name}: record ${entry.best}, laatste ${entry.rounds.slice(-5).map((r) => r.score).join(', ')}`;
  }).join(' · ') + '.';
}

// Keeps the current choice; otherwise all children together. Returns the chosen profile id (or ALL_CHILDREN).
function renderChildSelect(state) {
  const select = document.getElementById('child-select');
  const previous = select.value;
  const profiles = listProfiles(state);
  select.innerHTML = '';
  select.appendChild(Object.assign(document.createElement('option'), { value: ALL_CHILDREN, textContent: 'Alle kinderen' }));
  profiles.forEach(({ id, profile }) => select.appendChild(Object.assign(document.createElement('option'), { value: id, textContent: profile.name })));
  const ids = [ALL_CHILDREN].concat(profiles.map((p) => p.id));
  select.value = ids.includes(previous) ? previous : ALL_CHILDREN;
  return select.value;
}

function showBackupMessage(text, isError = false) {
  const message = document.getElementById('backup-message');
  message.textContent = text;
  message.className = isError ? 'error' : '';
}

function backupFileName() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `reken-app-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}

function downloadFile(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// The first shareable variant: some share sheets refuse application/json but accept text/plain.
function shareableFile(contents, name) {
  if (!navigator.share || !navigator.canShare) return null;
  for (const type of ['application/json', 'text/plain']) {
    const file = new File([contents], name, { type });
    if (navigator.canShare({ files: [file] })) return file;
  }
  return null;
}

// Every outcome shows a message: a tap that seems to do nothing is indistinguishable from a bug.
async function makeBackup() {
  showBackupMessage('Back-up maken…');
  const state = loadState();
  state.lastBackupAt = Date.now();
  const contents = backupFileContents(state);
  const name = backupFileName();
  const shareable = shareableFile(contents, name);
  try {
    if (shareable) {
      // On the iPad this opens the share sheet (save to Files, AirDrop, mail).
      await navigator.share({ files: [shareable], title: 'Reken App back-up' });
      showBackupMessage(`Back-up gedeeld: ${name}. Kies "Bewaar in Bestanden" als je hem op de iPad wilt bewaren.`);
    } else {
      downloadFile(new File([contents], name, { type: 'application/json' }));
      showBackupMessage(`Back-up gedownload: ${name} (kijk bij Downloads of in Bestanden).`);
    }
  } catch (e) {
    if (e.name === 'AbortError') {
      showBackupMessage('Opslaan geannuleerd: er is geen back-up gemaakt.', true);
      return;
    }
    showBackupMessage(`Back-up mislukt (${e.name}: ${e.message}). Stuur deze melding door, dan zoeken we het uit.`, true);
    return;
  }
  saveState(state);
  renderBackupStatus(state);
}

// Works without any file or share support: the backup travels as plain text (Notities, mail).
async function copyBackup() {
  const state = loadState();
  state.lastBackupAt = Date.now();
  const contents = backupFileContents(state);
  try {
    await navigator.clipboard.writeText(contents);
    saveState(state);
    renderBackupStatus(state);
    showBackupMessage('Back-up gekopieerd. Plak hem nu in Notities of mail hem naar jezelf.');
  } catch (e) {
    const box = document.getElementById('backup-text');
    box.value = contents;
    box.focus();
    box.select();
    showBackupMessage('Automatisch kopiëren lukte niet. De back-up staat in het vak hieronder: selecteer alles en kopieer.', true);
  }
}

function restoreFromPaste() {
  const text = document.getElementById('backup-text').value.trim();
  if (!text) {
    showBackupMessage('Plak eerst een back-up in het vak.', true);
    return;
  }
  restoreFromText(text);
}

async function restoreBackup(event) {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  restoreFromText(await file.text());
}

function restoreFromText(text) {
  let imported;
  try {
    imported = parseBackupFile(text);
  } catch (e) {
    showBackupMessage('Dit is geen geldige Reken App back-up. Er is niets veranderd.', true);
    return;
  }
  const when = imported.lastBackupAt ? formatDate(imported.lastBackupAt) : 'een onbekende datum';
  if (window.Cloud && ['loading', 'linking'].includes(window.Cloud.state)) {
    showBackupMessage('De cloud is nog aan het laden. Probeer het over een paar seconden opnieuw; er is niets veranderd.', true);
    return;
  }
  const everywhere = window.Cloud && window.Cloud.state === 'on' ? ' op alle iPads' : '';
  if (!confirm(`Dit vervangt alle huidige voortgang${everywhere} door de back-up van ${when}. Doorgaan?`)) return;

  imported = migrateState(imported);
  // The backup replaces the children everywhere, also on an iPad that is signed out right now
  // (mergeProfile lets the latest restore win).
  const restoredAt = Date.now();
  Object.values(imported.profiles).forEach((profile) => { profile.restoredAt = restoredAt; });
  saveState(imported, { overwrite: true });
  if (window.Cloud) window.Cloud.removeMissing(imported);
  renderParentView();
  showBackupMessage('Back-up teruggezet.');
}

// This iPad's own data from before its first sync, kept aside when the family data was merged.
function renderPreCloudBackup() {
  let contents = null;
  try { contents = localStorage.getItem(PRE_CLOUD_BACKUP_KEY); } catch (e) { contents = null; }
  document.getElementById('precloud').classList.toggle('hidden', !contents);
  document.getElementById('precloud-button').onclick = () => downloadFile(new File([contents], 'reken-app-backup-voor-synchroniseren.json', { type: 'application/json' }));
}

// Cloud sync (js/cloud.js): changes from other iPads show up here as they come in.
function startCloudSync() {
  if (!window.Cloud) return;
  window.Cloud.start({
    getState: loadState,
    replaceState: (state) => { saveState(state); renderParentView(); renderPreCloudBackup(); },
    remoteChanges: (changes) => {
      const state = loadState();
      if (changes.map((c) => applyRemoteChange(state, c)).some(Boolean)) {
        saveState(state);
        renderParentView();
      }
    },
    statusChanged: () => {}
  });
}

window.addEventListener('DOMContentLoaded', () => {
  if (typeof pageIsStale === 'function' && pageIsStale()) return; // old page copy: a fresh one is on its way
  document.getElementById('backup-button').addEventListener('click', makeBackup);
  document.getElementById('restore-input').addEventListener('change', restoreBackup);
  document.getElementById('child-select').addEventListener('change', renderParentView);
  document.getElementById('copy-backup-button').addEventListener('click', copyBackup);
  document.getElementById('paste-restore-button').addEventListener('click', restoreFromPaste);
  document.getElementById('selftest-button').addEventListener('click', () => {
    // js/selftest.js: every kind of sum, on this device, in this browser.
    const box = document.getElementById('selftest-result');
    box.textContent = 'Bezig met controleren…';
    box.className = '';
    // A moment later, so "Bezig" is on screen first: on an older iPad the check takes a few seconds.
    setTimeout(() => {
      let result;
      try {
        result = runSelfTest();
      } catch (e) {
        box.textContent = `✗ De controle zelf liep vast: ${e.message}. Maak een foto en stuur hem door.`;
        box.className = 'error';
        return;
      }
      box.textContent = selfTestSummary(result).join('\n');
      box.className = result.problems.length ? 'error' : '';
    }, 50);
  });
  document.getElementById('app-version').textContent = `versie ${APP_VERSION}`;
  renderParentView();
  renderPreCloudBackup();
  startCloudSync();
});
