export const TEC_LANGUAGE_LOCALES = ['en-US', 'es-ES', 'ko-KR', 'fr-FR', 'de-DE', 'it-IT', 'ja-JP', 'zh-CN'] as const;
export type TecLanguageLocale = typeof TEC_LANGUAGE_LOCALES[number];

export function isTecLanguageLocale(value: string | null): value is TecLanguageLocale {
  return value !== null && (TEC_LANGUAGE_LOCALES as readonly string[]).includes(value);
}

export function tecLanguageLocale(courseCode?: string, skillCode?: string): TecLanguageLocale {
  if (courseCode?.includes('FRENCH') || skillCode?.startsWith('fr_v1_')) return 'fr-FR';
  if (courseCode?.includes('GERMAN') || skillCode?.startsWith('de_v1_')) return 'de-DE';
  if (courseCode?.includes('ITALIAN') || skillCode?.startsWith('it_v1_')) return 'it-IT';
  if (courseCode?.includes('JAPANESE') || skillCode?.startsWith('ja_v1_')) return 'ja-JP';
  if (courseCode?.includes('MANDARIN') || courseCode?.includes('CHINESE') || skillCode?.startsWith('zh_v1_')) return 'zh-CN';
  if (courseCode?.includes('SPANISH') || skillCode?.startsWith('es_')) return 'es-ES';
  if (courseCode?.includes('KOREAN') || skillCode?.startsWith('ko_')) return 'ko-KR';
  return 'en-US';
}

export function tecLanguageDisplayName(courseCode?: string, skillCode?: string): string {
  const locale = tecLanguageLocale(courseCode, skillCode);
  return ({
    'en-US': 'Inglês',
    'es-ES': 'Espanhol',
    'ko-KR': 'Coreano',
    'fr-FR': 'Francês',
    'de-DE': 'Alemão',
    'it-IT': 'Italiano',
    'ja-JP': 'Japonês',
    'zh-CN': 'Mandarim',
  } satisfies Record<TecLanguageLocale, string>)[locale];
}

export function tecLanguageName(courseCode?: string, skillCode?: string): string {
  switch (tecLanguageLocale(courseCode, skillCode)) {
    case 'es-ES': return 'espanhol';
    case 'ko-KR': return 'coreano';
    case 'fr-FR': return 'francês';
    case 'de-DE': return 'alemão';
    case 'it-IT': return 'italiano';
    case 'ja-JP': return 'japonês';
    case 'zh-CN': return 'mandarim';
    default: return 'inglês';
  }
}

/** Format generated curriculum skill IDs for students; never change the RPC key. */
export function tecLanguageSkillLabel(skillCode: string, label: string): string {
  const generated = /^(en|es|ko|fr|de|it|ja|zh)_v\d+[a-z]*_u(\d+)_l(\d+)_(.+)$/i.exec(skillCode);
  if (!generated) return label;
  const [, language, unit, lesson, rawType] = generated;
  const names: Record<string, string> = {
    en: 'Inglês', es: 'Espanhol', ko: 'Coreano', fr: 'Francês',
    de: 'Alemão', it: 'Italiano', ja: 'Japonês', zh: 'Mandarim',
  };
  const activities: Record<string, string> = {
    fill_blank: 'Complete a frase', matching: 'Associação de palavras',
    multiple_choice: 'Múltipla escolha', listening: 'Compreensão auditiva',
    speaking: 'Prática de fala', translation: 'Tradução',
    word_order: 'Organização de frases', dictation: 'Ditado',
  };
  return names[language.toLowerCase()] + ' — ' + (activities[rawType.toLowerCase()] ?? 'Prática de conteúdo') +
    ' · Unidade ' + Number(unit) + ', lição ' + Number(lesson);
}