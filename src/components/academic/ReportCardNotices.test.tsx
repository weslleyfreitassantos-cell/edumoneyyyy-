// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import ReportCardNotices from './ReportCardNotices';
import { downloadReportCard, getReleasedReportCardSnapshot } from '../../services/reportCardReleaseService';

vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'p' } }) }));
vi.mock('@tanstack/react-query', () => ({ useQuery: () => ({ data: [{ id: 'r', message: 'Mensagem da escola' }] }) }));
vi.mock('../../services/reportCardReleaseService', () => ({
  listReportCardNotices: vi.fn(), getReleasedReportCardSnapshot: vi.fn(), downloadReportCard: vi.fn(),
}));

it('baixa o PDF autorizado diretamente pelo aviso', async () => {
  const snapshot = { studentName: 'Aluno', yearName: '2026', rows: [] };
  vi.mocked(getReleasedReportCardSnapshot).mockResolvedValue(snapshot);
  render(<ReportCardNotices />);
  fireEvent.click(screen.getByRole('button', { name: 'Baixar boletim PDF' }));
  await waitFor(() => expect(downloadReportCard).toHaveBeenCalledWith(snapshot));
  expect(getReleasedReportCardSnapshot).toHaveBeenCalledWith('r');
});
