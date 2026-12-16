import { describe, it, expect } from 'vitest';
import { createInitialAppData } from '../client/src/lib/defaults';
import { AppDataSchema } from '../client/src/lib/schema';
import {
  activeCourses,
  credits,
  moveItem,
  pool,
  startTerm,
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
  it('locks the full roster after starting and rejects adding, moving or regrouping its courses', () => {
    const plan = withProgram(createInitialAppData());
    const next = startTerm(
      moveItem(plan, { kind: 'major', id: 'soc' }, { kind: 'term', id: 'program-7' }),
      'program-7',
    );
    expect(activeCourses(next)).toHaveLength(10);
    expect(() =>
      moveItem(next, { kind: 'course', id: 'catalog-ce337' }, { kind: 'pool', id: pool }),
    ).toThrow('đang học');
    expect(() =>
      moveItem(next, { kind: 'course', id: 'catalog-ce336' }, { kind: 'term', id: 'program-7' }),
    ).toThrow('đang học');
    expect(() =>
      moveItem(next, { kind: 'course', id: 'catalog-ce336' }, { kind: 'major', id: 'soc' }),
    ).toThrow('tổ hợp');
    expect(() => startTerm(plan, 'program-8')).toThrow('xếp môn');
  });
});
