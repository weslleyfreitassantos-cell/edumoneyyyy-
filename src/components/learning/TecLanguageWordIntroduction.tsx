import { useState } from 'react';
import { ArrowLeft, ArrowRight, Volume2 } from 'lucide-react';

import { getLanguageAudioRate, getLanguageAudioVoice, playLanguageAudio } from '../../lib/tecLanguageAudio';
import type { TecLanguageLessonWord, TecLanguageVocabularyModality } from '../../services/tecEnglishService';

interface TecLanguageWordIntroductionProps {
  words: TecLanguageLessonWord[];
  onSelfAssessment?: (wordId: string, quality: number, modality: TecLanguageVocabularyModality, usedHint: boolean) => Promise<void>;
  onComplete: () => void;
}

export default function TecLanguageWordIntroduction({ words, onSelfAssessment, onComplete }: TecLanguageWordIntroductionProps) {
  const [position, setPosition] = useState(0);
  const [meaningRevealed, setMeaningRevealed] = useState(false);
  const [heardAudio, setHeardAudio] = useState(false);
  const [assessedWordIds, setAssessedWordIds] = useState<string[]>([]);
  const [assessmentSaving, setAssessmentSaving] = useState(false);
  const [assessmentError, setAssessmentError] = useState(false);
  const word = words[position];
  if (!word) return null;

  const assessmentSaved = assessedWordIds.includes(word.id);
  const isLast = position === words.length - 1;
  const advance = () => {
    if (isLast) {
      onComplete();
      return;
    }
    setPosition((current) => current + 1);
    setMeaningRevealed(false);
    setHeardAudio(false);
    setAssessmentError(false);
  };

  async function saveAssessment(quality: number, usedHint: boolean) {
    if (!onSelfAssessment) {
      setAssessedWordIds((current) => current.includes(word.id) ? current : [...current, word.id]);
      return;
    }
    setAssessmentSaving(true);
    setAssessmentError(false);
    try {
      await onSelfAssessment(word.id, quality, heardAudio ? 'LISTENING' : 'READING', usedHint);
      setAssessedWordIds((current) => current.includes(word.id) ? current : [...current, word.id]);
    } catch {
      setAssessmentError(true);
    } finally {
      setAssessmentSaving(false);
    }
  }

  return (
    <section aria-labelledby="lesson-new-words-title" className="mt-6 rounded-2xl border border-sky-200 bg-sky-50/60 p-4 dark:border-sky-900 dark:bg-sky-950/20 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><p className="text-xs font-extrabold uppercase tracking-[0.14em] text-sky-800 dark:text-sky-200">Palavras novas</p><h2 id="lesson-new-words-title" className="mt-1 text-lg font-extrabold text-slate-950 dark:text-white">Conheça antes de praticar</h2></div>
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Palavra {position + 1} de {words.length}</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-sky-100 dark:bg-slate-800" role="progressbar" aria-label="Palavra atual" aria-valuemin={1} aria-valuemax={words.length} aria-valuenow={position + 1}>
        <div className="h-full rounded-full bg-sky-600 transition-[width]" style={{ width: `${((position + 1) / words.length) * 100}%` }} />
      </div>
      <article className="mt-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900" aria-live="polite">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0"><p className="break-words text-2xl font-extrabold text-slate-950 dark:text-white">{word.word}</p>
            {meaningRevealed ? <>
              <p className="mt-1 break-words text-base font-bold text-sky-800 dark:text-sky-200">{word.translation}</p>
              {word.phonetic ? <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Pronúncia: {word.phonetic}</p> : null}
              {word.part_of_speech ? <p className="mt-1 text-sm italic text-slate-600 dark:text-slate-300">{word.part_of_speech}</p> : null}
            </> : <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Pense no significado e depois confira.</p>}
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={() => { setHeardAudio(true); playLanguageAudio({ text: word.word, locale: word.locale, rate: getLanguageAudioRate(word.locale), voiceId: getLanguageAudioVoice(word.locale) }); }} aria-label={`Ouvir ${word.word}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-sky-300 px-2.5 text-xs font-bold text-sky-900 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:border-sky-800 dark:text-sky-100"><Volume2 className="h-4 w-4" aria-hidden="true" />Ouvir</button>
            <button type="button" onClick={() => { setHeardAudio(true); playLanguageAudio({ text: word.word, locale: word.locale, rate: Math.max(0.5, getLanguageAudioRate(word.locale) * 0.75), voiceId: getLanguageAudioVoice(word.locale) }); }} aria-label={`Ouvir ${word.word} devagar`} className="min-h-10 rounded-lg border border-slate-300 px-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:border-slate-700 dark:text-slate-100">Devagar</button>
          </div>
        </div>
        {meaningRevealed && word.definition ? <p className="mt-3 text-sm leading-6 text-slate-700 dark:text-slate-300">{word.definition}</p> : null}
        {meaningRevealed && word.examples.length > 0 ? <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">{word.examples.map((example, index) => <p key={`${word.id}-${index}`} className="text-sm leading-6 text-slate-700 dark:text-slate-300">{example.sentence}{example.translation ? <span className="text-slate-500 dark:text-slate-400"> · {example.translation}</span> : null}</p>)}</div> : null}
      </article>
      {meaningRevealed && !assessmentSaved ? <div className="mt-4 rounded-xl border border-sky-200 bg-white p-3 dark:border-sky-900 dark:bg-slate-900">
        <p className="text-sm font-bold text-slate-800 dark:text-slate-100">Como foi lembrar desta palavra?</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" disabled={assessmentSaving} onClick={() => void saveAssessment(5, false)} className="min-h-10 rounded-lg bg-emerald-700 px-3 text-sm font-bold text-white disabled:opacity-60">Lembrei</button>
          <button type="button" disabled={assessmentSaving} onClick={() => void saveAssessment(2, true)} className="min-h-10 rounded-lg border border-amber-400 px-3 text-sm font-bold text-amber-950 disabled:opacity-60 dark:text-amber-100">Quero praticar</button>
          {assessmentSaving ? <span role="status" className="self-center text-sm text-slate-600 dark:text-slate-300">Salvando progresso…</span> : null}
        </div>
        {assessmentError ? <p role="alert" className="mt-2 text-sm font-semibold text-rose-700 dark:text-rose-300">Não foi possível salvar sua revisão. Tente novamente.</p> : null}
      </div> : null}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {position > 0 ? <button type="button" disabled={assessmentSaving} onClick={() => { setPosition((current) => current - 1); setMeaningRevealed(false); setHeardAudio(false); setAssessmentError(false); }} className="inline-flex min-h-10 items-center gap-1 rounded-lg px-3 text-sm font-bold text-slate-700 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-900"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Anterior</button> : <span />}
        {!meaningRevealed ? <button type="button" onClick={() => setMeaningRevealed(true)} className="min-h-10 rounded-lg bg-sky-700 px-4 text-sm font-bold text-white hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600">Revelar significado</button> : assessmentSaved ? <button type="button" onClick={advance} className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-sky-700 px-4 text-sm font-bold text-white hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600">{isLast ? 'Concluir apresentação' : 'Próxima palavra'}<ArrowRight className="h-4 w-4" aria-hidden="true" /></button> : null}
      </div>
    </section>
  );
}
