import { supabase } from '../lib/supabaseClient';

export interface ReleaseSnapshot {
  studentName: string;
  yearName: string;
  rows: { subject: string; term: string; grade: number | null; attendance: number | null; status: string; closed: boolean }[];
}

export interface ReportCardRelease {
  id: string;
  institution_id: string;
  student_id: string;
  academic_year_id: string;
  snapshot: ReleaseSnapshot;
  message: string;
  released_at: string;
}

export interface ReleasePreview { snapshot: ReleaseSnapshot; revision: string }

export const DEFAULT_REPORT_CARD_MESSAGE = 'Seu boletim foi liberado. Acesse para baixar o PDF.';

export async function previewReportCard(institution: string, student: string, year: string): Promise<ReleasePreview> {
  const { data, error } = await supabase.rpc('preview_report_card_release', {
    p_institution: institution, p_student: student, p_year: year,
  });
  if (error) throw error;
  return data as ReleasePreview;
}

export async function releaseReportCard(institution: string, student: string, year: string, revision: string, message: string): Promise<void> {
  const { error } = await supabase.rpc('release_report_card', {
    p_institution: institution, p_student: student, p_year: year, p_revision: revision, p_message: message,
  });
  if (error) throw error;
}

export async function listReportCardReleases(institution?: string, student?: string): Promise<ReportCardRelease[]> {
  let query = supabase.from('report_card_releases').select('id,institution_id,student_id,academic_year_id,snapshot,message,released_at').eq('active', true);
  if (institution) query = query.eq('institution_id', institution);
  if (student) query = query.eq('student_id', student);
  const { data, error } = await query.order('released_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as ReportCardRelease[];
}

export async function listReportCardNotices(): Promise<Pick<ReportCardRelease, 'id' | 'message' | 'released_at'>[]> {
  const { data, error } = await supabase.from('report_card_releases')
    .select('id,message,released_at').eq('active', true).order('released_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function getReleasedReportCardSnapshot(id: string): Promise<ReleaseSnapshot> {
  const { data, error } = await supabase.from('report_card_releases')
    .select('snapshot').eq('id', id).eq('active', true).single();
  if (error || !data) throw error ?? new Error('Boletim indisponível.');
  return data.snapshot as ReleaseSnapshot;
}

export async function downloadReportCard(snapshot: ReleaseSnapshot): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF();
  let y = 20;
  const line = (text: string) => {
    for (const part of pdf.splitTextToSize(text, 170) as string[]) {
      if (y > 275) { pdf.addPage(); y = 20; }
      pdf.text(part, 20, y);
      y += 7;
    }
  };
  pdf.setFontSize(16);
  line('Boletim escolar');
  pdf.setFontSize(11);
  line(`${snapshot.studentName} | ${snapshot.yearName}`);
  y += 5;
  const statuses: Record<string, string> = { APPROVED: 'Aprovado', FAILED_BY_GRADE: 'Reprovado por nota', FAILED_BY_ATTENDANCE: 'Reprovado por frequência', FAILED_BY_GRADE_AND_ATTENDANCE: 'Reprovado por nota e frequência', PENDING: 'Pendente' };
  for (const row of snapshot.rows) {
    line(`${row.term} - ${row.subject}`);
    line(`Nota: ${row.grade === null ? '-' : `${row.grade}%`} | Frequência: ${row.attendance === null ? '-' : `${row.attendance}%`} | ${statuses[row.status] ?? row.status}`);
    y += 3;
  }
  pdf.save(`boletim-${snapshot.yearName.replace(/[^a-zA-Z0-9-]/g, '-')}.pdf`);
}
