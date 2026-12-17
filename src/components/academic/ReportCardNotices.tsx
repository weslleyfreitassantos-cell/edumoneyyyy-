import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { listReportCardNotices } from '../../services/reportCardReleaseService';

export default function ReportCardNotices({ role }: { role: 'student' | 'guardian' }) {
  const { profile } = useAuth();
  const query = useQuery({
    queryKey: ['report-card-notices', profile?.id],
    queryFn: listReportCardNotices,
    enabled: Boolean(profile?.id),
    staleTime: 60_000,
  });
  return <>{(query.data ?? []).map(notice => <article key={notice.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
    <div className="flex items-center gap-2"><FileText className="h-5 w-5 text-blue-700" aria-hidden="true" /><h3 className="font-bold">Boletim liberado</h3></div>
    <p className="mt-2 whitespace-pre-wrap text-sm">{notice.message}</p>
    <Link className="mt-3 inline-flex font-semibold text-blue-700 underline dark:text-blue-300" to={role === 'student' ? '/student/report-card' : '/guardian/report-card'}>Acessar boletim</Link>
  </article>)}</>;
}
