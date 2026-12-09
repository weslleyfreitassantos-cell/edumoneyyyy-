import { useId, useMemo, useState } from 'react';
import { Volume2, X } from 'lucide-react';
import type { TecLanguageLessonWord } from '../../services/tecEnglishService';
import KoreanText from './KoreanText';

interface Props {
  key?: string | number;
  text: string;
  words: TecLanguageLessonWord[];
  korean: boolean;
  onListen: (text: string) => void;
}

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const normalize = (value: string) => value.normalize('NFC').toLocaleLowerCase().trim();

export default function TecLanguageHintText({ text, words, korean, onListen }: Props) {
  const id = useId();
  const [selected, setSelected] = useState<number | null>(null);
  const parts = useMemo(() => {
    const byWord = new Map<string, TecLanguageLessonWord>();
    for (const word of words) {
      if (word.word.trim() && word.translation.trim() && !byWord.has(normalize(word.word))) {
        byWord.set(normalize(word.word), word);
      }
    }
    if (!byWord.size) return [{ text, word: undefined as TecLanguageLessonWord | undefined }];
    const alternatives = [...byWord.values()].map((word) => word.word.trim()).sort((a, b) => b.length - a.length).map(escapeRegex).join('|');
    const pattern = new RegExp('(?<![\\p{L}\\p{N}])(' + alternatives + ')(?![\\p{L}\\p{N}])', 'giu');
    const result: Array<{ text: string; word?: TecLanguageLessonWord }> = [];
    let cursor = 0;
    for (const match of text.matchAll(pattern)) {
      const index = match.index ?? 0;
      if (index > cursor) result.push({ text: text.slice(cursor, index) });
      result.push({ text: match[0], word: byWord.get(normalize(match[0])) });
      cursor = index + match[0].length;
    }
    if (cursor < text.length) result.push({ text: text.slice(cursor) });
    return result;
  }, [text, words]);
  const active = selected === null ? undefined : parts[selected]?.word;
  if (!parts.some((part) => part.word)) return <KoreanText text={text} enabled={korean} />;

  return (
    <span className="tec-hint-text" onKeyDown={(event) => { if (event.key === 'Escape') setSelected(null); }}>
      {parts.map((part, index) => part.word ? (
        <button key={index} type="button" className="tec-hint-word" aria-expanded={selected === index} aria-controls={selected === index ? id : undefined} aria-label={part.text + ': ver significado'} onClick={() => setSelected((current) => current === index ? null : index)}>
          <KoreanText text={part.text} enabled={korean} />
        </button>
      ) : <KoreanText key={index} text={part.text} enabled={korean} />)}
      {active ? (
        <span id={id} className="tec-hint-popover" role="region" aria-label="Significado da palavra">
          <span className="flex items-start justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">Vocabulário da lição</span>
              <span className="mt-1 block text-xl font-extrabold"><KoreanText text={active.word} enabled={korean} /></span>
              <span className="mt-1 block text-base font-semibold">{active.translation}</span>
              {active.phonetic ? <span className="mt-1 block font-mono text-sm opacity-80">{active.phonetic}</span> : null}
              {active.part_of_speech ? <span className="mt-1 block text-xs opacity-80">{active.part_of_speech}</span> : null}
            </span>
            <button type="button" aria-label="Fechar significado" onClick={() => setSelected(null)} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700"><X className="h-4 w-4" aria-hidden="true" /></button>
          </span>
          <button type="button" onClick={() => onListen(active.word)} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-50 px-3 text-sm font-bold text-teal-900 dark:bg-teal-950 dark:text-teal-100"><Volume2 className="h-4 w-4" aria-hidden="true" /> Ouvir palavra</button>
          <span className="mt-2 block text-xs font-normal text-slate-500 dark:text-slate-400">Significado apresentado no vocabulário desta aula.</span>
        </span>
      ) : null}
    </span>
  );
}