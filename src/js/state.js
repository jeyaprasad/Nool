// Nool — on-device progress state (level, streak, leaves, XP, lesson completion). No sign-in in v1.

const STORAGE_KEY = 'nool_state_v1';
export const CURRENT_SCHEMA_VERSION = 2;
export const MAX_IMPORT_BYTES = 1024 * 1024;
export const STORAGE_SAVE_WARNING =
  'Progress could not be saved on this device. Use Export progress to keep a copy.';

const NUMERIC_CAPS = {
  streak: 36500,
  leaves: 10000,
  xp: 1000000,
  dailyMinutesToday: 1440,
};

const DEFAULT_STATE = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  lang: 'ta',
  level: 'starter',
  dailyGoal: 10,
  textSize: 'medium',
  sound: true,
  theme: 'system',
  onboarded: false,
  streak: 0,
  lastLessonDate: null,
  leaves: 0,
  xp: 0,
  dailyMinutesToday: 0,
  dailyDate: null,
  completedLessons: [],
};

function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isValidDateKey(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function migrateState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const version = Number.isInteger(raw.schemaVersion) ? raw.schemaVersion : 1;
  const migrated = { ...raw };

  if (version < 2) {
    if (migrated.dailyGoal === undefined && migrated.dailyGoalMinutes !== undefined) {
      migrated.dailyGoal = migrated.dailyGoalMinutes;
    }
    migrated.schemaVersion = CURRENT_SCHEMA_VERSION;
  }

  return migrated;
}

function normalizeState(raw) {
  const migrated = migrateState(raw);
  const merged = { ...DEFAULT_STATE };
  if (migrated) {
    for (const key of Object.keys(DEFAULT_STATE)) {
      if (migrated[key] !== undefined) {
        merged[key] = migrated[key];
      }
    }
  }
  merged.schemaVersion = CURRENT_SCHEMA_VERSION;
  if (!['ta', 'en'].includes(merged.lang)) merged.lang = 'ta';
  if (!['starter', 'reader', 'scholar'].includes(merged.level)) merged.level = 'starter';
  if (typeof merged.dailyGoal !== 'number' || ![5, 10, 15].includes(merged.dailyGoal)) {
    const asNum = Number(merged.dailyGoal);
    merged.dailyGoal = [5, 10, 15].includes(asNum) ? asNum : 10;
  }
  if (!['medium', 'large'].includes(merged.textSize)) merged.textSize = 'medium';
  if (!['system', 'light', 'dark'].includes(merged.theme)) merged.theme = 'system';
  merged.sound = Boolean(merged.sound);
  merged.onboarded = Boolean(merged.onboarded);
  merged.streak = Math.min(NUMERIC_CAPS.streak, Math.max(0, Math.floor(Number(merged.streak) || 0)));
  merged.leaves = Math.min(NUMERIC_CAPS.leaves, Math.max(0, Math.floor(Number(merged.leaves) || 0)));
  merged.xp = Math.min(NUMERIC_CAPS.xp, Math.max(0, Math.floor(Number(merged.xp) || 0)));
  merged.lastLessonDate = isValidDateKey(merged.lastLessonDate) ? merged.lastLessonDate : null;
  merged.dailyDate = isValidDateKey(merged.dailyDate) ? merged.dailyDate : null;
  merged.completedLessons = Array.isArray(merged.completedLessons)
    ? [...new Set(merged.completedLessons.filter((n) => typeof n === 'number' && Number.isInteger(n) && n >= 1))].sort((a, b) => a - b)
    : [];

  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  if (merged.lastLessonDate && merged.lastLessonDate !== today && merged.lastLessonDate !== yesterday) {
    merged.streak = 0;
  }

  if (merged.dailyDate !== today) {
    merged.dailyDate = today;
    merged.dailyMinutesToday = 0;
  } else {
    merged.dailyMinutesToday = Math.min(
      NUMERIC_CAPS.dailyMinutesToday,
      Math.max(0, Math.floor(Number(merged.dailyMinutesToday) || 0))
    );
  }
  return merged;
}

let lastSaveFailed = false;
let currentState = loadState();

export function loadState() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : null;
    const normalized = normalizeState(parsed);
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      (parsed.schemaVersion !== normalized.schemaVersion ||
        parsed.dailyDate !== normalized.dailyDate ||
        parsed.streak !== normalized.streak)
    ) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
        lastSaveFailed = false;
      } catch {
        lastSaveFailed = true;
      }
    }
    return normalized;
  } catch {
    return normalizeState(null);
  }
}

export function getState() {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  const missedStreak =
    currentState.streak > 0 &&
    Boolean(currentState.lastLessonDate) &&
    currentState.lastLessonDate !== today &&
    currentState.lastLessonDate !== yesterday;
  if (currentState.dailyDate !== today || missedStreak) {
    currentState = normalizeState(currentState);
    saveState();
  }
  return { ...currentState, completedLessons: [...currentState.completedLessons] };
}

function saveState() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(currentState));
    lastSaveFailed = false;
    return true;
  } catch {
    // Ignore storage quota or private browsing errors
    lastSaveFailed = true;
    return false;
  }
}

export function didLastSaveFail() {
  return lastSaveFailed;
}

export function updateState(patch) {
  currentState = normalizeState({ ...currentState, ...patch });
  saveState();
  return getState();
}

export function recordLessonCompletion({ lessonId, earnedXp }) {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();

  let nextStreak = currentState.streak;
  if (currentState.lastLessonDate !== today) {
    nextStreak = currentState.lastLessonDate === yesterday ? currentState.streak + 1 : 1;
  }

  const completed = new Set(currentState.completedLessons);
  const hasLessonId = Number.isFinite(lessonId);
  const isFirstCompletion = hasLessonId && !completed.has(lessonId);
  if (hasLessonId) {
    completed.add(lessonId);
  }

  const rawXp = Math.max(0, Number(earnedXp) || 0);
  const awardedLeaf = isFirstCompletion ? 1 : 0;
  const awardedXp = isFirstCompletion ? rawXp : Math.floor(rawXp / 2);

  const prevDaily = currentState.dailyDate === today ? currentState.dailyMinutesToday : 0;

  currentState = normalizeState({
    ...currentState,
    streak: nextStreak,
    lastLessonDate: today,
    leaves: currentState.leaves + awardedLeaf,
    xp: currentState.xp + awardedXp,
    dailyDate: today,
    dailyMinutesToday: prevDaily + 2,
    completedLessons: [...completed].sort((a, b) => a - b),
  });
  const saved = saveState();
  return { state: getState(), awardedXp, awardedLeaf, saved };
}

export function getNextLessonId(lessons, completedLessons = currentState.completedLessons) {
  const doneSet = new Set(completedLessons);
  for (const lesson of lessons) {
    if (!doneSet.has(lesson.id)) {
      return lesson.id;
    }
  }
  return lessons[lessons.length - 1]?.id ?? 1;
}

export function exportProgressPayload() {
  return {
    app: 'nool',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    state: getState(),
  };
}

export function validateImportedProgress(rawText) {
  if (typeof rawText !== 'string') {
    return { ok: false, error: 'Could not read backup text.' };
  }
  const byteLength = new TextEncoder().encode(rawText).length;
  if (byteLength > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'Backup file is larger than 1 MB.' };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Invalid JSON file.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Progress file must be a JSON object.' };
  }

  if (parsed.app !== undefined && parsed.app !== 'nool') {
    return { ok: false, error: 'This file is not a Nool progress backup.' };
  }

  const candidate =
    parsed.state && typeof parsed.state === 'object' && !Array.isArray(parsed.state)
      ? parsed.state
      : parsed;

  for (const versionVal of [parsed.schemaVersion, candidate.schemaVersion]) {
    if (
      versionVal !== undefined &&
      (typeof versionVal !== 'number' || !Number.isInteger(versionVal) || versionVal < 1 || versionVal > CURRENT_SCHEMA_VERSION)
    ) {
      return { ok: false, error: 'Unsupported backup schema version.' };
    }
  }

  const knownKeys = [
    'lang', 'level', 'dailyGoal', 'textSize', 'sound', 'theme',
    'onboarded', 'streak', 'leaves', 'xp', 'completedLessons', 'schemaVersion',
  ];
  const matchedKeys = knownKeys.filter((k) => k in candidate);
  if (matchedKeys.length < 2 && parsed.app !== 'nool') {
    return { ok: false, error: 'Missing expected Nool progress fields.' };
  }

  if (candidate.lang !== undefined && !['ta', 'en'].includes(candidate.lang)) {
    return { ok: false, error: 'Invalid language value in backup.' };
  }
  if (candidate.level !== undefined && !['starter', 'reader', 'scholar'].includes(candidate.level)) {
    return { ok: false, error: 'Invalid level value in backup.' };
  }
  if (
    candidate.dailyGoal !== undefined &&
    (typeof candidate.dailyGoal !== 'number' || ![5, 10, 15].includes(candidate.dailyGoal))
  ) {
    return { ok: false, error: 'Invalid daily goal value in backup.' };
  }
  if (candidate.textSize !== undefined && !['medium', 'large'].includes(candidate.textSize)) {
    return { ok: false, error: 'Invalid text size value in backup.' };
  }
  if (candidate.theme !== undefined && !['system', 'light', 'dark'].includes(candidate.theme)) {
    return { ok: false, error: 'Invalid theme value in backup.' };
  }
  if (candidate.sound !== undefined && typeof candidate.sound !== 'boolean') {
    return { ok: false, error: 'Invalid sound setting in backup.' };
  }
  if (candidate.onboarded !== undefined && typeof candidate.onboarded !== 'boolean') {
    return { ok: false, error: 'Invalid onboarded flag in backup.' };
  }

  for (const numField of ['streak', 'leaves', 'xp', 'dailyMinutesToday']) {
    if (candidate[numField] !== undefined) {
      const val = candidate[numField];
      if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
        return { ok: false, error: `Invalid ${numField} value in backup.` };
      }
      if (val > NUMERIC_CAPS[numField]) {
        return { ok: false, error: `${numField} value in backup is too large.` };
      }
    }
  }

  if (candidate.completedLessons !== undefined) {
    if (
      !Array.isArray(candidate.completedLessons) ||
      candidate.completedLessons.some((id) => typeof id !== 'number' || !Number.isInteger(id) || id < 1 || id > 1000)
    ) {
      return { ok: false, error: 'Invalid completed lessons list in backup.' };
    }
  }

  const normalized = normalizeState(candidate);
  return {
    ok: true,
    state: normalized,
    summary: {
      xp: normalized.xp,
      leaves: normalized.leaves,
      streak: normalized.streak,
      completedCount: normalized.completedLessons.length,
    },
  };
}

export function importProgressState(validatedState) {
  currentState = normalizeState(validatedState);
  const saved = saveState();
  return { ok: saved, state: getState() };
}

export function resetProgress() {
  currentState = normalizeState({
    ...currentState,
    xp: 0,
    leaves: 0,
    streak: 0,
    completedLessons: [],
    dailyMinutesToday: 0,
    dailyDate: null,
    lastLessonDate: null,
  });
  const saved = saveState();
  return { ok: saved, state: getState() };
}
