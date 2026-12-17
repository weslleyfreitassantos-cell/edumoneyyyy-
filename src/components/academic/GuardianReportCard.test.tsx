// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import GuardianReportCard from './GuardianReportCard';
import StudentReportCard from './StudentReportCard';

const query = vi.hoisted(() => vi.fn());
vi.mock('@tanstack/react-query', () => ({ useQuery: query }));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'guardian' } }) }));

describe('boletins liberados', () => {
  it('não consulta um dependente fora dos vínculos', () => {
    query.mockReturnValue({ data: [], fetchStatus: 'idle' });
    render(<GuardianReportCard institutionId="inst" studentIds={['a']} selectedStudentId="b" />);
    expect(query.mock.lastCall?.[0].enabled).toBe(false);
    expect(screen.getByText('Nenhum boletim liberado no momento.')).toBeDefined();
  });

  it('aluno vê download apenas quando há uma liberação', () => {
    query.mockReturnValue({ data: [{ id: 'r', snapshot: { studentName: 'Aluno', yearName: '2026', rows: [] } }], fetchStatus: 'idle' });
    render(<StudentReportCard institutionId="inst" studentId="a" />);
    expect(query.mock.lastCall?.[0].queryKey).toContain('a');
    expect(screen.getByRole('button', { name: /Baixar boletim PDF/i })).toBeDefined();
  });
});
