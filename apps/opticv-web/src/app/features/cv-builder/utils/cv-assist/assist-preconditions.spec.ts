import { emptyCv, experienceItem } from '../cv-health/cv-health.fixtures';
import {
  canImproveBullet,
  canSuggestSkills,
  canWriteSummary,
} from './assist-preconditions';

describe('canImproveBullet', () => {
  it('requires at least three words', () => {
    expect(canImproveBullet(null)).toBe(false);
    expect(canImproveBullet('  two words ')).toBe(false);
    expect(canImproveBullet('now three words')).toBe(true);
  });
});

describe('canWriteSummary', () => {
  it('is false for an empty CV', () => {
    expect(canWriteSummary(emptyCv())).toBe(false);
  });

  it('is true with an experience title', () => {
    expect(
      canWriteSummary({
        ...emptyCv(),
        experience: [experienceItem({ title: 'Dev' })],
      }),
    ).toBe(true);
  });

  it('is true with skills only', () => {
    expect(canWriteSummary({ ...emptyCv(), skills: ['Angular'] })).toBe(true);
  });

  it('is false when the only experience has no title', () => {
    expect(
      canWriteSummary({
        ...emptyCv(),
        experience: [experienceItem({ title: ' ' })],
      }),
    ).toBe(false);
  });
});

describe('canSuggestSkills', () => {
  it('requires at least one non-empty bullet', () => {
    expect(
      canSuggestSkills({
        ...emptyCv(),
        experience: [experienceItem({ bullets: [' '] })],
      }),
    ).toBe(false);
    expect(
      canSuggestSkills({
        ...emptyCv(),
        experience: [experienceItem({ bullets: ['Built X'] })],
      }),
    ).toBe(true);
  });
});
