import type {
  AttemptRecord,
  MasteredTopicEntry,
  QuestionClassification,
  SavedErrorEntry,
} from '../types/enem';

const ERRORS_STORAGE_KEY = 'enem_master_ai_caderno_erros_v1';
const ATTEMPTS_STORAGE_KEY = 'enem_master_ai_attempts_v1';
const CLASSIFICATIONS_STORAGE_KEY = 'enem_master_ai_classifications_v1';
const MASTERED_TOPICS_STORAGE_KEY = 'enem_master_ai_mastered_topics_v1';

export function loadMasteredTopics(): MasteredTopicEntry[] {
  try {
    const raw = window.localStorage.getItem(MASTERED_TOPICS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MasteredTopicEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveMasteredTopicsToStorage(entries: MasteredTopicEntry[]): void {
  try {
    window.localStorage.setItem(MASTERED_TOPICS_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignora quota exceeded silenciosamente
  }
}

export function loadSavedErrors(): SavedErrorEntry[] {
  try {
    const raw = window.localStorage.getItem(ERRORS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedErrorEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveErrorsToStorage(entries: SavedErrorEntry[]): void {
  try {
    window.localStorage.setItem(ERRORS_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignora quota exceeded silenciosamente
  }
}

export function loadAttempts(): AttemptRecord[] {
  try {
    const raw = window.localStorage.getItem(ATTEMPTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AttemptRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveAttemptsToStorage(attempts: AttemptRecord[]): void {
  try {
    window.localStorage.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify(attempts.slice(-200)));
  } catch {
    // Ignora quota exceeded
  }
}

export function loadCachedClassifications(): Record<string, QuestionClassification> {
  try {
    const raw = window.localStorage.getItem(CLASSIFICATIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, QuestionClassification>)
      : {};
  } catch {
    return {};
  }
}

export function saveCachedClassifications(map: Record<string, QuestionClassification>): void {
  try {
    window.localStorage.setItem(CLASSIFICATIONS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignora quota exceeded
  }
}

const ACCESS_MODE_SESSION_KEY = 'enem_master_ai_access_mode_v1';

export type AccessMode = 'guest' | 'account' | null;

export function loadSessionAccessMode(): AccessMode {
  try {
    const raw = window.sessionStorage.getItem(ACCESS_MODE_SESSION_KEY);
    if (raw === 'guest' || raw === 'account') {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSessionAccessMode(mode: Exclude<AccessMode, null>): void {
  try {
    window.sessionStorage.setItem(ACCESS_MODE_SESSION_KEY, mode);
  } catch {
    // Ignora erros de storage em modo privado restrito
  }
}

export function clearSessionAccessMode(): void {
  try {
    window.sessionStorage.removeItem(ACCESS_MODE_SESSION_KEY);
  } catch {
    // Ignora
  }
}

const SYLLABUS_CHECKED_STORAGE_KEY = 'enem_master_ai_syllabus_checked_v1';
const SYLLABUS_DISMISSED_STORAGE_KEY = 'enem_master_ai_syllabus_dismissed_v1';
const SCHEDULE_CONFIG_STORAGE_KEY = 'enem_master_ai_schedule_config_v1';

export function loadSyllabusCheckedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(SYLLABUS_CHECKED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

export function saveSyllabusCheckedIds(ids: readonly string[]): void {
  try {
    window.localStorage.setItem(SYLLABUS_CHECKED_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignora quota exceeded
  }
}

export function loadSyllabusDismissedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(SYLLABUS_DISMISSED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

export function saveSyllabusDismissedIds(ids: readonly string[]): void {
  try {
    window.localStorage.setItem(SYLLABUS_DISMISSED_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignora quota exceeded
  }
}

export function loadScheduleConfig<T>(fallback: T): T {
  try {
    const raw = window.localStorage.getItem(SCHEDULE_CONFIG_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return { ...fallback, ...(parsed as Partial<T>) };
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function saveScheduleConfig<T>(config: T): void {
  try {
    window.localStorage.setItem(SCHEDULE_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignora quota exceeded
  }
}
