import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import request from 'supertest';
import {
  calculateCourseScore,
  calculateTargetScore,
  calculateSemesterGpa,
  calculateCumulativeGpa,
  formatCompactWeights,
  suggestGradeCombinationsForIncompleteCourses,
  allocateCourseTargetsForSemester,
} from '../client/src/lib/gradeCalculator';
import { DEFAULT_SETTINGS } from '../client/src/lib/defaults';
import { Course, ScoreComponent } from '../client/src/types';
import { JsonStorage } from '../server/src/storage/jsonStorage';
import { createApp } from '../server/src/app';

function makeComponents(
  qt: number | null,
  gk: number | null,
  ck: number | null,
  weights: [number, number, number] = [2, 2, 6]
): ScoreComponent[] {
  return [
    { id: 'c1', name: 'Quá trình', shortLabel: 'QT', type: 'process', weight: weights[0], score: qt },
    { id: 'c2', name: 'Giữa kỳ', shortLabel: 'GK', type: 'midterm', weight: weights[1], score: gk },
    { id: 'c3', name: 'Cuối kỳ', shortLabel: 'CK', type: 'final', weight: weights[2], score: ck },
  ];
}

describe('UIT GPA Manager — Kiểm thử bắt buộc (Unit & Integration Tests)', () => {
  // 1. Quá trình 9, giữa kỳ 7, cuối kỳ 8, trọng số 20/20/60 (hoặc 2-2-6) → tổng kết 8.0
  it('Test 1: Quá trình 9, giữa kỳ 7, cuối kỳ 8, trọng số 20/20/60 (và 2-2-6) -> tổng kết 8.0', () => {
    const res100 = calculateCourseScore(makeComponents(9, 7, 8, [20, 20, 60]), 100);
    expect(res100.isValidWeight).toBe(true);
    expect(res100.status).toBe('completed');
    expect(res100.finalScore10).toBeCloseTo(8.0, 6);

    const res10 = calculateCourseScore(makeComponents(9, 7, 8, [2, 2, 6]), 10);
    expect(res10.isValidWeight).toBe(true);
    expect(res10.status).toBe('completed');
    expect(res10.finalScore10).toBeCloseTo(8.0, 6);
    expect(formatCompactWeights(makeComponents(9, 7, 8, [2, 2, 6]), 10)).toBe('2-2-6');
    expect(formatCompactWeights(makeComponents(9, 7, 8, [1, 3, 6]), 10)).toBe('1-3-6');
  });

  // 2. Quá trình 9, giữa kỳ 7, cuối kỳ trống, mục tiêu 8.0 → yêu cầu cuối kỳ 8.0
  it('Test 2: Quá trình 9, giữa kỳ 7, cuối kỳ trống, mục tiêu 8.0 -> yêu cầu cuối kỳ 8.0', () => {
    const targetRes = calculateTargetScore({
      components: makeComponents(9, 7, null, [2, 2, 6]),
      targetScore10: 8.0,
      weightScale: 10,
    });
    expect(targetRes.isValid).toBe(true);
    expect(targetRes.isFeasible).toBe(true);
    expect(targetRes.requiredScore).not.toBeNull();
    expect(targetRes.requiredScore!).toBeCloseTo(8.0, 6);
  });

  // 3. Quá trình 10, giữa kỳ 5, cuối kỳ trống, mục tiêu 8.0 → yêu cầu cuối kỳ 8.3333...
  it('Test 3: Quá trình 10, giữa kỳ 5, cuối kỳ trống, mục tiêu 8.0 -> yêu cầu cuối kỳ 8.3333...', () => {
    const targetRes = calculateTargetScore({
      components: makeComponents(10, 5, null, [20, 20, 60]),
      targetScore10: 8.0,
      weightScale: 100,
    });
    expect(targetRes.isValid).toBe(true);
    expect(targetRes.isFeasible).toBe(true);
    expect(targetRes.requiredScore).not.toBeNull();
    expect(targetRes.requiredScore!).toBeCloseTo(8.3333333, 5);
  });

  // 4. Tổng trọng số khác 100% (hoặc khác thang chuẩn 10, ví dụ 2-2-2-6 = 12) → báo lỗi
  it('Test 4: Tổng trọng số khác thang chuẩn (khác 100% hoặc 2-2-2-6 = 12 != 10) -> báo lỗi và không tính điểm chính thức', () => {
    const invalid100 = calculateCourseScore(makeComponents(9, 8, 8, [20, 20, 50]), 100);
    expect(invalid100.isValidWeight).toBe(false);
    expect(invalid100.finalScore10).toBeNull();
    expect(invalid100.weightError).toBeDefined();

    const invalid10 = calculateCourseScore(
      [
        { id: '1', name: 'QT', type: 'process', weight: 2, score: 8 },
        { id: '2', name: 'BT', type: 'assignment', weight: 2, score: 8 },
        { id: '3', name: 'GK', type: 'midterm', weight: 2, score: 8 },
        { id: '4', name: 'CK', type: 'final', weight: 6, score: 8 },
      ],
      10
    );
    expect(invalid10.isValidWeight).toBe(false);
    expect(invalid10.totalWeight).toBe(12);
    expect(invalid10.finalScore10).toBeNull();
    expect(invalid10.weightError).toContain('12');
  });

  // 5. Điểm nhập ngoài 0–10 → báo lỗi
  it('Test 5: Điểm nhập ngoài 0-10 -> báo lỗi', () => {
    const over10 = calculateCourseScore(makeComponents(11, 7, 8, [2, 2, 6]), 10);
    expect(over10.scoreError).toBeDefined();
    expect(over10.finalScore10).toBeNull();

    const negative = calculateTargetScore({
      components: makeComponents(-1, 7, null, [2, 2, 6]),
      targetScore10: 8.0,
      weightScale: 10,
    });
    expect(negative.isValid).toBe(false);
    expect(negative.error).toBeDefined();
  });

  // 6. Tất cả điểm còn lại bằng 10 nhưng vẫn không đạt mục tiêu → cảnh báo không khả thi
  it('Test 6: Tất cả điểm còn lại bằng 10 nhưng vẫn không đạt mục tiêu -> cảnh báo không khả thi', () => {
    const infeasible = calculateTargetScore({
      components: makeComponents(2, 2, null, [2, 2, 6]),
      targetScore10: 8.5,
      weightScale: 10,
    });
    expect(infeasible.isValid).toBe(true);
    expect(infeasible.isFeasible).toBe(false);
    expect(infeasible.maxPossibleScore10).toBeCloseTo(6.8, 5);
    expect(infeasible.message).toContain('Không khả thi');
  });

  // 7. Môn 0 tín chỉ không ảnh hưởng GPA
  it('Test 7: Môn 0 tín chỉ (ví dụ GDQP ME001) không làm thay đổi GPA', () => {
    const courses: Course[] = [
      {
        id: 'c-it001',
        semesterId: 's1',
        code: 'IT001',
        name: 'Nhập môn lập trình',
        credits: 4,
        includeInGpa: true,
        weightScale: 10,
        components: makeComponents(9, 9, 9, [2, 2, 6]), // 9.0 -> 4.0
      },
      {
        id: 'c-me001',
        semesterId: 's1',
        code: 'ME001',
        name: 'Giáo dục quốc phòng',
        credits: 0,
        includeInGpa: true,
        weightScale: 10,
        components: makeComponents(5, 5, 5, [2, 2, 6]), // 5.0 -> 2.0 nhưng 0 tín chỉ
      },
    ];

    const summary = calculateSemesterGpa(courses, DEFAULT_SETTINGS);
    expect(summary.actualGpa).toBeCloseTo(4.0, 6);
    expect(summary.eligibleGpaCredits).toBe(4);
  });

  // 8. Môn chưa hoàn thành không ảnh hưởng GPA thực tế
  it('Test 8: Môn chưa hoàn thành tuyệt đối không tự tính thành 0 và không ảnh hưởng GPA thực tế', () => {
    const courses: Course[] = [
      {
        id: 'c-done',
        semesterId: 's1',
        code: 'MA006',
        name: 'Giải tích',
        credits: 4,
        includeInGpa: true,
        weightScale: 10,
        components: makeComponents(8, 8, 8, [2, 2, 6]), // 8.0 -> 3.5
      },
      {
        id: 'c-incomplete',
        semesterId: 's1',
        code: 'ENG01',
        name: 'Anh văn 1',
        credits: 4,
        includeInGpa: true,
        weightScale: 10,
        components: makeComponents(9, 8, null, [2, 2, 6]),
      },
      {
        id: 'c-empty',
        semesterId: 's1',
        code: 'SS006',
        name: 'Pháp luật đại cương',
        credits: 2,
        includeInGpa: true,
        weightScale: 10,
        components: makeComponents(null, null, null, [2, 2, 6]),
      },
    ];

    const summary = calculateSemesterGpa(courses, DEFAULT_SETTINGS);
    expect(summary.actualGpa).toBeCloseTo(3.5, 6);
    expect(summary.eligibleGpaCredits).toBe(4);
    expect(summary.totalRegisteredCredits).toBe(10);
  });

  // 9. GPA học kỳ và tích lũy tính đúng trọng số tín chỉ
  it('Test 9: GPA học kỳ và tích lũy tính đúng trọng số tín chỉ', () => {
    const courses: Course[] = [
      {
        id: 'c1',
        semesterId: 's1',
        code: 'IT001',
        name: 'Nhập môn lập trình',
        credits: 4,
        includeInGpa: true,
        weightScale: 10,
        components: makeComponents(9, 9, 9, [2, 2, 6]),
      },
      {
        id: 'c2',
        semesterId: 's1',
        code: 'SS006',
        name: 'Pháp luật đại cương',
        credits: 2,
        includeInGpa: true,
        weightScale: 10,
        components: makeComponents(7.5, 7.5, 7.5, [2, 2, 6]),
      },
      {
        id: 'c3',
        semesterId: 's2',
        code: 'MA003',
        name: 'Đại số tuyến tính',
        credits: 3,
        includeInGpa: true,
        weightScale: 10,
        components: makeComponents(8.5, 8.5, 8.5, [2, 2, 6]),
      },
    ];

    const hk1Gpa = calculateSemesterGpa(
      courses.filter((c) => c.semesterId === 's1'),
      DEFAULT_SETTINGS
    );
    expect(hk1Gpa.actualGpa).toBeCloseTo(22 / 6, 6);

    const cumGpa = calculateCumulativeGpa(
      courses,
      [
        { id: 's1', name: 'HK1', academicYear: '2024-2025', order: 1 },
        { id: 's2', name: 'HK2', academicYear: '2024-2025', order: 2 },
      ],
      DEFAULT_SETTINGS
    );
    expect(cumGpa.actualGpa).toBeCloseTo(32.5 / 9, 6);
    expect(cumGpa.eligibleGpaCredits).toBe(9);
  });

  // Kiểm thử bổ sung: Chế độ khóa điểm giả định (Mode 2) & Mô phỏng (Mode 3) & Gợi ý tổ hợp điểm
  it('Test bổ sung: Chế độ 2 (Khóa điểm giả định) và Chế độ 3 (Mô phỏng kịch bản)', () => {
    // QT = 9 (trọng số 2), GK = chưa nhập (trọng số 2), CK = chưa nhập (trọng số 6)
    // Khóa GK = 7.0 -> CK cần đạt 8.0 để tổng kết = 8.0
    const resLocked = calculateTargetScore({
      components: makeComponents(9, null, null, [2, 2, 6]),
      targetScore10: 8.0,
      weightScale: 10,
      lockedScores: { c2: 7.0 },
      simulatedScores: { c2: 8.0, c3: 8.5 },
    });
    expect(resLocked.isValid).toBe(true);
    expect(resLocked.requiredByComponent['c2']).toBeCloseTo(7.0, 6);
    expect(resLocked.requiredByComponent['c3']).toBeCloseTo(8.0, 6);
    expect(resLocked.simulatedFinalScore10).toBeCloseTo((9 * 2 + 8 * 2 + 8.5 * 6) / 10, 6);

    // Gợi ý tổ hợp điểm cho các môn có tín chỉ khác nhau
    const combos = suggestGradeCombinationsForIncompleteCourses(
      [
        {
          id: '1',
          semesterId: 's1',
          code: 'IT001',
          name: 'Nhập môn lập trình',
          credits: 4,
          includeInGpa: true,
          weightScale: 10,
          components: makeComponents(null, null, null),
        },
        {
          id: '2',
          semesterId: 's1',
          code: 'CE006',
          name: 'Giới thiệu ngành',
          credits: 1,
          includeInGpa: true,
          weightScale: 10,
          components: makeComponents(null, null, null),
        },
      ],
      3.5,
      DEFAULT_SETTINGS
    );
    expect(combos.length).toBeGreaterThanOrEqual(2);
    expect(combos[0].resultingGpa).toBeGreaterThanOrEqual(3.5);
  });

  // Kiểm thử bổ sung: Phân bổ mục tiêu GPA học kỳ cho từng môn + tính GPA hệ 10
  it('Test bổ sung 2: Tự động phân bổ mục tiêu từng môn từ GPA học kỳ & tính GPA hệ 10', () => {
    const semCourses: Course[] = [
      {
        id: 'ce006',
        semesterId: 's1',
        code: 'CE006',
        name: 'Giới thiệu ngành TKVM',
        credits: 1,
        includeInGpa: true,
        weightScale: 10,
        components: [
          { id: 'ce-qt', name: 'Quá trình', shortLabel: 'QT', type: 'process', weight: 5, score: 9.0 },
          { id: 'ce-ck', name: 'Cuối kỳ', shortLabel: 'CK', type: 'final', weight: 5, score: null },
        ],
      },
      {
        id: 'it001',
        semesterId: 's1',
        code: 'IT001',
        name: 'Nhập môn lập trình',
        credits: 4,
        includeInGpa: true,
        weightScale: 10,
        components: [
          { id: 'it-qt', name: 'Quá trình', shortLabel: 'QT', type: 'process', weight: 2, score: 8.5 },
          { id: 'it-th', name: 'Thực hành', shortLabel: 'TH', type: 'lab', weight: 4, score: null },
          { id: 'it-ck', name: 'Cuối kỳ', shortLabel: 'CK', type: 'final', weight: 4, score: null },
        ],
      },
      {
        id: 'ss006',
        semesterId: 's1',
        code: 'SS006',
        name: 'Pháp luật đại cương',
        credits: 2,
        includeInGpa: true,
        weightScale: 10,
        components: [
          { id: 'ss-qt', name: 'Quá trình', shortLabel: 'QT', type: 'process', weight: 2, score: null },
          { id: 'ss-gk', name: 'Giữa kỳ', shortLabel: 'GK', type: 'midterm', weight: 3, score: 4.0 },
          { id: 'ss-ck', name: 'Cuối kỳ', shortLabel: 'CK', type: 'final', weight: 5, score: null },
        ],
      },
      {
        id: 'ma003',
        semesterId: 's1',
        code: 'MA003',
        name: 'Đại số tuyến tính',
        credits: 3,
        includeInGpa: true,
        weightScale: 10,
        components: makeComponents(8.0, 8.0, 8.0, [2, 2, 6]), // Hoàn thành: 8.0 -> 3.5
      },
    ];

    // Kiểm tra GPA thực tế hệ 4 và hệ 10 cho môn đã hoàn thành (MA003)
    const semSummary = calculateSemesterGpa(semCourses, DEFAULT_SETTINGS);
    expect(semSummary.actualGpa).toBeCloseTo(3.5, 6);
    expect(semSummary.actualGpa10).toBeCloseTo(8.0, 6);

    // Đặt mục tiêu học kỳ 3.60 -> hệ thống phân bổ tự động và trả về điểm thành phần cần đạt
    const alloc = allocateCourseTargetsForSemester(semCourses, 3.6, DEFAULT_SETTINGS);
    expect(alloc.isFeasible).toBe(true);
    expect(alloc.achievableGpa4!).toBeGreaterThanOrEqual(3.6 - 1e-6);
    expect(alloc.achievableGpa10).not.toBeNull();

    const ceAlloc = alloc.allocations.find((a) => a.courseId === 'ce006')!;
    const itAlloc = alloc.allocations.find((a) => a.courseId === 'it001')!;
    expect(ceAlloc.requiredComponentScores['ce-ck']).toBeDefined();
    expect(itAlloc.requiredComponentScores['it-th']).toBeCloseTo(
      itAlloc.requiredComponentScores['it-ck'],
      6
    );
  });

  // 9.2 Khóa mục tiêu môn học (isTargetLocked) và tự động cân đối các môn chưa khóa
  it('Test 9.2: Khóa mục tiêu môn IT001 ở mức 4.0 (isTargetLocked = true) -> CE006 tự động giảm tải mà vẫn đạt mục tiêu học kỳ', () => {
    const semCourses: Course[] = [
      {
        id: 'c1',
        semesterId: 's1',
        code: 'IT001',
        name: 'Nhập môn lập trình',
        credits: 4,
        includeInGpa: true,
        weightScale: 10,
        components: [
          { id: 'c1-qt', name: 'QT', type: 'process', weight: 2, score: 9 },
          { id: 'c1-gk', name: 'GK', type: 'midterm', weight: 2, score: null },
          { id: 'c1-ck', name: 'CK', type: 'final', weight: 6, score: null },
        ],
        targetGrade4: 4.0,
        targetScore10: 9.0,
        isTargetLocked: true, // Môn này được tick khóa
      },
      {
        id: 'c2',
        semesterId: 's1',
        code: 'CE006',
        name: 'Giới thiệu ngành Thiết kế vi mạch',
        credits: 1,
        includeInGpa: true,
        weightScale: 10,
        components: [
          { id: 'c2-qt', name: 'QT', type: 'process', weight: 5, score: 8 },
          { id: 'c2-ck', name: 'CK', type: 'final', weight: 5, score: null },
        ],
        targetGrade4: 3.5,
        targetScore10: 8.0,
        isTargetLocked: false, // Môn này chưa tick -> tự động cân đối
      },
    ];

    // Học kỳ có 5 tín chỉ (4 TC môn IT001 + 1 TC môn CE006).
    // Mục tiêu học kỳ: 3.50.
    // IT001 (4 TC) đã khóa mục tiêu ở 4.0 -> Đóng góp 4 * 4.0 = 16.0 điểm hệ 4.
    // Tổng điểm cần đạt: 3.50 * 5 = 17.5 điểm.
    // Điểm CE006 (1 TC) cần đạt: 17.5 - 16.0 = 1.5 điểm -> CE006 chỉ cần đạt mức 1.5 hoặc 2.0!
    const alloc = allocateCourseTargetsForSemester(semCourses, 3.5, DEFAULT_SETTINGS);
    expect(alloc.isFeasible).toBe(true);

    const itAlloc = alloc.allocations.find((a) => a.courseId === 'c1')!;
    const ceAlloc = alloc.allocations.find((a) => a.courseId === 'c2')!;

    // IT001 giữ nguyên 4.0 vì đã khóa
    expect(itAlloc.targetGrade4).toBe(4.0);
    expect(itAlloc.isLocked).toBe(true);

    // CE006 được giảm tải xuống mức <= 2.50 (thay vì phải gánh 3.50)
    expect(ceAlloc.targetGrade4).toBeLessThanOrEqual(2.5);
    expect(alloc.achievableGpa4!).toBeGreaterThanOrEqual(3.5 - 1e-6);
  });

  // 10. Tắt và khởi động lại server + API luồng thêm môn, nhập điểm, lưu dữ liệu
  describe('Test 10: Lưu trữ bền vững qua khởi động lại server & Kiểm thử API Express', () => {
    let tempDir: string;
    let testDataFile: string;

    beforeEach(async () => {
      tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'uit-gpa-test-'));
      testDataFile = path.join(tempDir, 'data.json');
    });

    afterEach(async () => {
      await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
    });

    it('Dữ liệu đã lưu được khôi phục nguyên vẹn khi khởi tạo lại server mới và từ chối dữ liệu lỗi Zod', async () => {
      const { app: appInstance1 } = createApp(testDataFile);

      // Bước 1: Đọc dữ liệu khởi tạo (7 môn Học kỳ 1 UIT)
      const getRes1 = await request(appInstance1).get('/api/data');
      expect(getRes1.status).toBe(200);
      expect(getRes1.body.courses.length).toBe(7);

      // Bước 2: Thêm môn mới + nhập điểm cho IT001 và lưu qua PUT /api/data
      const updatedPayload = structuredClone(getRes1.body);
      const it001 = updatedPayload.courses.find((c: Course) => c.code === 'IT001');
      it001.components[0].score = 9.0;
      it001.components[1].score = 7.0;
      it001.components[2].score = 8.0;

      const putRes = await request(appInstance1)
        .put('/api/data?backup=true')
        .send(updatedPayload);
      expect(putRes.status).toBe(200);

      // Bước 3: Thử gửi điểm sai ngoài 0-10 (ví dụ score = 15) -> Server phải từ chối bằng Zod (HTTP 400) và không làm hỏng file
      const invalidPayload = structuredClone(updatedPayload);
      invalidPayload.courses[0].components[0].score = 15;
      const badRes = await request(appInstance1).put('/api/data').send(invalidPayload);
      expect(badRes.status).toBe(400);

      // Bước 4: Tắt server cũ, khởi tạo server mới đọc cùng file data.json
      const { app: appInstance2 } = createApp(testDataFile);
      const getRes2 = await request(appInstance2).get('/api/data');
      expect(getRes2.status).toBe(200);
      const persistedIt001 = getRes2.body.courses.find((c: Course) => c.code === 'IT001');
      expect(persistedIt001.components.map((c: ScoreComponent) => c.score)).toEqual([9.0, 7.0, 8.0]);
    });
  });
});
