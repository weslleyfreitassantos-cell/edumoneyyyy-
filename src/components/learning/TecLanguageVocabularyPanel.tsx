import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Mic, Plus, Square, Trash2, Volume2, X } from 'lucide-react';

import { getLanguageAudioRate, playLanguageAudio } from '../../lib/tecLanguageAudio';
import { getLanguageSpeechRecognition, normalizeLanguageSpeechComparison, type LanguageSpeechRecognition } from '../../lib/tecLanguageSpeech';
import type { TecLanguageLocale } from '../../lib/tecLanguage';
import { tecEnglishService, type TecLanguageVocabularyEntry, type TecLanguageVocabularyStatus } from '../../services/tecEnglishService';

interface TecLanguageVocabularyPanelProps {
  institutionId: string | null;
  locale: TecLanguageLocale;
}

const statusLabel: Record<TecLanguageVocabularyStatus, string> = {
  NEW: 'Nova',
  LEARNING: 'Em aprendizado',
  FAMILIAR: 'Familiar',
  LEARNED: 'Aprendida',
  NEEDS_REVIEW: 'Precisa revisar',
};

export default function TecLanguageVocabularyPanel({ institutionId, locale }: TecLanguageVocabularyPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [entries, setEntries] = useState<TecLanguageVocabularyEntry[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [reloadVersion, setReloadVersion] = useState(0);
  const [filter, setFilter] = useState<TecLanguageVocabularyStatus | 'ALL' | 'DUE'>('ALL');
  const [search, setSearch] = useState('');
  const [word, setWord] = useState('');
  const [translation, setTranslation] = useState('');
  const [definition, setDefinition] = useState('');
  const [phonetic, setPhonetic] = useState('');
  const [partOfSpeech, setPartOfSpeech] = useState('');
  const [examplesText, setExamplesText] = useState('');
  const [revealed, setRevealed] = useState<string[]>([]);
  const [revealedListeningWords, setRevealedListeningWords] = useState<string[]>([]);
  const [busyId, setBusyId] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [modality, setModality] = useState<'READING' | 'LISTENING' | 'WRITTEN' | 'SPEAKING'>('READING');
  const [deleteId, setDeleteId] = useState('');
  const [reviewedNowId, setReviewedNowId] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [reviewHistory, setReviewHistory] = useState<Awaited<ReturnType<typeof tecEnglishService.getVocabularyReviewHistory>>>([]);
  const [historyStatus, setHistoryStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [historyVersion, setHistoryVersion] = useState(0);
  const [flashcardQueue, setFlashcardQueue] = useState<string[]>([]);
  const [flashcardPosition, setFlashcardPosition] = useState(0);
  const [flashcardRevealed, setFlashcardRevealed] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [speechText, setSpeechText] = useState('');
  const [speechMatchesTarget, setSpeechMatchesTarget] = useState<boolean | null>(null);
  const [recognizing, setRecognizing] = useState(false);
  const recognitionRef = useRef<LanguageSpeechRecognition | null>(null);
  const speechRecognition = getLanguageSpeechRecognition();

  useEffect(() => {
    setEntries([]);
    setRevealed([]);
    setRevealedListeningWords([]);
    setStatus('idle');
    if (!expanded || !institutionId) return;
    let active = true;
    setStatus('loading');
    setError('');
    void tecEnglishService.getVocabulary(institutionId, locale).then((result) => {
      if (!active) return;
      setEntries(result);
      setHasMore(result.length === 50);
      setStatus('ready');
    }).catch(() => {
      if (!active) return;
      setStatus('error');
      setError('Não foi possível carregar o vocabulário. Tente novamente.');
    });
    return () => { active = false; };
  }, [expanded, institutionId, locale, reloadVersion]);

  useEffect(() => {
    if (!historyOpen || !institutionId) return;
    let active = true;
    setHistoryStatus('loading');
    void tecEnglishService.getVocabularyReviewHistory(institutionId, locale).then((history) => {
      if (!active) return;
      setReviewHistory(history);
      setHistoryStatus('ready');
    }).catch(() => {
      if (!active) return;
      setHistoryStatus('error');
    });
    return () => { active = false; };
  }, [historyOpen, historyVersion, institutionId, locale]);

  useEffect(() => () => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    try { recognition.stop(); } catch { /* Browser may have already stopped capture. */ }
    recognitionRef.current = null;
    setRecognizing(false);
    setSpeechText('');
    setSpeechMatchesTarget(null);
  }, [expanded, institutionId, locale]);

  const visibleEntries = entries.filter((entry) => {
    const query = search.trim().toLocaleLowerCase();
    const matchesSearch = !query || [entry.word, entry.translation, entry.definition ?? ''].some((value) => value.toLocaleLowerCase().includes(query));
    if (!matchesSearch) return false;
    if (filter === 'ALL') return true;
    if (filter === 'DUE') return new Date(entry.next_review_at).getTime() <= Date.now();
    return entry.status === filter;
  });

  async function addWord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!institutionId || busyId) return;
    setBusyId('new');
    setError('');
    setMessage('');
    try {
      const saved = await tecEnglishService.saveVocabulary(institutionId, {
        locale,
        word: word.trim(),
        translation: translation.trim(),
        definition: definition.trim() || undefined,
        phonetic: phonetic.trim() || undefined,
        part_of_speech: partOfSpeech.trim() || undefined,
        examples: examplesText.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 8).map((line) => {
          const [sentence, ...translationParts] = line.split('|');
          return { sentence: sentence.trim(), translation: translationParts.join('|').trim() || undefined };
        }),
      });
      setEntries((current) => [saved, ...current.filter((entry) => entry.id !== saved.id)]);
      setWord('');
      setTranslation('');
      setDefinition('');
      setPhonetic('');
      setPartOfSpeech('');
      setExamplesText('');
      setMessage('Palavra salva no seu vocabulário.');
    } catch {
      setError('Não foi possível salvar a palavra. Confira os campos e tente novamente.');
    } finally {
      setBusyId('');
    }
  }

  async function rateWord(entry: TecLanguageVocabularyEntry, quality: number, usedHint: boolean, reviewModality = modality): Promise<boolean> {
    if (!institutionId || busyId) return false;
    setBusyId(entry.id);
    setError('');
    setMessage('');
    try {
      const reviewed = await tecEnglishService.reviewVocabulary(institutionId, entry.id, quality, modality, usedHint);
      setEntries((current) => current.map((item) => item.id === reviewed.id ? reviewed : item));
      setRevealed((current) => current.includes(entry.id) ? current : [...current, entry.id]);
      setReviewedNowId(entry.id);
      setHistoryVersion((version) => version + 1);
      setMessage(`Revisão registrada. Próxima revisão: ${new Date(reviewed.next_review_at).toLocaleDateString('pt-BR')}.`);
      return true;
    } catch {
      setError('Não foi possível registrar a revisão. Seu progresso anterior foi preservado.');
      return false;
    } finally {
      setBusyId('');
    }
  }

  function startFlashcards() {
    setFlashcardQueue(visibleEntries.map((entry) => entry.id));
    setFlashcardPosition(0);
    setFlashcardRevealed(false);
    setError('');
    setMessage('');
  }

  async function rateFlashcard(entry: TecLanguageVocabularyEntry, quality: number) {
    const saved = await rateWord(entry, quality, true, 'READING');
    if (!saved) return;
    if (flashcardPosition + 1 >= flashcardQueue.length) {
      setFlashcardQueue([]);
      setMessage('Sessão rápida concluída. Seu calendário de revisões foi atualizado.');
      return;
    }
    setFlashcardPosition((position) => position + 1);
    setFlashcardRevealed(false);
  }

  async function loadMore() {
    if (!institutionId || busyId) return;
    setBusyId('more');
    setError('');
    try {
      const next = await tecEnglishService.getVocabulary(institutionId, locale, 50, entries.length);
      setEntries((current) => [...current, ...next.filter((entry) => !current.some((item) => item.id === entry.id))]);
      setHasMore(next.length === 50);
    } catch {
      setError('Não foi possível carregar mais palavras. As palavras já exibidas foram preservadas.');
    } finally {
      setBusyId('');
    }
  }

  async function removeWord(entry: TecLanguageVocabularyEntry) {
    if (!institutionId || busyId) return;
    setBusyId(entry.id);
    setError('');
    try {
      await tecEnglishService.deleteVocabulary(institutionId, entry.id);
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      setRevealed((current) => current.filter((id) => id !== entry.id));
      setDeleteId('');
      setMessage('Palavra removida do seu vocabulário.');
    } catch {
      setError('Não foi possível remover a palavra. Seu vocabulário foi preservado.');
    } finally {
      setBusyId('');
    }
  }

  function playWord(entry: TecLanguageVocabularyEntry) {
    const started = playLanguageAudio({ text: entry.word, locale, rate: getLanguageAudioRate(locale) });
    setMessage(started ? `Reproduzindo ${entry.word}.` : 'Áudio não disponível neste navegador.');
  }

  function captureSpeech(entry: TecLanguageVocabularyEntry) {
    if (!speechRecognition) {
      setMessage('O reconhecimento de fala não está disponível neste navegador. Você pode continuar praticando sem microfone.');
      return;
    }
    const recognition = new speechRecognition();
    // Keep the current capture scoped to this mounted language/institution view.
    recognitionRef.current = recognition;
    recognition.lang = locale;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setSpeechText(transcript);
        const matches = normalizeLanguageSpeechComparison(transcript, locale) === normalizeLanguageSpeechComparison(entry.word, locale);
        setSpeechMatchesTarget(matches);
        setMessage(matches ? 'A transcrição corresponde à palavra-alvo.' : 'A transcrição ficou diferente da palavra-alvo. Tente novamente ou continue sem o microfone.');
      }
    };
    recognition.onerror = () => {
      recognitionRef.current = null;
      setRecognizing(false);
      setMessage('Não foi possível acessar o microfone. Seu vocabulário e progresso foram preservados.');
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setRecognizing(false);
    };
    setSpeechText('');
    setSpeechMatchesTarget(null);
    setRecognizing(true);
    setMessage(`Diga a palavra “${entry.word}”. O aplicativo não salva a gravação.`);
    try { recognition.start(); } catch {
      recognitionRef.current = null;
      setRecognizing(false);
      setMessage('Não foi possível iniciar o microfone. Você pode continuar sem ele.');
    }
  }

  function stopSpeechCapture() {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    try { recognition.stop(); } catch { /* Capture may already be closed. */ }
    recognitionRef.current = null;
    setRecognizing(false);
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <button type="button" aria-expanded={expanded} aria-controls="tec-language-vocabulary-panel" onClick={() => setExpanded((value) => !value)} className="flex min-h-16 w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:hover:bg-slate-800">
        <span className="flex min-w-0 items-center gap-3"><span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-200"><BookOpen className="h-5 w-5" aria-hidden="true" /></span><span><span className="block text-xs font-extrabold uppercase tracking-[0.14em] text-sky-700 dark:text-sky-300">Meu vocabulário</span><span className="mt-0.5 block font-bold text-slate-950 dark:text-white">Palavras salvas · {entries.length}</span></span></span>
        {expanded ? <ChevronUp className="h-5 w-5 shrink-0" aria-hidden="true" /> : <ChevronDown className="h-5 w-5 shrink-0" aria-hidden="true" />}
      </button>
      {expanded ? (
        <div id="tec-language-vocabulary-panel" className="border-t border-slate-200 p-4 dark:border-slate-700 sm:p-5">
          <form onSubmit={(event) => void addWord(event)} className="grid gap-3 sm:grid-cols-2" aria-label="Adicionar palavra ao vocabulário">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">Palavra ou expressão<input required maxLength={160} value={word} onChange={(event) => setWord(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" /></label>
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">Tradução<input required maxLength={240} value={translation} onChange={(event) => setTranslation(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" /></label>
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 sm:col-span-2">Significado ou nota (opcional)<input maxLength={1200} value={definition} onChange={(event) => setDefinition(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" /></label>
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">Pronúncia fonética (opcional)<input maxLength={120} value={phonetic} onChange={(event) => setPhonetic(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" /></label>
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200">Classe gramatical (opcional)<input maxLength={60} value={partOfSpeech} onChange={(event) => setPartOfSpeech(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 dark:border-slate-700 dark:bg-slate-950" /></label>
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 sm:col-span-2">Exemplos (opcional)<textarea maxLength={6000} rows={3} value={examplesText} onChange={(event) => setExamplesText(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-950" aria-describedby="tec-vocabulary-examples-hint" /><span id="tec-vocabulary-examples-hint" className="block text-xs font-normal text-slate-500">Uma frase por linha; use | para adicionar a tradução. Até 8 exemplos.</span></label>
            <div className="sm:col-span-2"><button type="submit" disabled={!institutionId || busyId === 'new' || !word.trim() || !translation.trim()} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-sky-700 px-4 font-bold text-white hover:bg-sky-800 disabled:opacity-50"><Plus className="h-4 w-4" aria-hidden="true" />{busyId === 'new' ? 'Salvando…' : 'Adicionar palavra'}</button></div>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-extrabold text-slate-950 dark:text-white">Seu caderno</h3>
            <input aria-label="Pesquisar vocabulário" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar palavra ou tradução" className="min-h-10 min-w-52 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950" />
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">Filtrar
              <select aria-label="Filtrar vocabulário" value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)} className="min-h-10 rounded-lg border border-slate-300 bg-white px-2 dark:border-slate-700 dark:bg-slate-950">
                <option value="ALL">Todas</option><option value="DUE">Para revisar</option><option value="NEW">Novas</option><option value="LEARNING">Em aprendizado</option><option value="FAMILIAR">Familiares</option><option value="LEARNED">Aprendidas</option><option value="NEEDS_REVIEW">Precisa revisar</option>
              </select>
            </label>
          </div>
          <label className="mt-3 flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">Modo de revisão
            <select aria-label="Modo de revisão" value={modality} onChange={(event) => {
              if (recognitionRef.current) stopSpeechCapture();
              setModality(event.target.value as typeof modality);
              setRevealed([]);
              setRevealedListeningWords([]);
              setReviewedNowId('');
              setSpeechText('');
              setSpeechMatchesTarget(null);
            }} className="min-h-10 rounded-lg border border-slate-300 bg-white px-2 dark:border-slate-700 dark:bg-slate-950">
              <option value="READING">Leitura</option><option value="LISTENING">Escuta</option><option value="WRITTEN">Escrita</option><option value="SPEAKING">Fala</option>
            </select>
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" disabled={!visibleEntries.length || status !== 'ready' || Boolean(busyId)} onClick={startFlashcards} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-sky-700 px-3 text-sm font-bold text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"><BookOpen className="h-4 w-4" aria-hidden="true" />Sessão rápida</button>
            {flashcardQueue.length > 0 ? <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{flashcardQueue.length} cartões na fila</span> : null}
          </div>
          {flashcardQueue.length > 0 ? (() => {
            const currentFlashcard = entries.find((entry) => entry.id === flashcardQueue[flashcardPosition]);
            if (!currentFlashcard) return <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-rose-800 dark:text-rose-200"><span>Este cartão não está mais disponível. Encerre e inicie uma nova sessão.</span><button type="button" onClick={() => setFlashcardQueue([])} className="min-h-9 rounded-md border border-current px-2 font-bold">Encerrar sessão</button></div>;
            return <section aria-labelledby="tec-vocabulary-flashcard-title" className="mt-4 rounded-2xl border border-sky-200 bg-sky-50/60 p-4 dark:border-sky-900 dark:bg-sky-950/20 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-xs font-extrabold uppercase tracking-wide text-sky-800 dark:text-sky-200">Revisão por cartões · {flashcardPosition + 1} de {flashcardQueue.length}</p><h3 id="tec-vocabulary-flashcard-title" className="mt-1 text-xl font-extrabold text-slate-950 dark:text-white">{currentFlashcard.word}</h3></div>
                <button type="button" aria-label="Encerrar sessão rápida" onClick={() => setFlashcardQueue([])} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"><X className="h-4 w-4" aria-hidden="true" /></button>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white dark:bg-slate-800" role="progressbar" aria-label="Progresso da sessão rápida" aria-valuemin={1} aria-valuemax={flashcardQueue.length} aria-valuenow={flashcardPosition + 1}><div className="h-full rounded-full bg-sky-600 transition-[width]" style={{ width: `${((flashcardPosition + 1) / flashcardQueue.length) * 100}%` }} /></div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => playWord(currentFlashcard)} aria-label={`Ouvir ${currentFlashcard.word}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-sky-300 px-3 text-sm font-bold text-sky-900 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:border-sky-800 dark:text-sky-100 dark:hover:bg-slate-900"><Volume2 className="h-4 w-4" aria-hidden="true" />Ouvir</button>
                {!flashcardRevealed ? <button type="button" onClick={() => setFlashcardRevealed(true)} className="min-h-10 rounded-lg bg-sky-700 px-4 text-sm font-bold text-white hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600">Revelar significado</button> : <>
                  <p className="w-full text-lg font-bold text-sky-900 dark:text-sky-100">{currentFlashcard.translation}</p>
                  {currentFlashcard.definition ? <p className="w-full text-sm leading-6 text-slate-700 dark:text-slate-300">{currentFlashcard.definition}</p> : null}
                  {currentFlashcard.examples.map((example, index) => <p key={`${currentFlashcard.id}-flashcard-${index}`} className="w-full text-sm text-slate-700 dark:text-slate-300">{example.sentence}{example.translation ? ` · ${example.translation}` : ''}</p>)}
                  <div className="mt-1 flex flex-wrap gap-2" aria-label="Avaliar lembrança">
                    <button type="button" disabled={Boolean(busyId)} onClick={() => void rateFlashcard(currentFlashcard, 1)} className="min-h-10 rounded-lg border border-amber-300 px-3 text-sm font-bold text-amber-900 disabled:opacity-50 dark:border-amber-900 dark:text-amber-200">Esqueci</button>
                    <button type="button" disabled={Boolean(busyId)} onClick={() => void rateFlashcard(currentFlashcard, 3)} className="min-h-10 rounded-lg border border-sky-300 px-3 text-sm font-bold text-sky-900 disabled:opacity-50 dark:border-sky-900 dark:text-sky-200">Lembrei com esforço</button>
                    <button type="button" disabled={Boolean(busyId)} onClick={() => void rateFlashcard(currentFlashcard, 5)} className="min-h-10 rounded-lg bg-emerald-700 px-3 text-sm font-bold text-white disabled:opacity-50">Lembrei facilmente</button>
                  </div>
                  {busyId === currentFlashcard.id ? <span role="status" className="text-sm text-slate-600 dark:text-slate-300">Salvando revisão…</span> : null}
                </>}
              </div>
            </section>;
          })() : null}
          <div className="mt-4 border-y border-slate-200 py-3 dark:border-slate-700">
            <button type="button" aria-expanded={historyOpen} onClick={() => setHistoryOpen((open) => !open)} className="min-h-10 text-sm font-bold text-sky-800 hover:underline dark:text-sky-200">{historyOpen ? 'Ocultar histórico de revisões' : 'Ver histórico de revisões'}</button>
            {historyOpen ? <div className="mt-2" aria-live="polite">
              {historyStatus === 'loading' ? <p role="status" className="text-sm text-slate-600 dark:text-slate-300">Carregando histórico…</p> : null}
              {historyStatus === 'error' ? <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-rose-800 dark:text-rose-200"><span>Não foi possível carregar o histórico.</span><button type="button" onClick={() => setHistoryVersion((version) => version + 1)} className="min-h-9 rounded-md border border-current px-2 font-bold">Tentar novamente</button></div> : null}
              {historyStatus === 'ready' && reviewHistory.length === 0 ? <p className="text-sm text-slate-600 dark:text-slate-300">Nenhuma revisão registrada neste idioma ainda.</p> : null}
              {historyStatus === 'ready' && reviewHistory.length > 0 ? <ul className="space-y-2">{reviewHistory.map((event) => <li key={event.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800"><span className="min-w-0"><strong className="break-words">{event.word}</strong><span className="ml-2 text-slate-600 dark:text-slate-300">{event.translation}</span><span className="mt-0.5 block text-xs text-slate-600 dark:text-slate-400">{event.modality === 'READING' ? 'Leitura' : event.modality === 'LISTENING' ? 'Escuta' : event.modality === 'WRITTEN' ? 'Escrita' : 'Fala'} · {event.used_hint ? 'com apoio' : 'sem apoio'} · percepção {event.quality}/5</span></span><time className="shrink-0 text-xs text-slate-500 dark:text-slate-400" dateTime={event.created_at}>{new Date(event.created_at).toLocaleString('pt-BR')}</time></li>)}</ul> : null}
            </div> : null}
          </div>
          {status === 'loading' ? <p role="status" className="mt-3 text-sm text-slate-600 dark:text-slate-300">Carregando palavras…</p> : null}
          {status === 'error' ? <div className="mt-3 flex flex-wrap items-center justify-between gap-2" role="alert"><span className="text-sm text-rose-800 dark:text-rose-200">{error}</span><button type="button" onClick={() => setReloadVersion((value) => value + 1)} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-bold dark:border-slate-700">Tentar novamente</button></div> : null}
          {status === 'ready' && visibleEntries.length === 0 ? <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{entries.length ? 'Nenhuma palavra corresponde a este filtro.' : 'Seu caderno ainda está vazio.'}</p> : null}
          <ul className="mt-3 space-y-3">
            {visibleEntries.map((entry) => {
              const isRevealed = revealed.includes(entry.id);
              const listeningHidden = modality === 'LISTENING' && !revealedListeningWords.includes(entry.id);
              return (
                <li key={entry.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0"><p className="break-words text-lg font-extrabold text-slate-950 dark:text-white">{listeningHidden ? 'Ouça a palavra e lembre o significado.' : entry.word}</p><p className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">{statusLabel[entry.status]} · {entry.exposures} {entry.exposures === 1 ? 'revisão' : 'revisões'} · domínio estimado {Math.round(entry.mastery_score)}%</p>{!listeningHidden && entry.phonetic ? <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{entry.phonetic}</p> : null}</div>
                    <button type="button" onClick={() => playWord(entry)} aria-label={listeningHidden ? 'Ouvir palavra' : `Ouvir ${entry.word}`} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-300 text-sky-800 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:border-slate-700 dark:text-sky-200 dark:hover:bg-slate-800"><Volume2 className="h-4 w-4" aria-hidden="true" /></button>
                  </div>
                  {listeningHidden ? <button type="button" onClick={() => setRevealedListeningWords((current) => [...current, entry.id])} className="mt-2 min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Mostrar palavra</button> : null}
                  {!listeningHidden && entry.definition ? <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{entry.definition}</p> : null}
                  {!listeningHidden ? entry.examples.map((example, index) => <p key={`${entry.id}-${index}`} className="mt-2 text-sm text-slate-600 dark:text-slate-300">{example.sentence}{example.translation ? ` · ${example.translation}` : ''}</p>) : null}
                  {isRevealed ? <p className="mt-3 rounded-lg bg-sky-50 p-3 font-semibold text-sky-950 dark:bg-sky-950/40 dark:text-sky-100">{entry.translation}</p> : null}
                  {modality === 'SPEAKING' ? <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button type="button" disabled={recognizing} onClick={() => captureSpeech(entry)} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-sky-300 px-3 text-sm font-bold text-sky-900 hover:bg-sky-50 disabled:opacity-50 dark:border-sky-900 dark:text-sky-200"><Mic className="h-4 w-4" aria-hidden="true" />Praticar fala</button>
                    {recognizing ? <button type="button" onClick={stopSpeechCapture} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm font-bold dark:border-slate-700"><Square className="h-4 w-4" aria-hidden="true" />Parar microfone</button> : null}
                    {speechText ? <p className="w-full text-sm text-slate-700 dark:text-slate-300" aria-live="polite">O navegador reconheceu: <strong>{speechText}</strong>. {speechMatchesTarget ? 'O texto corresponde à palavra-alvo.' : 'O texto não corresponde à palavra-alvo.'}</p> : null}
                    <p className="w-full text-xs text-slate-500 dark:text-slate-400">A comparação verifica somente a transcrição do navegador, não a qualidade fonética. A fala pode ser processada pelo navegador; o Tec Idiomas não armazena áudio nem transcrição.</p>
                  </div> : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {!isRevealed ? <>
                      <button type="button" disabled={busyId === entry.id} onClick={() => void rateWord(entry, 1, false)} className="min-h-10 rounded-lg border border-amber-300 px-3 text-sm font-bold text-amber-900 hover:bg-amber-50 disabled:opacity-50 dark:border-amber-900 dark:text-amber-200">Esqueci</button>
                      <button type="button" disabled={busyId === entry.id} onClick={() => void rateWord(entry, 3, false)} className="min-h-10 rounded-lg border border-sky-300 px-3 text-sm font-bold text-sky-900 hover:bg-sky-50 disabled:opacity-50 dark:border-sky-900 dark:text-sky-200">Lembrei com esforço</button>
                      <button type="button" disabled={busyId === entry.id} onClick={() => void rateWord(entry, 5, false)} className="min-h-10 rounded-lg border border-emerald-300 px-3 text-sm font-bold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50 dark:border-emerald-900 dark:text-emerald-200">Lembrei facilmente</button>
                      <button type="button" onClick={() => setRevealed((current) => [...current, entry.id])} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Ver tradução sem revisar</button>
                    </> : reviewedNowId === entry.id ? <span className="self-center text-sm font-semibold text-emerald-800 dark:text-emerald-200">Revisão registrada. Confira a tradução acima.</span> : <>
                      <span className="self-center text-xs text-slate-500 dark:text-slate-400">Resposta visível: a revisão contará como feita com apoio.</span>
                      <button type="button" disabled={busyId === entry.id} onClick={() => void rateWord(entry, 1, true)} className="min-h-10 rounded-lg border border-amber-300 px-3 text-sm font-bold text-amber-900 hover:bg-amber-50 disabled:opacity-50 dark:border-amber-900 dark:text-amber-200">Registrar: esqueci</button>
                      <button type="button" disabled={busyId === entry.id} onClick={() => void rateWord(entry, 3, true)} className="min-h-10 rounded-lg border border-sky-300 px-3 text-sm font-bold text-sky-900 hover:bg-sky-50 disabled:opacity-50 dark:border-sky-900 dark:text-sky-200">Registrar com esforço</button>
                      <button type="button" disabled={busyId === entry.id} onClick={() => void rateWord(entry, 5, true)} className="min-h-10 rounded-lg border border-emerald-300 px-3 text-sm font-bold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50 dark:border-emerald-900 dark:text-emerald-200">Registrar com facilidade</button>
                      <button type="button" onClick={() => setRevealed((current) => current.filter((id) => id !== entry.id))} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-bold dark:border-slate-700">Ocultar tradução</button>
                    </>}
                    {deleteId === entry.id ? <>
                      <span className="self-center text-sm text-rose-800 dark:text-rose-200">Remover esta palavra e seu histórico?</span>
                      <button type="button" disabled={busyId === entry.id} onClick={() => void removeWord(entry)} className="min-h-10 rounded-lg bg-rose-700 px-3 text-sm font-bold text-white disabled:opacity-50">{busyId === entry.id ? 'Removendo…' : 'Confirmar remoção'}</button>
                      <button type="button" onClick={() => setDeleteId('')} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-bold dark:border-slate-700">Cancelar</button>
                    </> : <button type="button" aria-label={`Remover ${entry.word}`} onClick={() => setDeleteId(entry.id)} className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 dark:border-rose-900 dark:text-rose-200 dark:hover:bg-rose-950/30"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>}
                  </div>
                </li>
              );
            })}
          </ul>
          {status === 'ready' && hasMore ? <button type="button" disabled={busyId === 'more'} onClick={() => void loadMore()} className="mt-4 min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-bold text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200">{busyId === 'more' ? 'Carregando…' : 'Carregar mais palavras'}</button> : null}
          {message ? <p role="status" aria-live="polite" className="mt-3 text-sm font-semibold text-emerald-800 dark:text-emerald-200">{message}</p> : null}
          {error && status !== 'error' ? <p role="alert" className="mt-3 text-sm font-semibold text-rose-800 dark:text-rose-200">{error}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
