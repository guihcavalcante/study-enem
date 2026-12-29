import type {
  AttemptRecord,
  GradedEssayEntry,
  MasteredTopicEntry,
  PersistedEssayDraft,
  QuestionClassification,
  ReviewRadarEntry,
  SavedErrorEntry,
  StudyNoteEntry,
  TargetCourseConfig,
  WeeklyFocusItem,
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
const TARGET_COURSE_STORAGE_KEY = 'enem_master_ai_target_course_v1';
const WEEKLY_FOCUS_STORAGE_KEY = 'enem_master_ai_weekly_focus_v1';
const REVIEW_RADAR_STORAGE_KEY = 'enem_master_ai_review_radar_v1';
const ROUTINE_WEEK_INDEX_STORAGE_KEY = 'enem_master_ai_routine_week_v1';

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

export function loadTargetCourseConfig(fallback: TargetCourseConfig): TargetCourseConfig {
  try {
    const raw = window.localStorage.getItem(TARGET_COURSE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TargetCourseConfig>;
      if (parsed && typeof parsed === 'object') {
        const validManualArea =
          parsed.manualPriorityArea === 'matematica' ||
          parsed.manualPriorityArea === 'ciencias-natureza' ||
          parsed.manualPriorityArea === 'ciencias-humanas' ||
          parsed.manualPriorityArea === 'linguagens'
            ? parsed.manualPriorityArea
            : null;
        return {
          sisuProfile: parsed.sisuProfile ?? fallback.sisuProfile,
          manualPriorityArea: validManualArea,
          examDateIso:
            typeof parsed.examDateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.examDateIso)
              ? parsed.examDateIso
              : fallback.examDateIso,
          updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : fallback.updatedAt,
        };
      }
    }
    // Migração suave do curso alvo / data salvos anteriormente
    const legacyRaw = window.localStorage.getItem(SCHEDULE_CONFIG_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Partial<TargetCourseConfig>;
      if (legacy && typeof legacy === 'object') {
        return {
          sisuProfile: legacy.sisuProfile ?? fallback.sisuProfile,
          examDateIso:
            typeof legacy.examDateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(legacy.examDateIso)
              ? legacy.examDateIso
              : fallback.examDateIso,
          updatedAt: fallback.updatedAt,
        };
      }
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function saveTargetCourseConfig(config: TargetCourseConfig): void {
  try {
    window.localStorage.setItem(TARGET_COURSE_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignora quota exceeded
  }
}

export function loadWeeklyFocus(): WeeklyFocusItem[] {
  try {
    const raw = window.localStorage.getItem(WEEKLY_FOCUS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as WeeklyFocusItem[])
      .filter((item) => item && typeof item.topicId === 'string' && typeof item.title === 'string')
      .slice(0, 4);
  } catch {
    return [];
  }
}

export function saveWeeklyFocusToStorage(items: readonly WeeklyFocusItem[]): void {
  try {
    window.localStorage.setItem(WEEKLY_FOCUS_STORAGE_KEY, JSON.stringify(items.slice(0, 4)));
  } catch {
    // Ignora quota exceeded
  }
}

export function loadReviewRadar(): ReviewRadarEntry[] {
  try {
    const raw = window.localStorage.getItem(REVIEW_RADAR_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as ReviewRadarEntry[]).filter(
      (entry) =>
        entry &&
        typeof entry.topicId === 'string' &&
        typeof entry.title === 'string' &&
        typeof entry.nextReviewAt === 'number'
    );
  } catch {
    return [];
  }
}

export function saveReviewRadarToStorage(entries: readonly ReviewRadarEntry[]): void {
  try {
    window.localStorage.setItem(REVIEW_RADAR_STORAGE_KEY, JSON.stringify(entries.slice(0, 150)));
  } catch {
    // Ignora quota exceeded
  }
}

export function loadRoutineWeekIndex(): number {
  try {
    const raw = window.localStorage.getItem(ROUTINE_WEEK_INDEX_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveRoutineWeekIndex(weekIndex: number): void {
  try {
    const safe = Math.max(0, Math.floor(weekIndex));
    window.localStorage.setItem(ROUTINE_WEEK_INDEX_STORAGE_KEY, String(safe));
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

const GRADED_ESSAYS_STORAGE_KEY = 'enem_master_ai_graded_essays_v1';
const ESSAY_DRAFT_STORAGE_KEY = 'enem_master_ai_essay_draft_v1';

export function loadGradedEssays(): GradedEssayEntry[] {
  try {
    const raw = window.localStorage.getItem(GRADED_ESSAYS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as GradedEssayEntry[])
      .filter(
        (entry) =>
          entry &&
          typeof entry.id === 'string' &&
          typeof entry.theme === 'string' &&
          entry.correction &&
          typeof entry.correction.totalScore === 'number'
      )
      .sort((a, b) => b.gradedAt - a.gradedAt)
      .slice(0, 60);
  } catch {
    return [];
  }
}

export function saveGradedEssaysToStorage(entries: readonly GradedEssayEntry[]): void {
  try {
    const sorted = [...entries].sort((a, b) => b.gradedAt - a.gradedAt).slice(0, 60);
    window.localStorage.setItem(GRADED_ESSAYS_STORAGE_KEY, JSON.stringify(sorted));
  } catch {
    // Ignora quota exceeded
  }
}

export function loadEssayDraft(): PersistedEssayDraft | null {
  try {
    const raw = window.localStorage.getItem(ESSAY_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedEssayDraft>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.selectedProposalId !== 'string') {
      return null;
    }
    return {
      selectedProposalId: parsed.selectedProposalId,
      customTheme: typeof parsed.customTheme === 'string' ? parsed.customTheme : '',
      essayTitle: typeof parsed.essayTitle === 'string' ? parsed.essayTitle : '',
      mode: parsed.mode === 'free' ? 'free' : 'guided',
      guided: {
        intro: typeof parsed.guided?.intro === 'string' ? parsed.guided.intro : '',
        dev1: typeof parsed.guided?.dev1 === 'string' ? parsed.guided.dev1 : '',
        dev2: typeof parsed.guided?.dev2 === 'string' ? parsed.guided.dev2 : '',
        conclusion: typeof parsed.guided?.conclusion === 'string' ? parsed.guided.conclusion : '',
        c5Checklist: {
          agente: Boolean(parsed.guided?.c5Checklist?.agente),
          acao: Boolean(parsed.guided?.c5Checklist?.acao),
          meio: Boolean(parsed.guided?.c5Checklist?.meio),
          efeito: Boolean(parsed.guided?.c5Checklist?.efeito),
          detalhamento: Boolean(parsed.guided?.c5Checklist?.detalhamento),
        },
      },
      freeText: typeof parsed.freeText === 'string' ? parsed.freeText : '',
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveEssayDraftToStorage(draft: PersistedEssayDraft): void {
  try {
    window.localStorage.setItem(ESSAY_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignora quota exceeded
  }
}

const STUDY_NOTES_STORAGE_KEY = 'enem_master_ai_study_notes_v1';

export function loadStudyNotes(): StudyNoteEntry[] {
  try {
    const raw = window.localStorage.getItem(STUDY_NOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as StudyNoteEntry[])
      .filter(
        (entry) =>
          entry &&
          typeof entry.id === 'string' &&
          typeof entry.term === 'string' &&
          typeof entry.meaning === 'string'
      )
      .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
      .slice(0, 250);
  } catch {
    return [];
  }
}

export function saveStudyNotesToStorage(entries: readonly StudyNoteEntry[]): void {
  try {
    const sorted = [...entries]
      .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
      .slice(0, 250);
    window.localStorage.setItem(STUDY_NOTES_STORAGE_KEY, JSON.stringify(sorted));
  } catch {
    // Ignora quota exceeded
  }
}

