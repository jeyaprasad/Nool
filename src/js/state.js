// Nool — on-device progress state (level, streak, leaves, XP, lesson completion). No sign-in in v1.

const STORAGE_KEY = 'nool_state_v1';

const DEFAULT_STATE = {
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

function normalizeState(raw) {
  const merged = { ...DEFAULT_STATE, ...(raw && typeof raw === 'object' ? raw : {}) };
  if (!['ta', 'en'].includes(merged.lang)) merged.lang = 'ta';
  if (!['starter', 'reader', 'scholar'].includes(merged.level)) merged.level = 'starter';
  if (![5, 10, 15].includes(Number(merged.dailyGoal))) merged.dailyGoal = 10;
  if (!['medium', 'large'].includes(merged.textSize)) merged.textSize = 'medium';
  if (!['system', 'light', 'dark'].includes(merged.theme)) merged.theme = 'system';
  merged.sound = Boolean(merged.sound);
  merged.onboarded = Boolean(merged.onboarded);
  merged.streak = Math.max(0, Number(merged.streak) || 0);
  merged.leaves = Math.max(0, Number(merged.leaves) || 0);
  merged.xp = Math.max(0, Number(merged.xp) || 0);
  merged.completedLessons = Array.isArray(merged.completedLessons)
    ? [...new Set(merged.completedLessons.map(Number).filter(Number.isFinite))]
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
    merged.dailyMinutesToday = Math.max(0, Number(merged.dailyMinutesToday) || 0);
  }
  return merged;
}

let currentState = loadState();

export function loadState() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : null;
    const normalized = normalizeState(parsed);
    if (parsed && (parsed.dailyDate !== normalized.dailyDate || parsed.streak !== normalized.streak)) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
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
  } catch {
    // Ignore storage quota or private browsing errors
  }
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
  saveState();
  return { state: getState(), awardedXp, awardedLeaf };
}

export function getNextLessonId(lessons) {
  for (const lesson of lessons) {
    if (!currentState.completedLessons.includes(lesson.id)) {
      return lesson.id;
    }
  }
  return lessons[lessons.length - 1]?.id ?? 1;
}

export function resetProgress() {
  currentState = normalizeState(null);
  saveState();
  return getState();
}
