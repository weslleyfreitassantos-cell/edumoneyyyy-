import { describe, expect, it } from 'vitest';

import { isTecLanguageLocale, TEC_LANGUAGE_LOCALES, tecLanguageLocale } from './tecLanguage';

describe('tecLanguageLocale', () => {
  it('recognizes Korean skill codes across course versions', () => {
    expect(tecLanguageLocale(undefined, 'ko_v2_greetings')).toBe('ko-KR');
    expect(tecLanguageLocale('TEC_KOREAN_FOUNDATIONS_V2_BEGINNER')).toBe('ko-KR');
  });

  it('does not classify English or Spanish course codes as Korean', () => {
    expect(tecLanguageLocale('TEC_ENGLISH_FOUNDATIONS_V4_BEGINNER')).toBe('en-US');
    expect(tecLanguageLocale(undefined, 'es_v1_greetings')).toBe('es-ES');
  });

  it('recognizes every supported course locale for persistent preferences', () => {
    for (const locale of TEC_LANGUAGE_LOCALES) expect(isTecLanguageLocale(locale)).toBe(true);
    expect(isTecLanguageLocale('pt-BR')).toBe(false);
    expect(isTecLanguageLocale(null)).toBe(false);
  });

  it('maps all eight course families to their own locale', () => {
    const cases = [
      ['TEC_ENGLISH_FOUNDATIONS', 'en-US'],
      ['TEC_SPANISH_FOUNDATIONS', 'es-ES'],
      ['TEC_KOREAN_FOUNDATIONS', 'ko-KR'],
      ['TEC_FRENCH_FOUNDATIONS', 'fr-FR'],
      ['TEC_GERMAN_FOUNDATIONS', 'de-DE'],
      ['TEC_ITALIAN_FOUNDATIONS', 'it-IT'],
      ['TEC_JAPANESE_FOUNDATIONS', 'ja-JP'],
      ['TEC_MANDARIN_FOUNDATIONS', 'zh-CN'],
    ] as const;
    for (const [courseCode, locale] of cases) expect(tecLanguageLocale(courseCode)).toBe(locale);
  });
});
