import {
  AssistOutputError,
  parseBulletOutput,
  parseSkillsOutput,
  parseSummaryOutput,
} from './cv-assist-output.js';

const json = (value: unknown): string => JSON.stringify(value);

describe('cv-assist output parsing', () => {
  describe('parseBulletOutput', () => {
    it('returns valid variants', () => {
      const result = parseBulletOutput(
        json({
          variants: [
            { text: 'Cut load time by [X%]', hasPlaceholder: true },
            { text: 'Rebuilt the checkout flow', hasPlaceholder: false },
          ],
        }),
        'worked on checkout',
      );

      expect(result.variants).toEqual([
        { text: 'Cut load time by [X%]', hasPlaceholder: true },
        { text: 'Rebuilt the checkout flow', hasPlaceholder: false },
      ]);
    });

    it('trims, drops empty, duplicate and input-identical variants, and caps at 3', () => {
      const result = parseBulletOutput(
        json({
          variants: [
            { text: '  Worked on checkout ', hasPlaceholder: false },
            { text: '   ', hasPlaceholder: false },
            { text: ' Led A ', hasPlaceholder: false },
            { text: 'led a', hasPlaceholder: false },
            { text: 'Led B', hasPlaceholder: false },
            { text: 'Led C', hasPlaceholder: false },
            { text: 'Led D', hasPlaceholder: false },
          ],
        }),
        'worked on checkout',
      );

      expect(result.variants.map((v) => v.text)).toEqual([
        'Led A',
        'Led B',
        'Led C',
      ]);
    });

    it('drops variants longer than the bullet limit', () => {
      const result = parseBulletOutput(
        json({
          variants: [
            { text: 'x'.repeat(501), hasPlaceholder: false },
            { text: 'Short one', hasPlaceholder: false },
          ],
        }),
        'input',
      );

      expect(result.variants).toHaveLength(1);
    });

    it.each([
      ['invalid JSON', 'not json'],
      ['a non-object', json(['a'])],
      ['missing variants array', json({ variants: 'x' })],
      [
        'a non-string text',
        json({ variants: [{ text: 1, hasPlaceholder: false }] }),
      ],
      [
        'a non-boolean flag',
        json({ variants: [{ text: 'a', hasPlaceholder: 'no' }] }),
      ],
      [
        'no usable variants',
        json({ variants: [{ text: 'input', hasPlaceholder: false }] }),
      ],
    ])('throws on %s', (_label, content) => {
      expect(() => parseBulletOutput(content, 'input')).toThrow(
        AssistOutputError,
      );
    });
  });

  describe('parseSummaryOutput', () => {
    it('returns variants with angles and drops the current summary', () => {
      const result = parseSummaryOutput(
        json({
          variants: [
            { angle: 'Achievement-led', text: 'Delivered X.' },
            { angle: 'Identity-led', text: 'Current summary' },
            { angle: '', text: 'No angle' },
            { angle: 'a'.repeat(61), text: 'Too long angle' },
          ],
        }),
        'current summary',
      );

      expect(result.variants).toEqual([
        { angle: 'Achievement-led', text: 'Delivered X.' },
      ]);
    });

    it('accepts any variant when the current summary is null', () => {
      const result = parseSummaryOutput(
        json({ variants: [{ angle: 'Skills-led', text: 'Expert in Y.' }] }),
        null,
      );

      expect(result.variants).toHaveLength(1);
    });

    it('throws when no usable variants remain', () => {
      expect(() => parseSummaryOutput(json({ variants: [] }), null)).toThrow(
        AssistOutputError,
      );
    });
  });

  describe('parseSkillsOutput', () => {
    it('filters out existing skills case-insensitively and deduplicates', () => {
      const result = parseSkillsOutput(
        json({ skills: [' TypeScript ', 'angular', 'Docker', 'docker', ''] }),
        ['Angular'],
      );

      expect(result.skills).toEqual(['TypeScript', 'Docker']);
    });

    it('caps the result at 12 skills', () => {
      const skills = Array.from({ length: 20 }, (_, i) => `Skill ${i}`);

      const result = parseSkillsOutput(json({ skills }), []);

      expect(result.skills).toHaveLength(12);
    });

    it('allows an empty result', () => {
      expect(parseSkillsOutput(json({ skills: ['Go'] }), ['go'])).toEqual({
        skills: [],
      });
    });

    it('throws when a skill is not a string', () => {
      expect(() => parseSkillsOutput(json({ skills: [1] }), [])).toThrow(
        AssistOutputError,
      );
    });
  });
});
