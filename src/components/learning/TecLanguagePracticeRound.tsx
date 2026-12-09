import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Mic, Square, Volume2 } from 'lucide-react';
import { seededExerciseOrder } from '../../lib/tecEnglishExerciseOrder';
import { getLanguageAudioRate, getLanguageAudioVoice, playLanguageAudio, stopLanguageAudio } from '../../lib/tecLanguageAudio';
import { getLanguageSpeechRecognition, normalizeLanguageSpeechComparison, type LanguageSpeechRecognition } from '../../lib/tecLanguageSpeech';
import type { TecLanguageLessonWord } from '../../services/tecEnglishService';
import KoreanText from './KoreanText';

export default function TecLanguagePracticeRound({ words, seed, mode = 'both', onComplete }: {
  words: TecLanguageLessonWord[];
  key?: string | number;
  seed: string;
  mode?: 'pairs' | 'speech' | 'both';
  onComplete?: () => void;
}) {
  const unique = useMemo(() => {
    const sources = new Set<string>();
    const meanings = new Set<string>();
    return words.filter((word) => {
      const source = word.word.trim().normalize('NFC').toLocaleLowerCase();
      const meaning = word.translation.trim().normalize('NFC').toLocaleLowerCase();
      if (!source || !meaning || sources.has(source) || meanings.has(meaning)) return false;
      sources.add(source); meanings.add(meaning); return true;
    });
  }, [words]);
  const [stage, setStage] = useState<'ready' | 'pairs' | 'speech' | 'done'>(onComplete ? (mode === 'speech' ? 'speech' : 'pairs') : 'ready');
  const [batch, setBatch] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [wrong, setWrong] = useState<string | null>(null);
  const [position, setPosition] = useState(0);
  const [spoken, setSpoken] = useState('');
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState('');
  const active = useRef<LanguageSpeechRecognition | null>(null);
  const recognition = useMemo(getLanguageSpeechRecognition, []);
  const group = unique.slice(batch * 5, batch * 5 + 5);
  const order = seededExerciseOrder(group.length, seed + ':practice:' + batch);
  const word = unique[position];
  const spokenMatches = !!word && !!spoken.trim() && normalizeLanguageSpeechComparison(spoken, word.locale) === normalizeLanguageSpeechComparison(word.word, word.locale);
  const stop = () => {
    const current = active.current;
    active.current = null;
    if (current) {
      current.onresult = null; current.onerror = null; current.onend = null;
      try { current.stop(); } catch { /* browser already stopped */ }
    }
  };
  useEffect(() => () => { stop(); stopLanguageAudio(); }, []);
  const listen = () => {
    if (!word || !recognition || active.current) return;
    stopLanguageAudio(); setSpoken(''); setMessage('');
    const current = new recognition();
    active.current = current; current.lang = word.locale;
    current.onresult = (event) => {
      if (active.current !== current) return;
      const transcript = event.results[0]?.[0]?.transcript ?? '';
      setSpoken(transcript);
      if (!transcript) setMessage('Nenhuma palavra reconhecida. Tente novamente.');
    };
    current.onerror = () => {
      if (active.current !== current) return;
      active.current = null; setListening(false);
      setMessage('Não foi possível usar o microfone. Tente novamente ou avance.');
    };
    current.onend = () => {
      if (active.current !== current) return;
      active.current = null; setListening(false);
    };
    setListening(true);
    try { current.start(); } catch {
      active.current = null; setListening(false); setMessage('O microfone não está disponível agora.');
    }
  };
  const reset = () => {
    stop(); stopLanguageAudio(); setListening(false); setBatch(0); setPosition(0);
    setMatched([]); setSelected(null); setWrong(null); setSpoken(''); setMessage(''); setStage(mode === 'speech' ? 'speech' : 'pairs');
  };
  if (!unique.length) return null;
  return (
    <section aria-label="Rodada de treino de vocabulário" className="mt-5 space-y-4 rounded-3xl border border-teal-200 bg-white p-4 dark:border-teal-900 dark:bg-slate-900 sm:p-6">
      <div><p className="text-xs font-extrabold uppercase tracking-wider text-teal-700 dark:text-teal-300">Treino rápido</p><h2 className="mt-1 text-xl font-extrabold text-slate-950 dark:text-white">{mode === 'pairs' ? 'Associe as palavras' : mode === 'speech' ? 'Pratique a fala' : 'Associe e fale'}</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Prática livre das palavras desta aula, sem alterar o XP.</p></div>
      {stage === 'ready' ? <button type="button" onClick={reset} className="tec-action min-h-12 rounded-xl px-5 font-extrabold">Começar treino de cards e fala</button> : null}
      {stage === 'pairs' ? <>
        <p className="font-bold text-slate-800 dark:text-slate-100">Encontre os pares: português e idioma estudado</p>
        <div role="progressbar" aria-label="Pares encontrados" aria-valuemin={0} aria-valuemax={unique.length} aria-valuenow={batch * 5 + matched.length} className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"><div className="h-full rounded-full bg-emerald-500 transition-[width]" style={{ width: (batch * 5 + matched.length) / unique.length * 100 + '%' }} /></div>
        <div className="grid grid-cols-2 items-start gap-3">
          <div className="space-y-3"><p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Português</p>{group.map((entry) => <button key={entry.id} type="button" aria-label={'Treinar significado: ' + entry.translation} aria-pressed={selected === entry.id} disabled={matched.includes(entry.id)} className={'tec-pair-card ' + (matched.includes(entry.id) ? 'tec-pair-correct' : selected === entry.id ? 'tec-pair-selected' : '')} onClick={() => { setSelected((current) => current === entry.id ? null : entry.id); setWrong(null); }}>{entry.translation}{matched.includes(entry.id) ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}</button>)}</div>
          <div className="space-y-3"><p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{group[0]?.locale === 'ko-KR' ? 'Coreano' : group[0]?.locale.startsWith('es') ? 'Espanhol' : 'Inglês'}</p>{order.map((index) => { const entry = group[index]; return <button key={entry.id} type="button" aria-label={'Treinar palavra: ' + entry.word} disabled={matched.includes(entry.id) || selected === null} className={'tec-pair-card ' + (matched.includes(entry.id) ? 'tec-pair-correct' : wrong === entry.id ? 'tec-pair-wrong' : '')} onClick={() => {
            if (selected === entry.id) { setMatched((current) => [...current, entry.id]); setSelected(null); setWrong(null); }
            else { setWrong(entry.id); setSelected(null); }
          }}><KoreanText text={entry.word} enabled={entry.locale === 'ko-KR'} />{matched.includes(entry.id) ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}</button>; })}</div>
        </div>
        <p role="status" className="text-sm font-semibold text-slate-700 dark:text-slate-200">{wrong ? 'Esse par não combina. Tente outra associação.' : matched.length === group.length ? 'Todos os pares encontrados!' : matched.length + ' de ' + group.length + ' pares encontrados'}</p>
        {matched.length === group.length ? <button type="button" className="tec-action min-h-12 rounded-xl px-5 font-extrabold" onClick={() => {
          if ((batch + 1) * 5 < unique.length) { setBatch((current) => current + 1); setMatched([]); setSelected(null); setWrong(null); }
          else if (mode === 'pairs') { setStage('done'); } else { setStage('speech'); setPosition(0); }
        }}>{(batch + 1) * 5 < unique.length ? 'Próximos cards' : mode === 'pairs' ? 'Concluir associação' : 'Agora pratique a fala'}</button> : null}
      </> : null}
      {stage === 'speech' && word ? <>
        <p className="text-sm font-bold text-slate-600 dark:text-slate-300">Fale a palavra {position + 1} de {unique.length}</p>
        <div className="tec-speech-panel space-y-4 rounded-3xl p-5 text-center">
          <p className="text-3xl font-extrabold text-slate-950 dark:text-white"><KoreanText text={word.word} enabled={word.locale === 'ko-KR'} /></p><p className="text-sm text-slate-600 dark:text-slate-300">{word.translation}</p>
          <button type="button" disabled={listening} onClick={() => playLanguageAudio({ text: word.word, locale: word.locale, rate: getLanguageAudioRate(word.locale), voiceId: getLanguageAudioVoice(word.locale) })} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sky-300 px-4 font-bold"><Volume2 className="h-5 w-5" aria-hidden="true" />Ouvir modelo</button>
          <button type="button" disabled={!recognition} aria-label={listening ? 'Parar treino de fala' : 'Falar palavra'} onClick={listening ? () => { stop(); setListening(false); } : listen} className={'tec-mic-button mx-auto flex h-20 w-20 items-center justify-center rounded-full text-white disabled:opacity-50 ' + (listening ? 'tec-mic-active' : '')}>{listening ? <Square className="h-7 w-7" aria-hidden="true" /> : <Mic className="h-8 w-8" aria-hidden="true" />}</button>
          <p role="status" className="text-sm font-semibold">{listening ? 'Ouvindo…' : spoken ? (spokenMatches ? 'Palavra reconhecida!' : 'O texto reconhecido foi diferente. Tente novamente.') : message || (recognition ? 'Toque no microfone e repita.' : 'Reconhecimento indisponível neste navegador.')}</p>
          {spoken ? <p className="break-words text-base font-bold text-slate-800 dark:text-slate-100">Reconhecido: {spoken}</p> : null}
          <p className="text-xs text-slate-500 dark:text-slate-400">A conferência compara o texto reconhecido; não mede sotaque nem precisão fonética.</p>
        </div>
        <button type="button" disabled={listening} onClick={() => {
          stop(); stopLanguageAudio(); setListening(false); setSpoken(''); setMessage('');
          if (position + 1 >= unique.length) setStage('done'); else setPosition((p) => p + 1);
        }} className="tec-action min-h-12 rounded-xl px-5 font-extrabold disabled:opacity-50">{spokenMatches ? 'Próxima palavra' : 'Avançar sem validar a fala'}</button>
      </> : null}
      {stage === 'done' ? <div className="rounded-2xl bg-emerald-50 p-5 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100"><Check className="mb-2 h-7 w-7" aria-hidden="true" /><p className="text-lg font-extrabold">Treino concluído!</p><p className="mt-1 text-sm">Continue para os desafios da lição.</p><button type="button" onClick={onComplete ?? reset} className="mt-3 min-h-10 rounded-xl border border-current px-3 font-bold">{onComplete ? 'Continuar lição' : 'Praticar novamente'}</button></div> : null}
    </section>
  );
}
