import { describe, expect, it } from 'vitest';

import { isTecLanguageLocale, TEC_LANGUAGE_LOCALES, tecLanguageLocale, tecLanguageSkillLabel } from './tecLanguage';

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

describe('tecLanguageSkillLabel', () => {
  it('translates generated review identifiers while preserving authored labels', () => {
    expect(tecLanguageSkillLabel('en_v4_u1_l1_fill_blank', 'En V4 U1 L1 Fill Blank')).toBe('Inglês — Complete a frase · Unidade 1, lição 1');
    expect(tecLanguageSkillLabel('en_v4_u1_l1_matching', 'En V4 U1 L1 Matching')).toBe('Inglês — Associação de palavras · Unidade 1, lição 1');
    expect(tecLanguageSkillLabel('ko_v2b_u1_l1_multiple_choice', 'Ko V2b U1 L1 Multiple Choice')).toBe('Coreano — Múltipla escolha · Unidade 1, lição 1');
    expect(tecLanguageSkillLabel('es_v2b_u12_l3_speaking', 'technical')).toBe('Espanhol — Prática de fala · Unidade 12, lição 3');
    expect(tecLanguageSkillLabel('greetings', 'Cumprimentos')).toBe('Cumprimentos');
    expect(tecLanguageLocale(undefined, 'es_v2b_u1_l1_matching')).toBe('es-ES');
  });
});