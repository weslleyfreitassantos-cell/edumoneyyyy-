import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FileText } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { downloadReportCard, getReleasedReportCardSnapshot, listReportCardNotices } from '../../services/reportCardReleaseService';

export default function ReportCardNotices() {
  const { profile } = useAuth();
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ['report-card-notices', profile?.id],
    queryFn: listReportCardNotices,
    enabled: Boolean(profile?.id),
    staleTime: 60_000,
  });
  return <>{(query.data ?? []).map(notice => <article key={notice.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
    <div className="flex items-center gap-2"><FileText className="h-5 w-5 text-blue-700" aria-hidden="true" /><h3 className="font-bold">Boletim liberado</h3></div>
    <p className="mt-2 whitespace-pre-wrap text-sm">{notice.message}</p>
    <button type="button" disabled={downloading !== null} className="mt-3 inline-flex font-semibold text-blue-700 underline disabled:opacity-50 dark:text-blue-300" onClick={() => {
      setError(''); setDownloading(notice.id);
      void getReleasedReportCardSnapshot(notice.id).then(downloadReportCard)
        .catch(() => setError('Não foi possível baixar o boletim. Tente novamente.'))
        .finally(() => setDownloading(null));
    }}>{downloading === notice.id ? 'Baixando...' : 'Baixar boletim PDF'}</button>
  </article>)}{error && <p role="alert">{error}</p>}</>;
}
