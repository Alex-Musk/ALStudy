import { describe, it, expect } from 'vitest';
import { createInitialAppData } from '../client/src/lib/defaults';
import { AppDataSchema } from '../client/src/lib/schema';
import {
  activeCourses,
  credits,
  moveItem,
  pool,
  setGradebookVisibility,
  syncGradedTerms,
  isLocked,
  inGradebook,
  withProgram,
} from '../client/src/lib/curriculum';

describe('Curriculum', () => {
  it('imports the 52-course catalog once, preserving marks and keeping alternatives out of GPA', () => {
    const old = createInitialAppData();
    old.courses[0].components[0].score = 8.75;
    const imported = withProgram(old);
    const restored = AppDataSchema.parse(JSON.parse(JSON.stringify(imported)));
    expect(withProgram(restored)).toEqual(imported);
    expect(restored.courses[0].components).toEqual(old.courses[0].components);
    expect(new Set(restored.courses.map((c) => c.code)).size).toBe(52);
    expect(
      restored.semesters.map((s) =>
        credits(restored.courses.filter((c) => c.recommendedTerm === s.order)),
      ),
    ).toEqual([18, 20, 19, 20, 18, 9, 48, 30]);
    expect(activeCourses(restored).map((c) => c.code)).toEqual([
      'CE006',
      'IT001',
      'MA003',
      'MA006',
      'SS006',
    ]);
  });
  it('keeps a group together, blocks a different specialization across terms and allows switching before starting', () => {
    const original = withProgram(createInitialAppData());
    const soc = { kind: 'major', id: 'soc' } as const;
    const cmos = { kind: 'major', id: 'cmos' } as const;
    const first = moveItem(original, soc, { kind: 'term', id: 'program-7' });
    expect(credits(first.courses.filter((c) => c.semesterId === 'program-7'))).toBe(16);
    expect(() => moveItem(first, cmos, { kind: 'term', id: 'program-6' })).toThrow('một chuyên ngành');
    const moved = moveItem(
      first,
      { kind: 'course', id: 'catalog-ce337' },
      { kind: 'term', id: 'program-6' },
    );
    expect(
      moved.courses.filter((c) => c.majorId === 'soc').every((c) => c.semesterId === 'program-6'),
    ).toBe(true);
    const free = moveItem(moved, soc, { kind: 'pool', id: pool });
    expect(
      moveItem(free, cmos, { kind: 'term', id: 'program-7' }).courses.filter(
        (c) => c.majorId === 'cmos' && c.semesterId === 'program-7',
      ),
    ).toHaveLength(3);
  });
  it('allows a pinned semester to be rearranged and unpinned without affecting GPA', () => {
    const data = withProgram(createInitialAppData());
    const ready = setGradebookVisibility(data, 'program-2', true);
    expect(inGradebook(ready.semesters[1])).toBe(true);
    expect(isLocked(ready.semesters[1])).toBe(false);
    expect(activeCourses(ready)).toEqual([]);
    const moved = moveItem(
      ready,
      { kind: 'course', id: 'catalog-ce126' },
      { kind: 'term', id: 'program-3' },
    );
    const back = setGradebookVisibility(moved, 'program-2', false);
    expect(back.semesters[1].stage).toBe('planned');
    expect(back.courses.find((c) => c.code === 'CE126')?.semesterId).toBe('program-3');
  });
  it('migrates previously pinned semesters without marks and recognizes zero sub-scores', () => {
    const data = withProgram(createInitialAppData());
    data.schemaVersion = 1;
    data.semesters[0].stage = 'studying';
    data.semesters[1].stage = 'studying';
    data.courses[0].components[0].subComponents = [{ id: 'sub', name: 'Test', score: 0, weight: 1 }];
    const migrated = withProgram(data);
    expect(migrated.semesters[0].stage).toBe('studying');
    expect(migrated.semesters[1].stage).toBe('ready');
    expect(() => setGradebookVisibility(migrated, migrated.semesters[0].id, false)).toThrow(
      'đã có điểm',
    );
  });
  it('locks the whole roster only on first grade and keeps it locked after corrections', () => {
    const plan = withProgram(createInitialAppData());
    const ready = setGradebookVisibility(
      moveItem(plan, { kind: 'major', id: 'soc' }, { kind: 'term', id: 'program-7' }),
      'program-7',
      true,
    );
    const component = ready.courses.find((c) => c.code === 'CE337')!.components[0];
    component.score = 0;
    const next = syncGradedTerms(ready);
    expect(activeCourses(next)).toHaveLength(5);
    expect(() => setGradebookVisibility(next, 'program-7', false)).toThrow('đã có điểm');
    component.score = null;
    expect(isLocked(withProgram(AppDataSchema.parse(next)).semesters[6])).toBe(true);
    expect(() =>
      moveItem(next, { kind: 'course', id: 'catalog-ce337' }, { kind: 'pool', id: pool }),
    ).toThrow('đang học');
    expect(() =>
      moveItem(next, { kind: 'course', id: 'catalog-ce336' }, { kind: 'term', id: 'program-7' }),
    ).toThrow('đang học');
    expect(() =>
      moveItem(next, { kind: 'course', id: 'catalog-ce336' }, { kind: 'major', id: 'soc' }),
    ).toThrow('tổ hợp');
  });
});
