import { collectWritingText, isLikelyEnglish } from './language-detection';
import { emptyCv, experienceItem, perfectCv } from './cv-health.fixtures';

const POLISH_TEXT =
  'Odpowiadałem za rozwój aplikacji webowej w Angularze. Prowadziłem zespół pięciu ' +
  'programistów i wdrożyłem nowe procesy, co skróciło czas wdrożeń o połowę. ' +
  'Współpracowałem z działem produktu nad nowymi funkcjami dla klientów, a to ' +
  'pozwoliło zwiększyć sprzedaż.';

describe('isLikelyEnglish', () => {
  it('detects an English CV', () => {
    expect(isLikelyEnglish(collectWritingText(perfectCv()))).toBe(true);
  });

  it('detects a Polish text as not English', () => {
    expect(isLikelyEnglish(POLISH_TEXT)).toBe(false);
  });

  it('treats texts shorter than 20 words as English', () => {
    expect(isLikelyEnglish('Prowadziłem zespół pięciu programistów.')).toBe(
      true,
    );
    expect(isLikelyEnglish('')).toBe(true);
  });
});

describe('collectWritingText', () => {
  it('joins the summary and every bullet', () => {
    const cv = {
      ...emptyCv(),
      summary: 'Summary text',
      experience: [
        experienceItem({ bullets: ['First bullet', 'Second bullet'] }),
        experienceItem({ bullets: ['Third bullet'] }),
      ],
    };
    expect(collectWritingText(cv)).toBe(
      'Summary text First bullet Second bullet Third bullet',
    );
  });
});
