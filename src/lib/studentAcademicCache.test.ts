// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  clearGuardianAcademicCache,
  hydrateGuardianAcademicCache,
  subscribeToGuardianAcademicCache,
  hydrateStudentAcademicCache,
  subscribeToStudentAcademicCache,
} from './studentAcademicCache';

describe('student academic session cache', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('restores the report card after a full page refresh', () => {
    const firstClient = new QueryClient();
    const stopListening = subscribeToStudentAcademicCache(
      firstClient,
      'profile-1',
      'institution-1',
    );
    const reportCard = {
      studentId: 'student-1',
      subjects: [{ subjectName: 'Matemática' }],
    };

    firstClient.setQueryData(
      ['academic-closing', 'report-card', 'institution-1', 'student-1'],
      reportCard,
    );
    stopListening();

    const refreshedClient = new QueryClient();
    hydrateStudentAcademicCache(
      refreshedClient,
      'profile-1',
      'institution-1',
    );

    expect(
      refreshedClient.getQueryData([
        'academic-closing',
        'report-card',
        'institution-1',
        'student-1',
      ]),
    ).toEqual(reportCard);
  });
});

describe('guardian academic session cache', () => {
  beforeEach(() => sessionStorage.clear());

  it('restores only linked dependents for the same profile and institution and revalidates', () => {
    const client = new QueryClient();
    const stop = subscribeToGuardianAcademicCache(client, 'guardian-1', 'school-1');
    const context = ['guardian-academic-contexts', 'guardian-1', 'school-1'];
    const grades = ['grades', 'student-summary', 'school-1', 'student-1'];
    const report = ['academic-closing', 'guardian-report-cards', 'school-1', 'student-1'];
    const otherReport = ['academic-closing', 'guardian-report-cards', 'school-1', 'student-1', 'student-2'];
    const other = ['grades', 'student-summary', 'school-1', 'student-2'];
    client.setQueryData(context, { students: [{ student: { student: { id: 'student-1' } } }] });
    client.setQueryData(grades, ['Math'], { updatedAt: Date.now() - 90_000 });
    client.setQueryData(report, [{ studentId: 'student-1' }], { updatedAt: Date.now() - 90_000 });
    client.setQueryData(otherReport, [{ studentId: 'student-2' }]);
    client.setQueryData(other, ['Private']);
    stop();

    const restored = new QueryClient();
    hydrateGuardianAcademicCache(restored, 'guardian-2', 'school-1');
    hydrateGuardianAcademicCache(restored, 'guardian-1', 'school-2');
    expect(restored.getQueryData(grades)).toBeUndefined();
    hydrateGuardianAcademicCache(restored, 'guardian-1', 'school-1');
    expect(restored.getQueryData(grades)).toEqual(['Math']);
    expect(restored.getQueryData(report)).toEqual([{ studentId: 'student-1' }]);
    expect(restored.getQueryData(otherReport)).toBeUndefined();
    expect(restored.getQueryState(report)?.isInvalidated).toBe(true);
    expect(restored.getQueryData(other)).toBeUndefined();
    expect(restored.getQueryState(grades)?.isInvalidated).toBe(true);
    clearGuardianAcademicCache();
    const afterLogout = new QueryClient();
    hydrateGuardianAcademicCache(afterLogout, 'guardian-1', 'school-1');
    expect(afterLogout.getQueryData(grades)).toBeUndefined();
  });
});
