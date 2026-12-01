import { appendSkills } from './append-skills';

describe('appendSkills', () => {
  it('appends new skills with comma formatting', () => {
    expect(appendSkills('Angular, NestJS', ['Docker'])).toBe(
      'Angular, NestJS, Docker',
    );
  });

  it('works on an empty field', () => {
    expect(appendSkills('', ['Docker', 'Go'])).toBe('Docker, Go');
  });

  it('skips duplicates case-insensitively, including within the added list', () => {
    expect(appendSkills('Angular', ['angular', 'Go', 'GO', ' '])).toBe(
      'Angular, Go',
    );
  });

  it('normalizes stray commas and whitespace in the existing text', () => {
    expect(appendSkills(' Angular ,, NestJS ,', ['Docker'])).toBe(
      'Angular, NestJS, Docker',
    );
  });
});
