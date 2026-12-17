import { ReleasedReportCards } from './ReleasedReportCards';

interface GuardianReportCardProps {
  institutionId: string | undefined;
  studentIds: string[];
  selectedStudentId: string | undefined;
  studentName?: string;
  className?: string;
}

export default function GuardianReportCard({ institutionId, studentIds, selectedStudentId }: GuardianReportCardProps) {
  const authorizedStudent = selectedStudentId && studentIds.includes(selectedStudentId) ? selectedStudentId : undefined;
  return <ReleasedReportCards institutionId={institutionId} studentId={authorizedStudent} />;
}
