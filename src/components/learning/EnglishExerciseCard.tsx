import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Mic, Square, Volume2, X, Check, Link2 } from 'lucide-react';

import { tecLanguageLocale, tecLanguageName } from '../../lib/tecLanguage';
import { seededExerciseOrder } from '../../lib/tecEnglishExerciseOrder';
import { getLanguageAudioAutoPlay, getLanguageAudioRate, getLanguageAudioVoice, getLanguageAudioVoices, playLanguageAudio, setLanguageAudioAutoPlay, setLanguageAudioRate, setLanguageAudioVoice, stopLanguageAudio } from '../../lib/tecLanguageAudio';
import { getLanguageSpeechRecognition, type LanguageSpeechRecognition } from '../../lib/tecLanguageSpeech';
import type { EnglishExercise, TecLanguageLessonWord } from '../../services/tecEnglishService';
import KoreanText from './KoreanText';
import TecLanguageHintText from './TecLanguageHintText';

interface EnglishExerciseCardProps {
  exercise: EnglishExercise;
  courseCode?: string;
  attemptSeed?: string;
  resetToken: number;
  disabled?: boolean;
  vocabulary?: TecLanguageLessonWord[];
  onSubmit: (response: Record<string, unknown>) => void;
}

export default function EnglishExerciseCard({ exercise, courseCode, attemptSeed = exercise.id, resetToken, disabled = false, vocabulary = [], onSubmit }: EnglishExerciseCardProps) {
  const languageLocale = tecLanguageLocale(courseCode, exercise.skill_code);
  const languageName = tecLanguageName(courseCode, exercise.skill_code);
  const showKoreanRomanization = languageLocale === 'ko-KR';
  const [choice, setChoice] = useState('');
  const [typedAnswer, setTypedAnswer] = useState('');
  const [selectedWords, setSelectedWords] = useState<number[]>([]);
  const [pairs, setPairs] = useState<Record<string, string>>({});
  const [selectedPairWord, setSelectedPairWord] = useState<string | null>(null);
  const [rate, setRate] = useState(() => getLanguageAudioRate(languageLocale));
  const [autoPlay, setAutoPlay] = useState(getLanguageAudioAutoPlay);
  const [availableVoices, setAvailableVoices] = useState(() => getLanguageAudioVoices(languageLocale));
  const [voiceId, setVoiceId] = useState(() => getLanguageAudioVoice(languageLocale));
  const [localError, setLocalError] = useState('');
  const [speechMessage, setSpeechMessage] = useState('');
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [dialoguePlaying, setDialoguePlaying] = useState(false);
  const [recognizing, setRecognizing] = useState(false);
  const recognitionRef = useRef<LanguageSpeechRecognition | null>(null);
  const dialogueSequenceRef = useRef(0);
  const optionOrder = useMemo(
    () => seededExerciseOrder(exercise.options.length, `${attemptSeed}:${exercise.id}:options`),
    [attemptSeed, exercise.id, exercise.options.length],
  );
  const wordOrder = useMemo(
    () => seededExerciseOrder(exercise.word_bank.length, `${attemptSeed}:${exercise.id}:word-bank`),
    [attemptSeed, exercise.id, exercise.word_bank.length],
  );

  const leftOrder = useMemo(() => seededExerciseOrder(exercise.left_items.length, attemptSeed + ':' + exercise.id + ':left'), [attemptSeed, exercise.id, exercise.left_items.length]);
  const rightOrder = useMemo(() => seededExerciseOrder(exercise.right_items.length, attemptSeed + ':' + exercise.id + ':right'), [attemptSeed, exercise.id, exercise.right_items.length]);
  const speechRecognition = useMemo(getLanguageSpeechRecognition, []);

  useEffect(() => {
    const updateVoices = () => {
      setAvailableVoices(getLanguageAudioVoices(languageLocale));
      setVoiceId(getLanguageAudioVoice(languageLocale));
      setRate(getLanguageAudioRate(languageLocale));
    };
    updateVoices();
    if (!('speechSynthesis' in window) || typeof window.speechSynthesis.addEventListener !== 'function') return;
    const synthesis = window.speechSynthesis;
    synthesis.addEventListener('voiceschanged', updateVoices);
    return () => synthesis.removeEventListener('voiceschanged', updateVoices);
  }, [languageLocale]);

  useEffect(() => {
    const activeRecognition = recognitionRef.current;
    if (activeRecognition) {
      activeRecognition.onresult = null;
      activeRecognition.onerror = null;
      activeRecognition.onend = null;
      try {
        activeRecognition.stop();
      } catch {
        // The browser may already have stopped recognition after a permission or device error.
      }
      recognitionRef.current = null;
    }
    setChoice('');
    setTypedAnswer('');
    setSelectedWords([]);
    setPairs({});
    setSelectedPairWord(null);
    setLocalError('');
    setSpeechMessage('');
    setAudioPlaying(false);
    setDialoguePlaying(false);
    setRecognizing(false);
    return () => {
      dialogueSequenceRef.current += 1;
      stopLanguageAudio();
      const recognition = recognitionRef.current;
      if (!recognition) return;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.stop();
      } catch {
        // Cleanup is best-effort if the browser already ended the microphone session.
      }
      recognitionRef.current = null;
    };
  }, [attemptSeed, exercise.id, resetToken]);

  useEffect(() => {
    if (!autoPlay || !exercise.audio_text) return;
    const timer = window.setTimeout(() => {
      const started = playLanguageAudio({ text: exercise.audio_text!, locale: languageLocale, rate, voiceId });
      setAudioPlaying(started);
      if (started) setSpeechMessage(`Reproduzindo automaticamente em ${languageName}.`);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [autoPlay, exercise.id, exercise.audio_text, languageLocale, languageName, rate, voiceId]);

  function playAudio() {
    if (!exercise.audio_text) {
      setSpeechMessage('A reprodução de áudio não está disponível neste navegador. Você ainda pode responder por escrito.');
      return;
    }
    const started = playLanguageAudio({
      text: exercise.audio_text,
      locale: languageLocale,
      rate,
      voiceId,
      onError: () => {
        setAudioPlaying(false);
        setSpeechMessage('Não foi possível reproduzir o áudio. Você ainda pode ler a frase e responder por escrito.');
      },
      onEnd: () => setAudioPlaying(false),
    });
    if (started) {
      setAudioPlaying(true);
      setSpeechMessage(`Reproduzindo em ${languageName}. Você pode ouvir novamente.`);
    } else {
      setAudioPlaying(false);
      setSpeechMessage('Não foi possível reproduzir o áudio. Você ainda pode responder por escrito.');
    }
  }

  function stopAudio() {
    stopLanguageAudio();
    setAudioPlaying(false);
    dialogueSequenceRef.current += 1;
    setDialoguePlaying(false);
    setSpeechMessage('Reprodução interrompida.');
  }

  async function playDialogue() {
    const turns = exercise.dialogue_context ?? [];
    if (!turns.length) return;
    const sequence = ++dialogueSequenceRef.current;
    setDialoguePlaying(true);
    setSpeechMessage('Reproduzindo o diálogo.');
    for (const turn of turns) {
      if (dialogueSequenceRef.current !== sequence) return;
      const completed = await new Promise<boolean>((resolve) => {
        const started = playLanguageAudio({
          text: turn.text,
          locale: languageLocale,
          rate,
          voiceId,
          onEnd: () => resolve(true),
          onError: () => resolve(false),
        });
        if (!started) resolve(false);
      });
      if (!completed) {
        if (dialogueSequenceRef.current === sequence) {
          setDialoguePlaying(false);
          setSpeechMessage('Não foi possível reproduzir o diálogo completo. Você pode ouvir cada fala separadamente.');
        }
        return;
      }
    }
    if (dialogueSequenceRef.current === sequence) {
      setDialoguePlaying(false);
      setSpeechMessage('Diálogo concluído.');
    }
  }

  function playDialogueLine(text: string) {
    dialogueSequenceRef.current += 1;
    setDialoguePlaying(false);
    const started = playLanguageAudio({ text, locale: languageLocale, rate, voiceId });
    setSpeechMessage(started ? `Reproduzindo fala em ${languageName}.` : 'Áudio não disponível neste navegador.');
  }

  function useMicrophone() {
    if (!speechRecognition) {
      setSpeechMessage('O reconhecimento de voz não está disponível neste navegador. Digite a frase para continuar.');
      return;
    }
    if (recognitionRef.current) return;
    stopAudio();
    const recognition = new speechRecognition();
    recognitionRef.current = recognition;
    recognition.lang = languageLocale;
    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) return;
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) {
        setTypedAnswer(transcript);
        setSpeechMessage('Sua fala foi convertida em texto. Confira e envie quando estiver pronto.');
      }
    };
    recognition.onerror = () => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      setRecognizing(false);
      setSpeechMessage('Não foi possível usar o microfone. Digite sua resposta para continuar.');
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      setRecognizing(false);
    };
    setRecognizing(true);
    setSpeechMessage('O navegador está ouvindo. Nenhuma gravação é salva.');
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setRecognizing(false);
      setSpeechMessage('Não foi possível usar o microfone. Digite sua resposta para continuar.');
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError('');
    if (exercise.type === 'MULTIPLE_CHOICE' || exercise.type === 'FILL_BLANK') {
      if (!choice) return setLocalError('Escolha uma opção para continuar.');
      onSubmit({ choice });
      return;
    }
    if (exercise.type === 'WORD_ORDER') {
      if (selectedWords.length === 0) return setLocalError('Toque nas palavras para montar a frase.');
      onSubmit({ tokens: selectedWords.map((index) => exercise.word_bank[index]) });
      return;
    }
    if (exercise.type === 'MATCHING') {
      if (Object.keys(pairs).length !== exercise.left_items.length) return setLocalError('Associe todos os pares antes de enviar.');
      onSubmit({ pairs });
      return;
    }
    const value = typedAnswer.trim();
    if (!value) return setLocalError(exercise.type === 'SPEAKING' ? 'Digite ou fale a frase para continuar.' : 'Escreva sua resposta para continuar.');
    onSubmit({ text: value });
  }

  const showTextInput = ['TRANSLATION', 'LISTENING', 'SPEAKING'].includes(exercise.type);
  // Contextual study hints use the lesson's vetted vocabulary, not answer keys.
  // Never expose hints for direct translation, matching, listening or speaking.
  const hintWords = exercise.type === 'MULTIPLE_CHOICE' ? vocabulary.filter((word) =>
    word.locale === languageLocale && !exercise.options.some((option) =>
      option.toLocaleLowerCase().includes(word.word.toLocaleLowerCase()) ||
      option.toLocaleLowerCase().includes(word.translation.toLocaleLowerCase())
    )
  ) : [];

  return (
    <form onSubmit={submit} className="tec-exercise space-y-6" aria-labelledby="english-exercise-prompt">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-sky-700 dark:text-sky-300"><KoreanText text={exercise.instruction} enabled={showKoreanRomanization} /></p>
          {exercise.difficulty_level ? <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">Nível {exercise.difficulty_level}</span> : null}
        </div>
        {exercise.dialogue_context?.length || exercise.dialogue_speaker ? (
          <section aria-label="Contexto da conversa" className="mt-4 space-y-2 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 dark:border-sky-900 dark:bg-sky-950/20">
            {exercise.dialogue_context?.length ? <div className="mb-2 flex flex-wrap gap-2"><button type="button" disabled={dialoguePlaying || disabled} onClick={() => void playDialogue()} className="min-h-10 rounded-lg bg-sky-700 px-3 text-sm font-bold text-white disabled:opacity-50">Ouvir diálogo</button>{dialoguePlaying ? <button type="button" onClick={stopAudio} className="min-h-10 rounded-lg border border-sky-300 px-3 text-sm font-bold text-sky-900 dark:border-sky-800 dark:text-sky-100">Parar diálogo</button> : null}</div> : null}
            {exercise.dialogue_context?.map((turn, index) => (
              <div key={`${turn.speaker}-${index}`} className={`flex max-w-[90%] items-start gap-2 rounded-xl px-3 py-2 text-sm ${turn.speaker === 'Você' ? 'ml-auto bg-white text-slate-800 dark:bg-slate-900 dark:text-slate-100' : 'bg-sky-700 text-white'}`}>
                <span className="min-w-0 flex-1"><span className="block text-[0.68rem] font-bold uppercase opacity-75"><KoreanText text={turn.speaker} enabled={showKoreanRomanization} /></span><TecLanguageHintText key={exercise.id + turn.text} text={turn.text} words={hintWords} korean={showKoreanRomanization} onListen={playDialogueLine} /></span><button type="button" onClick={() => playDialogueLine(turn.text)} aria-label={`Ouvir fala de ${turn.speaker}`} className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-current/30 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"><Volume2 className="h-4 w-4" aria-hidden="true" /></button>
              </div>
            ))}
            {exercise.dialogue_speaker ? <p className="pt-1 text-xs font-bold uppercase tracking-wide text-sky-800 dark:text-sky-200"><KoreanText text={`${exercise.dialogue_speaker} diz:`} enabled={showKoreanRomanization} /></p> : null}
          </section>
        ) : null}
        <h2 id="english-exercise-prompt" className="mt-2 text-xl font-extrabold leading-snug text-slate-900 dark:text-white sm:text-2xl"><TecLanguageHintText key={exercise.id + resetToken} text={exercise.prompt} words={hintWords} korean={showKoreanRomanization} onListen={playDialogueLine} /></h2>
      </div>

      {exercise.audio_text ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 dark:border-sky-900 dark:bg-sky-950/30">
          <button type="button" onClick={playAudio} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-sky-700 px-4 py-2 font-bold text-white hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400">
            <Volume2 className="h-5 w-5" aria-hidden="true" /> Ouvir novamente
          </button>
          {audioPlaying ? <button type="button" onClick={stopAudio} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sky-300 bg-white px-4 py-2 font-bold text-sky-800 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 dark:border-sky-800 dark:bg-slate-900 dark:text-sky-200">
            <Square className="h-4 w-4" aria-hidden="true" /> Parar áudio
          </button> : null}
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            Velocidade
            <select aria-label="Velocidade do áudio" value={rate} onChange={(event) => { const nextRate = Number(event.target.value); setRate(nextRate); setLanguageAudioRate(languageLocale, nextRate); }} className="min-h-10 rounded-lg border border-slate-300 bg-white px-2 dark:border-slate-700 dark:bg-slate-900">
              <option value={0.75}>Devagar</option>
              <option value={1}>Normal</option>
              <option value={1.25}>Mais rápido</option>
            </select>
          </label>
          <label className="flex min-h-10 items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            <input type="checkbox" checked={autoPlay} onChange={(event) => {
              const enabled = event.target.checked;
              setAutoPlay(enabled);
              setLanguageAudioAutoPlay(enabled);
            }} className="h-4 w-4 accent-sky-700" />
            Reproduzir automaticamente
          </label>
          {availableVoices.length > 0 ? <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
            Voz
            <select aria-label="Voz do áudio" value={voiceId} onChange={(event) => {
              setVoiceId(event.target.value);
              setLanguageAudioVoice(languageLocale, event.target.value);
            }} className="min-h-10 max-w-52 rounded-lg border border-slate-300 bg-white px-2 dark:border-slate-700 dark:bg-slate-900">
              <option value="">Automática</option>
              {availableVoices.map((voice) => <option key={voice.id} value={voice.id}>{voice.name} ({voice.locale})</option>)}
            </select>
          </label> : null}
        </div>
      ) : null}

      {exercise.type === 'MULTIPLE_CHOICE' || exercise.type === 'FILL_BLANK' ? (
        <div className="grid gap-3">
          {optionOrder.map((optionIndex, displayIndex) => {
            const option = exercise.options[optionIndex];
            return (
              <button key={`${optionIndex}-${option}`} type="button" aria-pressed={choice === option} disabled={disabled} onClick={() => setChoice(option)} className={`tec-choice min-h-12 rounded-xl border px-4 py-3 text-left font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:opacity-60 ${choice === option ? 'border-sky-700 bg-sky-50 text-sky-950 dark:border-sky-400 dark:bg-sky-950/60 dark:text-white' : 'border-slate-200 bg-white text-slate-800 hover:border-sky-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'}`}>
                <span className="mr-3 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm dark:bg-slate-800">{String.fromCharCode(65 + displayIndex)}</span>
                <KoreanText text={option} enabled={showKoreanRomanization} />
              </button>
            );
          })}
        </div>
      ) : null}

      {exercise.type === 'WORD_ORDER' ? (
        <div className="space-y-4">
          <div className="flex min-h-14 flex-wrap gap-2 rounded-xl border border-dashed border-sky-300 bg-sky-50/70 p-3 dark:border-sky-900 dark:bg-sky-950/20" aria-label="Frase montada">
            {selectedWords.length === 0 ? <span className="self-center text-sm text-slate-500">Toque nas palavras abaixo para montar a frase.</span> : selectedWords.map((wordIndex, selectedIndex) => (
              <button key={`${wordIndex}-${selectedIndex}`} type="button" disabled={disabled} onClick={() => setSelectedWords((current) => current.filter((_, index) => index !== selectedIndex))} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-sky-300 bg-white px-3 font-semibold text-slate-900 dark:border-sky-800 dark:bg-slate-900 dark:text-white">
                <KoreanText text={exercise.word_bank[wordIndex]} enabled={showKoreanRomanization} /> <X className="h-3.5 w-3.5" aria-label="Remover palavra" />
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2" aria-label="Palavras disponíveis">
            {wordOrder.map((wordIndex) => {
              const word = exercise.word_bank[wordIndex];
              return selectedWords.includes(wordIndex) ? null : (
                <button key={wordIndex} type="button" disabled={disabled} onClick={() => setSelectedWords((current) => [...current, wordIndex])} className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 font-semibold text-slate-800 hover:border-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
                  <KoreanText text={word} enabled={showKoreanRomanization} />
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {exercise.type === 'MATCHING' ? (
        <section aria-label="Jogo de pares" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">Toque na palavra e depois no significado correspondente.</p>
            <span role="status" className="rounded-full bg-sky-50 px-3 py-1 text-sm font-bold text-sky-800 dark:bg-sky-950 dark:text-sky-100">{Object.keys(pairs).length}/{exercise.left_items.length} pares selecionados</span>
          </div>
          <div className="grid grid-cols-2 items-start gap-3 sm:gap-5">
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Palavras</p>
              {leftOrder.map((index) => {
                const word = exercise.left_items[index];
                const paired = Object.prototype.hasOwnProperty.call(pairs, word);
                const selected = selectedPairWord === word;
                return <button key={index} type="button" disabled={disabled} aria-pressed={selected} aria-label={'Palavra: ' + word} data-paired={paired} className={'tec-pair-card ' + (selected ? 'tec-pair-selected' : paired ? 'tec-pair-linked' : '')} onClick={() => { setLocalError(''); setSelectedPairWord((current) => current === word ? null : word); }}>
                  <KoreanText text={word} enabled={showKoreanRomanization} />
                  {paired ? <span className="tec-pair-number" aria-label={'Par ' + (index + 1)}>{index + 1}</span> : null}
                </button>;
              })}
            </div>
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Significados</p>
              {rightOrder.map((index) => {
                const meaning = exercise.right_items[index];
                const linkedWord = Object.keys(pairs).find((word) => pairs[word] === meaning);
                return <button key={index} type="button" disabled={disabled || selectedPairWord === null} aria-label={'Significado: ' + meaning} data-paired={linkedWord !== undefined} className={'tec-pair-card ' + (linkedWord !== undefined ? 'tec-pair-linked' : '')} onClick={() => {
                  if (selectedPairWord === null) return;
                  setPairs((current) => {
                    const next = Object.fromEntries(Object.entries(current).filter(([word, value]) => word !== selectedPairWord && value !== meaning));
                    return { ...next, [selectedPairWord]: meaning };
                  });
                  setSelectedPairWord(null);
                  setLocalError('');
                }}>
                  <KoreanText text={meaning} enabled={showKoreanRomanization} />
                  {linkedWord !== undefined ? <span className="tec-pair-number" aria-label={'Par ' + (exercise.left_items.indexOf(linkedWord) + 1)}>{exercise.left_items.indexOf(linkedWord) + 1}</span> : null}
                </button>;
              })}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300"><Link2 className="h-4 w-4" aria-hidden="true" />Os números mostram os pares escolhidos. Confira no final.</p>
            <button type="button" disabled={disabled || Object.keys(pairs).length === 0} onClick={() => { setPairs({}); setSelectedPairWord(null); }} className="min-h-10 rounded-xl border border-slate-300 px-3 text-sm font-bold disabled:opacity-50 dark:border-slate-700">Refazer pares</button>
          </div>
        </section>
      ) : null}

      {showTextInput ? (
        <div className="space-y-3">
          {exercise.type === 'SPEAKING' ? (
            <section aria-label="Desafio de fala" className="tec-speech-panel space-y-4 rounded-3xl border border-sky-200 p-6 text-center dark:border-sky-900">
              <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-200">Pratique em voz alta</p>
              <button type="button" disabled={disabled || !speechRecognition} onClick={recognizing ? () => recognitionRef.current?.stop() : useMicrophone} className={'tec-mic-button mx-auto flex h-24 w-24 items-center justify-center rounded-full text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-400 disabled:cursor-not-allowed disabled:opacity-50 ' + (recognizing ? 'tec-mic-active' : '')} aria-label={recognizing ? 'Parar microfone' : 'Tentar falar'}>
                {recognizing ? <Square className="h-8 w-8" aria-hidden="true" /> : <Mic className="h-10 w-10" aria-hidden="true" />}
              </button>
              <p className="font-extrabold text-slate-900 dark:text-white">{recognizing ? 'Ouvindo sua voz…' : 'Toque para falar'}</p>
              <p className="text-sm text-slate-600 dark:text-slate-300">{speechRecognition ? 'A escola não armazena gravações. Digitar também funciona.' : 'Seu navegador não oferece reconhecimento de voz. Digite a frase para continuar.'}</p>
              {typedAnswer.trim() ? <p className="flex items-center justify-center gap-2 rounded-xl bg-white/80 p-3 text-sm font-bold text-sky-900 dark:bg-slate-900 dark:text-sky-100"><Check className="h-4 w-4" aria-hidden="true" />Resposta pronta para conferência</p> : null}
            </section>
          ) : null}
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
            {exercise.type === 'SPEAKING' ? `Sua frase em ${languageName}` : exercise.type === 'LISTENING' ? 'O que você ouviu?' : 'Sua tradução'}
            <input value={typedAnswer} disabled={disabled} onChange={(event) => setTypedAnswer(event.target.value)} autoComplete="off" className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base font-medium text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
          </label>
        </div>
      ) : null}

      {speechMessage ? <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{speechMessage}</p> : null}
      {localError ? <p role="alert" className="text-sm font-semibold text-rose-700 dark:text-rose-300">{localError}</p> : null}

      <button type="submit" disabled={disabled || recognizing} className="tec-action min-h-12 w-full rounded-xl bg-[#075ec8] px-5 py-3 font-extrabold text-white shadow-sm transition hover:bg-[#064ea6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60 sm:w-auto">
        Conferir resposta
      </button>
    </form>
  );
}
