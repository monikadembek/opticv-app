import {
  CV_ASSIST_LIMITS,
  type AssistBulletResponse,
  type AssistBulletVariant,
  type AssistSkillsResponse,
  type AssistSummaryResponse,
  type AssistSummaryVariant,
} from '@opticv/datatypes';

export class AssistOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AssistOutputError';
  }
}

type JsonObject = Record<string, unknown>;

const normalizeKey = (value: string): string => value.trim().toLowerCase();

function parseObject(content: string): JsonObject {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new AssistOutputError('Output is not valid JSON');
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new AssistOutputError('Output is not a JSON object');
  }
  return parsed as JsonObject;
}

function readArray(obj: JsonObject, key: string): unknown[] {
  const value = obj[key];
  if (!Array.isArray(value)) {
    throw new AssistOutputError(`"${key}" must be an array`);
  }
  return value;
}

function readEntryObject(entry: unknown): JsonObject {
  if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
    throw new AssistOutputError('Array entry must be an object');
  }
  return entry as JsonObject;
}

function readString(obj: JsonObject, key: string): string {
  const value = obj[key];
  if (typeof value !== 'string') {
    throw new AssistOutputError(`"${key}" must be a string`);
  }
  return value.trim();
}

/**
 * Drops empty, over-long, duplicate (case-insensitive) and excluded entries,
 * then caps the list.
 */
function normalizeList<T>(
  items: T[],
  textOf: (item: T) => string,
  maxChars: number,
  excluded: string[],
  max: number,
): T[] {
  const seen = new Set(excluded.map(normalizeKey));
  const result: T[] = [];
  for (const item of items) {
    const text = textOf(item);
    const key = normalizeKey(text);
    if (text.length === 0 || text.length > maxChars || seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(item);
    if (result.length === max) break;
  }
  return result;
}

export function parseBulletOutput(
  content: string,
  input: string,
): AssistBulletResponse {
  const raw = readArray(parseObject(content), 'variants').map(
    (entry): AssistBulletVariant => {
      const obj = readEntryObject(entry);
      const hasPlaceholder = obj['hasPlaceholder'];
      if (typeof hasPlaceholder !== 'boolean') {
        throw new AssistOutputError('"hasPlaceholder" must be a boolean');
      }
      return { text: readString(obj, 'text'), hasPlaceholder };
    },
  );
  const variants = normalizeList(
    raw,
    (variant) => variant.text,
    CV_ASSIST_LIMITS.bulletMaxChars,
    [input],
    CV_ASSIST_LIMITS.variantsMax,
  );
  if (variants.length === 0) {
    throw new AssistOutputError('No usable bullet variants');
  }
  return { variants };
}

export function parseSummaryOutput(
  content: string,
  currentSummary: string | null,
): AssistSummaryResponse {
  const raw = readArray(parseObject(content), 'variants').map(
    (entry): AssistSummaryVariant => {
      const obj = readEntryObject(entry);
      return { angle: readString(obj, 'angle'), text: readString(obj, 'text') };
    },
  );
  const withValidAngle = raw.filter(
    (variant) =>
      variant.angle.length > 0 &&
      variant.angle.length <= CV_ASSIST_LIMITS.angleMaxChars,
  );
  const variants = normalizeList(
    withValidAngle,
    (variant) => variant.text,
    CV_ASSIST_LIMITS.summaryMaxChars,
    currentSummary ? [currentSummary] : [],
    CV_ASSIST_LIMITS.variantsMax,
  );
  if (variants.length === 0) {
    throw new AssistOutputError('No usable summary variants');
  }
  return { variants };
}

export function parseSkillsOutput(
  content: string,
  currentSkills: string[],
): AssistSkillsResponse {
  const raw = readArray(parseObject(content), 'skills').map((entry) => {
    if (typeof entry !== 'string') {
      throw new AssistOutputError('Each skill must be a string');
    }
    return entry.trim();
  });
  const skills = normalizeList(
    raw,
    (skill) => skill,
    CV_ASSIST_LIMITS.skillMaxChars,
    currentSkills,
    CV_ASSIST_LIMITS.suggestedSkillsMax,
  );
  return { skills };
}
