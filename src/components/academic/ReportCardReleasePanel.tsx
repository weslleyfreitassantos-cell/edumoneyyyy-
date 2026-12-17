import { useState } from 'react';
import { DEFAULT_REPORT_CARD_MESSAGE, previewReportCard, releaseReportCard, type ReleasePreview } from '../../services/reportCardReleaseService';

export default function ReportCardReleasePanel({ institutionId, studentId, years }: {
  institutionId: string; studentId: string; years: { id: string; name: string }[];
}) {
  const [year, setYear] = useState(years[0]?.id ?? '');
  const [preview, setPreview] = useState<ReleasePreview | null>(null);
  const [message, setMessage] = useState(DEFAULT_REPORT_CARD_MESSAGE);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  async function review() {
    setBusy(true); setFeedback(''); setPreview(null);
    try { setPreview(await previewReportCard(institutionId, studentId, year)); }
    catch { setFeedback('Não foi possível revisar o boletim.'); }
    finally { setBusy(false); }
  }
  async function publish() {
    if (!preview) return;
    setBusy(true); setFeedback('');
    try {
      await releaseReportCard(institutionId, studentId, year, preview.revision, message.trim());
      setPreview(null); setFeedback('Boletim liberado e aviso disponibilizado.');
    } catch { setFeedback('Não foi possível liberar. Confira os resultados e revise novamente.'); }
    finally { setBusy(false); }
  }
  const ready = preview && preview.snapshot.rows.length > 0 && preview.snapshot.rows.every(row => row.closed);
  return <section className="space-y-3 rounded-xl border border-slate-300 p-4 dark:border-slate-700">
    <h2 className="font-bold">Liberar boletim</h2>
    <label className="block text-sm">Ano letivo
      <select className="mt-1 block rounded-lg border p-2 dark:bg-slate-900" value={year} disabled={busy} onChange={e => { setYear(e.target.value); setPreview(null); setFeedback(''); }}>
        {years.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>
    <button type="button" disabled={!year || busy} onClick={() => void review()} className="rounded-lg border px-4 py-2 font-semibold disabled:opacity-50">Revisar boletim</button>
    {preview && <div className="space-y-3">
      <p className="font-semibold">{preview.snapshot.studentName} · {preview.snapshot.yearName}</p>
      <ul className="space-y-1 text-sm">{preview.snapshot.rows.map((row, index) => <li key={index}>{row.term} · {row.subject}: {row.grade ?? '-'}% · Frequência {row.attendance ?? '-'}% {!row.closed && '(aberto)'}</li>)}</ul>
      {!ready && <p>Somente resultados fechados podem ser liberados.</p>}
      <label className="block text-sm">Mensagem do aviso
        <textarea className="mt-1 block w-full rounded-lg border p-2 dark:bg-slate-900" maxLength={2000} value={message} onChange={e => setMessage(e.target.value)} />
      </label>
      <button type="button" disabled={!ready || busy || message.trim().length < 3} onClick={() => void publish()} className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50">Liberar boletim</button>
    </div>}
    {feedback && <p role="status">{feedback}</p>}
  </section>;
}
