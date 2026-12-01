import { CV_ASSIST_LIMITS } from '@opticv/datatypes';
import { emptyCv, experienceItem } from '../cv-health/cv-health.fixtures';
import {
  buildBulletRequest,
  buildSkillsRequest,
  buildSummaryRequest,
} from './build-assist-requests';

describe('buildBulletRequest', () => {
  it('sends the bullet, role fields and non-empty sibling bullets only', () => {
    const item = experienceItem({
      title: ' Frontend Developer ',
      company: '',
      bullets: ['First bullet', '  Target bullet  ', ' ', 'Third bullet'],
    });

    expect(buildBulletRequest(item, 1)).toEqual({
      bullet: 'Target bullet',
      roleTitle: 'Frontend Developer',
      company: null,
      siblingBullets: ['First bullet', 'Third bullet'],
    });
  });

  it('caps sibling bullets and bullet length', () => {
    const long = 'x'.repeat(CV_ASSIST_LIMITS.bulletMaxChars + 20);
    const item = experienceItem({
      bullets: [long, ...Array.from({ length: 15 }, (_, i) => `Bullet ${i}`)],
    });

    const request = buildBulletRequest(item, 0);

    expect(request.bullet).toHaveLength(CV_ASSIST_LIMITS.bulletMaxChars);
    expect(request.siblingBullets).toHaveLength(
      CV_ASSIST_LIMITS.siblingBulletsMax,
    );
  });
});

describe('buildSummaryRequest', () => {
  it('limits roles and bullets per role and keeps the current summary', () => {
    const cv = {
      ...emptyCv(),
      summary: '  My summary ',
      skills: ['Angular', ' ', 'NestJS'],
      experience: Array.from({ length: 7 }, (_, i) =>
        experienceItem({
          title: `Role ${i}`,
          bullets: ['a b c', '', 'd e f', 'g h i', 'j k l'],
        }),
      ),
    };

    const request = buildSummaryRequest(cv);

    expect(request.currentSummary).toBe('My summary');
    expect(request.experience).toHaveLength(CV_ASSIST_LIMITS.summaryRolesMax);
    expect(request.experience[0].bullets).toEqual(['a b c', 'd e f', 'g h i']);
    expect(request.skills).toEqual(['Angular', 'NestJS']);
  });

  it('sends null for an empty summary', () => {
    expect(
      buildSummaryRequest({ ...emptyCv(), summary: '  ' }).currentSummary,
    ).toBeNull();
  });
});

describe('buildSkillsRequest', () => {
  it('collects role titles, all non-empty bullets and current skills', () => {
    const cv = {
      ...emptyCv(),
      skills: ['Angular'],
      experience: [
        experienceItem({ title: 'Dev', bullets: ['Built X', ''] }),
        experienceItem({ title: null, bullets: ['Shipped Y'] }),
      ],
    };

    expect(buildSkillsRequest(cv)).toEqual({
      currentSkills: ['Angular'],
      roleTitles: ['Dev'],
      bullets: ['Built X', 'Shipped Y'],
    });
  });

  it('caps bullets', () => {
    const cv = {
      ...emptyCv(),
      experience: [
        experienceItem({
          bullets: Array.from({ length: 40 }, (_, i) => `Bullet ${i}`),
        }),
      ],
    };

    expect(buildSkillsRequest(cv).bullets).toHaveLength(
      CV_ASSIST_LIMITS.skillsBulletsMax,
    );
  });
});
