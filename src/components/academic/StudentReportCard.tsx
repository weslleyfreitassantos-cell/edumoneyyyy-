import { ReleasedReportCards } from './ReleasedReportCards';

interface StudentReportCardProps {
  institutionId: string | undefined;
  studentId: string | undefined;
  studentName?: string;
  className?: string;
}

export default function StudentReportCard({ institutionId, studentId }: StudentReportCardProps) {
  return <ReleasedReportCards institutionId={institutionId} studentId={studentId} />;
}
