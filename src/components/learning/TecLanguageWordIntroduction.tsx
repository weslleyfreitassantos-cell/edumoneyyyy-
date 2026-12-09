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
  const [challengeStarted, setChallengeStarted] = useState(false);
  const [challengeUsesAudio, setChallengeUsesAudio] = useState(false);
  const [challengeWritesWord, setChallengeWritesWord] = useState(false);
  const [challengeWritesSentence, setChallengeWritesSentence] = useState(false);
  const [challengeAnswer, setChallengeAnswer] = useState<string | null>(null);
  const [writingAnswer, setWritingAnswer] = useState('');
  const [sentenceAnswer, setSentenceAnswer] = useState('');
  const [sentenceError, setSentenceError] = useState(false);
  const [heardAudio, setHeardAudio] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [assessedWordIds, setAssessedWordIds] = useState<string[]>([]);
  const [assessmentSaving, setAssessmentSaving] = useState(false);
  const [assessmentError, setAssessmentError] = useState(false);
  const word = words[position];
  if (!word) return null;

  const assessmentSaved = assessedWordIds.includes(word.id);
  const isLast = position === words.length - 1;
  const recognitionOptions = getRecognitionOptions(words, position);
  const canChallenge = recognitionOptions.length > 1;
  const challengeCorrect = challengeWritesSentence
    ? sentenceUsesWord(challengeAnswer ?? '', word.word)
    : challengeWritesWord
      ? normalizeWordAnswer(challengeAnswer ?? '') === normalizeWordAnswer(word.word)
      : challengeAnswer === word.translation.trim();
  const hideWordForListening = challengeStarted && (challengeUsesAudio || challengeWritesWord) && challengeAnswer === null;
  const advance = () => {
    if (isLast) {
      onComplete();
      return;
    }
    setPosition((current) => current + 1);
    setMeaningRevealed(false);
    setChallengeStarted(false);
    setChallengeUsesAudio(false);
    setChallengeWritesWord(false);
    setChallengeWritesSentence(false);
    setChallengeAnswer(null);
    setWritingAnswer('');
    setSentenceAnswer('');
    setSentenceError(false);
    setHeardAudio(false);
    setAudioError(false);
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
      const modality = challengeWritesWord || challengeWritesSentence ? 'WRITTEN' : heardAudio ? 'LISTENING' : 'READING';
      await onSelfAssessment(word.id, quality, modality, usedHint);
      setAssessedWordIds((current) => current.includes(word.id) ? current : [...current, word.id]);
    } catch {
      setAssessmentError(true);
    } finally {
      setAssessmentSaving(false);
    }
  }

  function playWord(rate: number) {
    setAudioError(false);
    const started = playLanguageAudio({
      text: word.word,
      locale: word.locale,
      rate,
      voiceId: getLanguageAudioVoice(word.locale),
      onError: () => { setHeardAudio(false); setAudioError(true); },
    });
    if (started) setHeardAudio(true);
    else {
      setHeardAudio(false);
      setAudioError(true);
    }
  }

  function startChallenge(mode: 'association' | 'listening' | 'spelling' | 'sentence') {
    setChallengeStarted(true);
    setChallengeUsesAudio(mode === 'listening' || mode === 'spelling');
    setChallengeWritesWord(mode === 'spelling');
    setChallengeWritesSentence(mode === 'sentence');
    setChallengeAnswer(null);
    setWritingAnswer('');
    setSentenceAnswer('');
    setSentenceError(false);
    setHeardAudio(mode === 'association' ? heardAudio : false);
    setAudioError(false);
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
          <div className="min-w-0"><p className="break-words text-2xl font-extrabold text-slate-950 dark:text-white">{hideWordForListening ? 'Escute e descubra' : word.word}</p>
              {meaningRevealed && (!challengeStarted || challengeAnswer !== null) ? <>
              <p className="mt-1 break-words text-base font-bold text-sky-800 dark:text-sky-200">{word.translation}</p>
              {word.phonetic ? <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Pronúncia: {word.phonetic}</p> : null}
              {word.part_of_speech ? <p className="mt-1 text-sm italic text-slate-600 dark:text-slate-300">{word.part_of_speech}</p> : null}
            </> : <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{challengeStarted ? 'Escolha a tradução que combina com esta palavra.' : 'Pense no significado e depois confira.'}</p>}
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={() => playWord(getLanguageAudioRate(word.locale))} aria-label={hideWordForListening ? 'Ouvir palavra' : `Ouvir ${word.word}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-sky-300 px-2.5 text-xs font-bold text-sky-900 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:border-sky-800 dark:text-sky-100"><Volume2 className="h-4 w-4" aria-hidden="true" />Ouvir</button>
            <button type="button" onClick={() => playWord(Math.max(0.5, getLanguageAudioRate(word.locale) * 0.75))} aria-label={hideWordForListening ? 'Ouvir palavra devagar' : `Ouvir ${word.word} devagar`} className="min-h-10 rounded-lg border border-slate-300 px-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:border-slate-700 dark:text-slate-100">Devagar</button>
          </div>
        </div>
        {meaningRevealed && word.definition ? <p className="mt-3 text-sm leading-6 text-slate-700 dark:text-slate-300">{word.definition}</p> : null}
        {meaningRevealed && word.examples.length > 0 ? <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">{word.examples.map((example, index) => <p key={`${word.id}-${index}`} className="text-sm leading-6 text-slate-700 dark:text-slate-300">{example.sentence}{example.translation ? <span className="text-slate-500 dark:text-slate-400"> · {example.translation}</span> : null}</p>)}</div> : null}
      </article>
      {challengeStarted ? <section aria-labelledby="word-recognition-title" className="mt-4 rounded-xl border border-sky-200 bg-white p-4 dark:border-sky-900 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><p className="text-xs font-extrabold uppercase tracking-wide text-sky-800 dark:text-sky-200">{challengeWritesSentence ? 'Utilizar' : challengeWritesWord ? 'Escrever' : challengeUsesAudio ? 'Escutar' : 'Associar'}</p><h3 id="word-recognition-title" className="mt-1 font-bold text-slate-950 dark:text-white">{challengeWritesSentence ? <>Escreva uma frase usando “{word.word}”.</> : challengeWritesWord ? 'Ouça a palavra e escreva o que ouviu.' : challengeUsesAudio ? 'Ouça a palavra e escolha o significado.' : <>Qual é o significado de “{word.word}”?</>}</h3></div>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{challengeWritesSentence ? 'A conferência verifica o uso da palavra, não a gramática.' : challengeWritesWord ? 'A grafia será conferida após o envio.' : 'Escolha uma opção'}</span>
        </div>
        {challengeWritesSentence ? <div className="mt-3 space-y-2">
          <textarea aria-label={`Escreva uma frase com a palavra ${word.word}`} value={sentenceAnswer} disabled={challengeAnswer !== null} onChange={(event) => { setSentenceAnswer(event.target.value); setSentenceError(false); }} rows={3} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base text-slate-950 dark:border-slate-700 dark:bg-slate-950 dark:text-white" placeholder="Sua frase" />
          <button type="button" disabled={!sentenceAnswer.trim() || challengeAnswer !== null} onClick={() => { if (!sentenceUsesWord(sentenceAnswer, word.word)) { setSentenceError(true); return; } setChallengeAnswer(sentenceAnswer.trim()); }} className="min-h-11 rounded-lg bg-sky-700 px-4 text-sm font-bold text-white disabled:opacity-50">Conferir frase</button>
          {sentenceError ? <p role="alert" className="text-sm font-semibold text-rose-800 dark:text-rose-200">Inclua a palavra {word.word} na frase para continuar.</p> : null}
        </div> : challengeWritesWord ? <div className="mt-3 flex flex-wrap gap-2">
          <input aria-label="Escreva a palavra que ouviu" autoComplete="off" autoCapitalize="off" spellCheck={false} value={writingAnswer} disabled={!heardAudio || challengeAnswer !== null} onChange={(event) => setWritingAnswer(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && writingAnswer.trim() && heardAudio && challengeAnswer === null) { event.preventDefault(); setChallengeAnswer(writingAnswer); } }} className="min-h-12 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-base text-slate-950 disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:disabled:bg-slate-800" placeholder="Digite a palavra" />
          <button type="button" disabled={!heardAudio || !writingAnswer.trim() || challengeAnswer !== null} onClick={() => setChallengeAnswer(writingAnswer)} className="min-h-12 rounded-lg bg-sky-700 px-4 text-sm font-bold text-white disabled:opacity-50">Conferir palavra</button>
        </div> : <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {recognitionOptions.map((option) => {
            const selected = challengeAnswer === option;
            const isCorrectOption = challengeAnswer !== null && option === word.translation;
            const optionStyle = challengeAnswer === null ? 'border-slate-200 hover:border-sky-400 hover:bg-sky-50 dark:border-slate-700 dark:hover:bg-slate-800' : isCorrectOption ? 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-100' : selected ? 'border-rose-400 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-100' : 'border-slate-200 opacity-70 dark:border-slate-700';
            return <button key={option} type="button" disabled={challengeAnswer !== null || (challengeUsesAudio && !heardAudio)} aria-pressed={selected} onClick={() => setChallengeAnswer(option)} className={`min-h-12 rounded-lg border px-3 py-2 text-left text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 disabled:cursor-default ${optionStyle}`}>{option}</button>;
          })}
        </div>}
        {challengeUsesAudio || challengeWritesWord ? <>
          {!heardAudio && !audioError ? <p role="status" className="mt-3 text-sm text-slate-600 dark:text-slate-300">Ouça a palavra para liberar a resposta.</p> : null}
          {audioError ? <div role="alert" className="mt-3 flex flex-wrap items-center gap-2 text-sm text-rose-800 dark:text-rose-200"><span>Não foi possível reproduzir o áudio. Você pode tentar novamente ou responder pela associação escrita.</span><button type="button" onClick={() => { setChallengeUsesAudio(false); setChallengeWritesWord(false); setAudioError(false); }} className="min-h-9 rounded-md border border-current px-2 font-bold">Usar associação escrita</button></div> : null}
        </> : null}
        {challengeAnswer !== null ? <p role={challengeCorrect ? 'status' : 'alert'} className={`mt-3 text-sm font-semibold ${challengeCorrect ? 'text-emerald-800 dark:text-emerald-200' : 'text-rose-800 dark:text-rose-200'}`}>
          {challengeWritesSentence ? 'A palavra foi usada. Leia sua frase e veja se ela expressa a ideia que você queria.' : challengeWritesWord ? challengeCorrect ? 'Grafia correta! Boa escuta.' : `A grafia correta é “${word.word}”.` : challengeCorrect ? 'Isso! Você associou a palavra corretamente.' : `Quase. A tradução correta é “${word.translation}”.`}
        </p> : null}
      </section> : null}
      {meaningRevealed && !assessmentSaved && (!challengeStarted || challengeAnswer !== null) ? <div className="mt-4 rounded-xl border border-sky-200 bg-white p-3 dark:border-sky-900 dark:bg-slate-900">
        <p className="text-sm font-bold text-slate-800 dark:text-slate-100">Como foi lembrar desta palavra?</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" disabled={assessmentSaving} onClick={() => void saveAssessment(5, false)} className="min-h-10 rounded-lg bg-emerald-700 px-3 text-sm font-bold text-white disabled:opacity-60">Lembrei</button>
          <button type="button" disabled={assessmentSaving} onClick={() => void saveAssessment(2, true)} className="min-h-10 rounded-lg border border-amber-400 px-3 text-sm font-bold text-amber-950 disabled:opacity-60 dark:text-amber-100">Quero praticar</button>
          {assessmentSaving ? <span role="status" className="self-center text-sm text-slate-600 dark:text-slate-300">Salvando progresso…</span> : null}
        </div>
        {assessmentError ? <p role="alert" className="mt-2 text-sm font-semibold text-rose-700 dark:text-rose-300">Não foi possível salvar sua revisão. Tente novamente.</p> : null}
      </div> : null}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {position > 0 ? <button type="button" disabled={assessmentSaving} onClick={() => { setPosition((current) => current - 1); setMeaningRevealed(false); setChallengeStarted(false); setChallengeUsesAudio(false); setChallengeWritesWord(false); setChallengeWritesSentence(false); setChallengeAnswer(null); setWritingAnswer(''); setSentenceAnswer(''); setSentenceError(false); setHeardAudio(false); setAudioError(false); setAssessmentError(false); }} className="inline-flex min-h-10 items-center gap-1 rounded-lg px-3 text-sm font-bold text-slate-700 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-900"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Anterior</button> : <span />}
        {!meaningRevealed ? <button type="button" onClick={() => setMeaningRevealed(true)} className="min-h-10 rounded-lg bg-sky-700 px-4 text-sm font-bold text-white hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600">Revelar significado</button>
          : assessmentSaved ? <button type="button" onClick={advance} className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-sky-700 px-4 text-sm font-bold text-white hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600">{isLast ? 'Concluir apresentação' : 'Próxima palavra'}<ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
            : !challengeStarted ? <div className="flex flex-wrap gap-2">
              {canChallenge ? <>
                <button type="button" onClick={() => startChallenge('association')} className="min-h-10 rounded-lg bg-sky-700 px-4 text-sm font-bold text-white hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600">Praticar associação</button>
                <button type="button" onClick={() => startChallenge('listening')} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-sky-700 px-3 text-sm font-bold text-sky-800 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:border-sky-400 dark:text-sky-200 dark:hover:bg-slate-900"><Volume2 className="h-4 w-4" aria-hidden="true" />Escutar e responder</button>
                <button type="button" onClick={() => startChallenge('spelling')} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-bold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:border-slate-700 dark:text-slate-100">Escrever palavra</button>
              </> : null}
              <button type="button" onClick={() => startChallenge('sentence')} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-bold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:border-slate-700 dark:text-slate-100">Usar em uma frase</button>
            </div> : null}
      </div>
    </section>
  );
}

function normalizeWordAnswer(value: string): string {
  return value.trim().normalize('NFC').toLocaleLowerCase();
}

function sentenceUsesWord(sentence: string, target: string): boolean {
  const normalizedTarget = normalizeWordAnswer(target).replace(/[.*+?^${}()|[\]\\]/gu, '\\$&').replace(/\s+/gu, '\\s+');
  return new RegExp(`(?:^|[^\\p{L}\\p{M}\\p{N}])${normalizedTarget}(?=$|[^\\p{L}\\p{M}\\p{N}])`, 'u').test(normalizeWordAnswer(sentence));
}

function getRecognitionOptions(words: TecLanguageLessonWord[], position: number): string[] {
  const target = words[position];
  if (!target?.translation.trim()) return [];
  const seen = new Set([target.translation.trim().toLocaleLowerCase()]);
  const distractors = words.flatMap((candidate, index) => {
    const value = candidate.translation.trim();
    const normalized = value.toLocaleLowerCase();
    if (index === position || !value || seen.has(normalized)) return [];
    seen.add(normalized);
    return [value];
  }).slice(0, 3);
  if (distractors.length === 0) return [];
  const options = [...distractors];
  const correctIndex = position % (options.length + 1);
  options.splice(correctIndex, 0, target.translation.trim());
  return options;
}
