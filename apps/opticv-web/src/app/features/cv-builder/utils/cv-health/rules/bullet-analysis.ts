import { BULLET_MAX_WORDS, BULLET_MIN_WORDS } from '../cv-health.constants';
import { firstWord, hasDigit, wordCount } from '../text-utils';
import { ACTION_VERBS, WEAK_PHRASES } from '../word-lists';

export interface BulletAnalysis {
  wordCount: number;
  noMetric: boolean;
  tooShort: boolean;
  tooLong: boolean;
  weakPhrase: string | null;
  noActionVerb: boolean;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const WEAK_PHRASE_PATTERNS = WEAK_PHRASES.map((phrase) => ({
  phrase,
  pattern: new RegExp(
    `(^|[^\\p{L}])${escapeRegExp(phrase)}(?=$|[^\\p{L}])`,
    'iu',
  ),
}));

export function findWeakPhrase(text: string): string | null {
  return (
    WEAK_PHRASE_PATTERNS.find(({ pattern }) => pattern.test(text))?.phrase ??
    null
  );
}

export function isActionVerb(word: string): boolean {
  if (word.length === 0) return false;
  const base = word.endsWith('s') ? word.slice(0, -1) : word;
  const candidates = [
    word,
    base,
    `${base}d`,
    `${base}ed`,
    base.replace(/y$/, 'ied'),
  ];
  return candidates.some((candidate) => ACTION_VERBS.has(candidate));
}

export function analyzeBullet(text: string, english: boolean): BulletAnalysis {
  const count = wordCount(text);
  const weakPhrase = english ? findWeakPhrase(text) : null;
  return {
    wordCount: count,
    noMetric: !hasDigit(text),
    tooShort: count < BULLET_MIN_WORDS,
    tooLong: count > BULLET_MAX_WORDS,
    weakPhrase,
    noActionVerb:
      english && weakPhrase === null && !isActionVerb(firstWord(text)),
  };
}
