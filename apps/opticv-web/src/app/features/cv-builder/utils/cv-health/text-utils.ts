export function isBlank(value: string | null | undefined): boolean {
  return !value || value.trim().length === 0;
}

export function words(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0);
}

export function wordCount(text: string | null | undefined): number {
  return words(text).length;
}

export function hasDigit(text: string): boolean {
  return /\d/.test(text);
}

export function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
}

export function firstWord(text: string): string {
  const first = words(text)[0];
  return first ? normalizeWord(first) : '';
}
