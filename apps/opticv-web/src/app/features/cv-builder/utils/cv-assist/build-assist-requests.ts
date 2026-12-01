import {
  CV_ASSIST_LIMITS,
  type AssistBulletRequest,
  type AssistSkillsRequest,
  type AssistSummaryRequest,
  type CvExperienceItem,
  type CvStructuredData,
} from '@opticv/datatypes';

function clip(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function clipOrNull(value: string | null, max: number): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed.slice(0, max) : null;
}

function nonEmpty(values: (string | null | undefined)[]): string[] {
  return values
    .map((value) => value?.trim() ?? '')
    .filter((value) => value.length > 0);
}

export function buildBulletRequest(
  item: CvExperienceItem,
  bulletIndex: number,
): AssistBulletRequest {
  const bullets = item.bullets ?? [];
  return {
    bullet: clip(bullets[bulletIndex] ?? '', CV_ASSIST_LIMITS.bulletMaxChars),
    roleTitle: clipOrNull(item.title, CV_ASSIST_LIMITS.roleFieldMaxChars),
    company: clipOrNull(item.company, CV_ASSIST_LIMITS.roleFieldMaxChars),
    siblingBullets: nonEmpty(bullets.filter((_, i) => i !== bulletIndex))
      .slice(0, CV_ASSIST_LIMITS.siblingBulletsMax)
      .map((bullet) => clip(bullet, CV_ASSIST_LIMITS.bulletMaxChars)),
  };
}

export function buildSummaryRequest(
  cv: CvStructuredData,
): AssistSummaryRequest {
  return {
    currentSummary: clipOrNull(cv.summary, CV_ASSIST_LIMITS.summaryMaxChars),
    experience: cv.experience
      .slice(0, CV_ASSIST_LIMITS.summaryRolesMax)
      .map((item) => ({
        title: clipOrNull(item.title, CV_ASSIST_LIMITS.roleFieldMaxChars),
        company: clipOrNull(item.company, CV_ASSIST_LIMITS.roleFieldMaxChars),
        startDate: clipOrNull(
          item.startDate,
          CV_ASSIST_LIMITS.roleFieldMaxChars,
        ),
        endDate: clipOrNull(item.endDate, CV_ASSIST_LIMITS.roleFieldMaxChars),
        current: item.current,
        bullets: nonEmpty(item.bullets ?? [])
          .slice(0, CV_ASSIST_LIMITS.summaryBulletsPerRoleMax)
          .map((bullet) => clip(bullet, CV_ASSIST_LIMITS.bulletMaxChars)),
      })),
    skills: nonEmpty(cv.skills)
      .slice(0, CV_ASSIST_LIMITS.summarySkillsMax)
      .map((skill) => clip(skill, CV_ASSIST_LIMITS.skillMaxChars)),
  };
}

export function buildSkillsRequest(cv: CvStructuredData): AssistSkillsRequest {
  return {
    currentSkills: nonEmpty(cv.skills)
      .slice(0, CV_ASSIST_LIMITS.skillsCurrentMax)
      .map((skill) => clip(skill, CV_ASSIST_LIMITS.skillMaxChars)),
    roleTitles: nonEmpty(cv.experience.map((item) => item.title))
      .slice(0, CV_ASSIST_LIMITS.skillsRoleTitlesMax)
      .map((title) => clip(title, CV_ASSIST_LIMITS.roleFieldMaxChars)),
    bullets: nonEmpty(cv.experience.flatMap((item) => item.bullets ?? []))
      .slice(0, CV_ASSIST_LIMITS.skillsBulletsMax)
      .map((bullet) => clip(bullet, CV_ASSIST_LIMITS.bulletMaxChars)),
  };
}
