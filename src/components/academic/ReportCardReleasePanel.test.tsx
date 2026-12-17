// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ReportCardReleasePanel from './ReportCardReleasePanel';
import { previewReportCard, releaseReportCard } from '../../services/reportCardReleaseService';

vi.mock('../../services/reportCardReleaseService', () => ({
  DEFAULT_REPORT_CARD_MESSAGE: 'Seu boletim foi liberado.',
  previewReportCard: vi.fn(), releaseReportCard: vi.fn(),
}));

describe('liberação pela escola', () => {
  it('exige revisão e envia a mensagem personalizada', async () => {
    vi.mocked(previewReportCard).mockResolvedValue({ revision: 'rev', snapshot: {
      studentName: 'Aluno', yearName: '2026', rows: [{ subject: 'Matemática', term: '1º', grade: 80, attendance: 95, status: 'APPROVED', closed: true }],
    } });
    vi.mocked(releaseReportCard).mockResolvedValue();
    render(<ReportCardReleasePanel institutionId="i" studentId="s" years={[{ id: 'y', name: '2026' }]} />);
    expect(screen.queryByRole('button', { name: 'Liberar boletim' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Revisar boletim' }));
    await screen.findByText(/Matemática/);
    fireEvent.change(screen.getByLabelText('Mensagem do aviso'), { target: { value: 'Aviso da escola' } });
    fireEvent.click(screen.getByRole('button', { name: 'Liberar boletim' }));
    await waitFor(() => expect(releaseReportCard).toHaveBeenCalledWith('i', 's', 'y', 'rev', 'Aviso da escola'));
  });
});
