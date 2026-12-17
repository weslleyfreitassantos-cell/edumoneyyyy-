import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { downloadReportCard, listReportCardReleases } from '../../services/reportCardReleaseService';
import { useAuth } from '../../contexts/AuthContext';

export function ReleasedReportCards({ institutionId, studentId }: { institutionId?: string; studentId?: string }) {
  const { profile } = useAuth();
  const [error, setError] = useState('');
  const query = useQuery({
    queryKey: ['released-report-cards', profile?.id, institutionId, studentId],
    queryFn: () => listReportCardReleases(institutionId, studentId),
    enabled: Boolean(profile?.id && institutionId && studentId),
    staleTime: 60_000,
  });
  if (query.isLoading && query.fetchStatus !== 'idle') return <p role="status">Carregando boletins liberados...</p>;
  if (query.isError) return <div role="alert">Não foi possível carregar os boletins. <button onClick={() => void query.refetch()}>Tentar novamente</button></div>;
  if (!query.data?.length) return <p>Nenhum boletim liberado no momento.</p>;
  return <section className="space-y-3" aria-label="Boletins liberados">
    {query.data.map(release => <article key={release.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
      <h2 className="font-semibold">Boletim escolar · {release.snapshot.yearName}</h2>
      <p className="mt-1 text-sm">{release.snapshot.studentName}</p>
      <button type="button" className="mt-3 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white" onClick={() => {
        setError(''); void downloadReportCard(release.snapshot).catch(() => setError('Não foi possível baixar o PDF.'));
      }}><Download className="h-4 w-4" aria-hidden="true" />Baixar boletim PDF</button>
    </article>)}
    {error && <p role="alert">{error}</p>}
  </section>;
}
