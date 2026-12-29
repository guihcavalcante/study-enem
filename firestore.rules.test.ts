import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesContent = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

test('firestore.rules enforces default-deny catch-all and rules_version 2', () => {
  assert.ok(rulesContent.includes("rules_version = '2';"));
  assert.ok(rulesContent.includes('match /{document=**}'));
  assert.ok(rulesContent.includes('allow read, write: if false;'));
});

test('firestore.rules enforces verified user ownership, Master Gate, and strict list guards', () => {
  assert.ok(rulesContent.includes('request.auth.token.email_verified == true'));
  assert.ok(rulesContent.includes('request.auth.uid == userId'));
  assert.ok(rulesContent.includes('parentUserExists(userId)'));
  assert.ok(rulesContent.includes('allow list: if false;'));
  assert.ok(rulesContent.includes('allow list: if isOwner(userId) && resource.data.uid == request.auth.uid;'));
});

test('firestore.rules enforces Anti-Update-Gap blueprints, strict timestamps, and affectedKeys allowlists', () => {
  assert.ok(rulesContent.includes('isValidUserProfile(incoming(), userId)'));
  assert.ok(rulesContent.includes('isValidAttemptRecord(incoming(), userId)'));
  assert.ok(rulesContent.includes('isValidSavedError(incoming(), userId)'));
  assert.ok(rulesContent.includes('isValidMasteredTopic(incoming(), userId)'));
  assert.ok(rulesContent.includes('match /masteredTopics/{topicId}'));
  assert.ok(rulesContent.includes('incoming().createdAt == request.time'));
  assert.ok(rulesContent.includes('incoming().updatedAt == request.time'));
  assert.ok(rulesContent.includes('incoming().createdAt == existing().createdAt'));
  assert.ok(rulesContent.includes('affectedKeys().hasOnly'));
});

test('firestore.rules secures shared_lessons and shared_diagnoses with direct-get only, verified immutable creates, and strict schemas', () => {
  assert.ok(rulesContent.includes('match /shared_lessons/{topicKey}'));
  assert.ok(rulesContent.includes('match /shared_diagnoses/{diagKey}'));
  assert.ok(rulesContent.includes('isValidSharedTopicKey(topicKey)'));
  assert.ok(rulesContent.includes('isValidSharedDiagKey(diagKey)'));
  assert.ok(rulesContent.includes('isValidSharedLesson(incoming(), topicKey)'));
  assert.ok(rulesContent.includes('isValidSharedDiagnosis(incoming(), diagKey)'));
  assert.ok(rulesContent.includes('allow update: if false;'));
  assert.ok(rulesContent.includes('allow delete: if false;'));
});

test('firestore.rules secures weeklyFocus, reviewRadar, preferences, and essays with strict schema blueprints and owner-only guards', () => {
  assert.ok(rulesContent.includes('isValidWeeklyFocusItem(incoming(), userId)'));
  assert.ok(rulesContent.includes('isValidReviewRadarEntry(incoming(), userId)'));
  assert.ok(rulesContent.includes('isValidStudyPreference(incoming(), userId)'));
  assert.ok(rulesContent.includes('isValidGradedEssay(incoming(), userId)'));
  assert.ok(rulesContent.includes('isValidStudyNote(incoming(), userId)'));
  assert.ok(rulesContent.includes('match /weeklyFocus/{topicId}'));
  assert.ok(rulesContent.includes('match /reviewRadar/{topicId}'));
  assert.ok(rulesContent.includes('match /preferences/{prefId}'));
  assert.ok(rulesContent.includes('match /essays/{essayId}'));
  assert.ok(rulesContent.includes('match /studyNotes/{noteId}'));
  assert.ok(rulesContent.includes("prefId == 'study'"));
});

