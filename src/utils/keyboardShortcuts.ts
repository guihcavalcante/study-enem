import type { AlternativeLetter } from '../types/enem';

export type PracticeShortcutAction =
  | { type: 'select'; letter: AlternativeLetter }
  | { type: 'submit' }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'note' }
  | null;

export interface ShortcutContext {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  targetTagName?: string | null;
  targetIsContentEditable?: boolean;
  isModalOpen: boolean;
  isPracticeView: boolean;
  isSubmitted: boolean;
  hasSelectedLetter: boolean;
  canGoPrev: boolean;
}

const VALID_LETTERS: ReadonlySet<string> = new Set(['A', 'B', 'C', 'D', 'E']);
const EDITABLE_TAGS: ReadonlySet<string> = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/**
 * Resolve atalhos de teclado na tela de resolução sem interferir em campos de formulário,
 * modais abertos ou atalhos nativos do navegador (Ctrl/Cmd/Alt).
 */
export function resolvePracticeShortcut(ctx: ShortcutContext): PracticeShortcutAction {
  if (ctx.ctrlKey || ctx.metaKey || ctx.altKey) return null;
  if (ctx.isModalOpen || !ctx.isPracticeView) return null;
  if (ctx.targetIsContentEditable) return null;

  const tag = (ctx.targetTagName ?? '').toUpperCase();
  if (EDITABLE_TAGS.has(tag)) return null;

  const upperKey = ctx.key.toUpperCase();
  if (VALID_LETTERS.has(upperKey) && !ctx.isSubmitted) {
    return { type: 'select', letter: upperKey as AlternativeLetter };
  }

  if (ctx.key === 'Enter') {
    if (!ctx.isSubmitted && ctx.hasSelectedLetter && tag !== 'BUTTON' && tag !== 'A') {
      return { type: 'submit' };
    }
    return null;
  }

  if (ctx.key === 'ArrowRight') {
    return { type: 'next' };
  }

  if (ctx.key === 'ArrowLeft' && ctx.canGoPrev) {
    return { type: 'prev' };
  }

  if (upperKey === 'N' && tag !== 'BUTTON' && tag !== 'A') {
    return { type: 'note' };
  }

  return null;
}
