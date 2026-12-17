// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { useGuardianAcademicPrefetch } from './useGuardianDashboard';

vi.mock('../services/guardianDashboardService', () => ({ guardianDashboardService: {} }));
vi.mock('../services/gradeService', () => ({ gradeService: {
  getStudentGradeSummary: vi.fn(async (_institution: string, id: string) => ({ id })),
} }));
vi.mock('../services/reportCardService', () => ({ reportCardService: {
  getGuardianReportCards: vi.fn(async (_institution: string, ids: string[]) => ids.map((studentId) => ({ studentId }))),
} }));

it('prefetches separate grades and reports for both authorized dependents', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  renderHook(() => useGuardianAcademicPrefetch('school', ['one', 'two']), { wrapper });
  await waitFor(() => {
    for (const id of ['one', 'two']) {
      expect(client.getQueryData(['grades', 'student-summary', 'school', id])).toEqual({ id });
      expect(client.getQueryData(['academic-closing', 'guardian-report-cards', 'school', id])).toEqual([{ studentId: id }]);
    }
  });
});
