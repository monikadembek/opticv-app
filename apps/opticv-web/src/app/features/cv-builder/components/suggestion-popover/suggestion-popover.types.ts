export type SuggestionItem = {
  text: string;
  label: string | null;
  hasPlaceholder: boolean;
};

export type SuggestionResult =
  | { kind: 'variants'; items: SuggestionItem[] }
  | { kind: 'skills'; skills: string[] };

export type SuggestionErrorReason = 'rate-limit' | 'generic';

export type SuggestionState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; result: SuggestionResult }
  | { status: 'error'; reason: SuggestionErrorReason };
