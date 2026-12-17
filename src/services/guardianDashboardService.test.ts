import { describe, expect, it, vi } from 'vitest';
import { supabase } from '../lib/supabaseClient';
import { guardianDashboardService } from './guardianDashboardService';
import { studentDashboardService } from './studentDashboardService';

vi.mock('../lib/supabaseClient', () => ({ supabase: { from: vi.fn() } }));
vi.mock('./studentDashboardService', () => ({
  studentDashboardService: {
    getAcademicContextByStudentId: vi.fn(),
    getDashboardByStudentId: vi.fn(),
  },
}));

describe('guardian academic contexts', () => {
  it('loads only linked students in the institution without fetching their full dashboards', async () => {
    const query = {
      select: vi.fn(),
      eq: vi.fn(),
      order: vi.fn(),
      abortSignal: vi.fn(async () => ({
        error: null,
        data: [
          { id: 'link-a', student_id: 'a', relationship: 'Mãe', is_primary: true, students: { id: 'a', institution_id: 'school-a' } },
          { id: 'link-b', student_id: 'b', relationship: 'Mãe', is_primary: false, students: { id: 'b', institution_id: 'school-b' } },
        ],
      })),
    };
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.order.mockReturnValue(query);
    vi.mocked(supabase.from).mockReturnValue(query as never);
    vi.mocked(studentDashboardService.getAcademicContextByStudentId).mockResolvedValue({} as never);
    const result = await guardianDashboardService.getAcademicContexts('guardian', 'school-a');
    expect(result.students).toHaveLength(1);
    expect(studentDashboardService.getAcademicContextByStudentId).toHaveBeenCalledTimes(1);
    expect(studentDashboardService.getAcademicContextByStudentId).toHaveBeenCalledWith('a', 'school-a', expect.any(AbortSignal));
    expect(studentDashboardService.getDashboardByStudentId).not.toHaveBeenCalled();
  });
});
