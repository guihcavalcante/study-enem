import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePracticeShortcut } from './keyboardShortcuts';

const baseCtx = {
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  targetTagName: 'BODY',
  targetIsContentEditable: false,
  isModalOpen: false,
  isPracticeView: true,
  isSubmitted: false,
  hasSelectedLetter: false,
  canGoPrev: true,
};

test('resolvePracticeShortcut maps A-E keys to alternatives before submission', () => {
  assert.deepEqual(resolvePracticeShortcut({ ...baseCtx, key: 'a' }), {
    type: 'select',
    letter: 'A',
  });
  assert.deepEqual(resolvePracticeShortcut({ ...baseCtx, key: 'E' }), {
    type: 'select',
    letter: 'E',
  });
  assert.equal(resolvePracticeShortcut({ ...baseCtx, key: 'b', isSubmitted: true }), null);
});

test('resolvePracticeShortcut maps Enter to submit only when an option is selected and not focused on button/input', () => {
  assert.deepEqual(
    resolvePracticeShortcut({ ...baseCtx, key: 'Enter', hasSelectedLetter: true }),
    { type: 'submit' }
  );
  assert.equal(
    resolvePracticeShortcut({ ...baseCtx, key: 'Enter', hasSelectedLetter: false }),
    null
  );
  assert.equal(
    resolvePracticeShortcut({
      ...baseCtx,
      key: 'Enter',
      hasSelectedLetter: true,
      targetTagName: 'BUTTON',
    }),
    null
  );
});

test('resolvePracticeShortcut handles arrow navigation and blocks shortcuts inside inputs or open modals', () => {
  assert.deepEqual(resolvePracticeShortcut({ ...baseCtx, key: 'ArrowRight' }), { type: 'next' });
  assert.deepEqual(resolvePracticeShortcut({ ...baseCtx, key: 'ArrowLeft', canGoPrev: true }), {
    type: 'prev',
  });
  assert.equal(resolvePracticeShortcut({ ...baseCtx, key: 'ArrowLeft', canGoPrev: false }), null);

  assert.equal(
    resolvePracticeShortcut({ ...baseCtx, key: 'a', targetTagName: 'INPUT' }),
    null
  );
  assert.equal(
    resolvePracticeShortcut({ ...baseCtx, key: 'ArrowRight', isModalOpen: true }),
    null
  );
  assert.equal(
    resolvePracticeShortcut({ ...baseCtx, key: 'c', ctrlKey: true }),
    null
  );
  assert.deepEqual(resolvePracticeShortcut({ ...baseCtx, key: 'n' }), { type: 'note' });
  assert.equal(
    resolvePracticeShortcut({ ...baseCtx, key: 'n', targetTagName: 'TEXTAREA' }),
    null
  );
  assert.equal(
    resolvePracticeShortcut({ ...baseCtx, key: 'n', isModalOpen: true }),
    null
  );
});

