import {
  AppData,
  AppSettings,
  AcademicClassificationRule,
  ComponentPresetType,
  Course,
  GradeConversionRule,
  ScoreComponent,
  Semester,
} from '../types';

export const COMPONENT_PRESETS: Array<{
  type: ComponentPresetType;
  name: string;
  shortLabel: string;
  defaultWeight: number;
}> = [
  { type: 'process', name: 'Quá trình', shortLabel: 'QT', defaultWeight: 2 },
  { type: 'midterm', name: 'Giữa kỳ', shortLabel: 'GK', defaultWeight: 2 },
  { type: 'final', name: 'Cuối kỳ', shortLabel: 'CK', defaultWeight: 6 },
  { type: 'assignment', name: 'Bài tập', shortLabel: 'BT', defaultWeight: 1 },
  { type: 'quiz', name: 'Quiz', shortLabel: 'QZ', defaultWeight: 1 },
  { type: 'lab', name: 'Thực hành', shortLabel: 'TH', defaultWeight: 2 },
  { type: 'project', name: 'Đồ án', shortLabel: 'ĐA', defaultWeight: 3 },
  { type: 'attendance', name: 'Chuyên cần', shortLabel: 'CC', defaultWeight: 1 },
  { type: 'presentation', name: 'Thuyết trình', shortLabel: 'TT', defaultWeight: 2 },
  { type: 'custom', name: 'Thành phần tùy chỉnh', shortLabel: 'TC', defaultWeight: 1 },
];

export const DEFAULT_CONVERSION_TABLE: GradeConversionRule[] = [
  { id: 'rule-4.0', minScore10: 9.0, maxScore10: 10.0, grade4: 4.0, letterGrade: 'A+', classification: 'Xuất sắc' },
  { id: 'rule-3.5', minScore10: 8.0, maxScore10: 8.9999, grade4: 3.5, letterGrade: 'A', classification: 'Giỏi' },
  { id: 'rule-3.0', minScore10: 7.0, maxScore10: 7.9999, grade4: 3.0, letterGrade: 'B+', classification: 'Khá' },
  { id: 'rule-2.5', minScore10: 6.0, maxScore10: 6.9999, grade4: 2.5, letterGrade: 'B', classification: 'Trung bình khá' },
  { id: 'rule-2.0', minScore10: 5.0, maxScore10: 5.9999, grade4: 2.0, letterGrade: 'C', classification: 'Trung bình' },
  { id: 'rule-1.5', minScore10: 4.0, maxScore10: 4.9999, grade4: 1.5, letterGrade: 'D+', classification: 'Yếu' },
  { id: 'rule-1.0', minScore10: 3.0, maxScore10: 3.9999, grade4: 1.0, letterGrade: 'D', classification: 'Kém' },
  { id: 'rule-0.0', minScore10: 0.0, maxScore10: 2.9999, grade4: 0.0, letterGrade: 'F', classification: 'Không đạt' },
];

export const DEFAULT_CLASSIFICATIONS: AcademicClassificationRule[] = [
  { id: 'cls-xuatsac', minGpa4: 3.6, maxGpa4: 4.0, label: 'Xuất sắc' },
  { id: 'cls-gioi', minGpa4: 3.2, maxGpa4: 3.5999, label: 'Giỏi' },
  { id: 'cls-kha', minGpa4: 2.5, maxGpa4: 3.1999, label: 'Khá' },
  { id: 'cls-tb', minGpa4: 2.0, maxGpa4: 2.4999, label: 'Trung bình' },
  { id: 'cls-yeu', minGpa4: 1.0, maxGpa4: 1.9999, label: 'Yếu' },
  { id: 'cls-kem', minGpa4: 0.0, maxGpa4: 0.9999, label: 'Kém' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  defaultWeightScale: 10,
  roundingBeforeConversion: 'none',
  displayDecimals: 2,
  retakePolicy: 'highest',
  conversionTable: DEFAULT_CONVERSION_TABLE,
  classifications: DEFAULT_CLASSIFICATIONS,
  targetCumulativeGpa: 3.5,
  targetSemesterGpa: 3.5,
  targetTotalCredits: 130,
};

export function createDefaultComponents(prefix: string): ScoreComponent[] {
  return [
    {
      id: `${prefix}-comp-qt`,
      name: 'Quá trình',
      shortLabel: 'QT',
      type: 'process',
      weight: 2,
      score: null,
      subWeightScale: 10,
      subComponents: [],
    },
    {
      id: `${prefix}-comp-gk`,
      name: 'Giữa kỳ',
      shortLabel: 'GK',
      type: 'midterm',
      weight: 2,
      score: null,
      subWeightScale: 10,
      subComponents: [],
    },
    {
      id: `${prefix}-comp-ck`,
      name: 'Cuối kỳ',
      shortLabel: 'CK',
      type: 'final',
      weight: 6,
      score: null,
      subWeightScale: 10,
      subComponents: [],
    },
  ];
}

export function createInitialAppData(): AppData {
  const semester1Id = 'sem-hk1-default';

  const initialSemester: Semester = {
    id: semester1Id,
    name: 'Học kỳ 1',
    academicYear: '2024 - 2025',
    order: 1,
    targetSemesterGpa: 3.5,
  };

  const rawCourses: Array<{ code: string; name: string; credits: number }> = [
    { code: 'CE006', name: 'Giới thiệu ngành Thiết kế vi mạch', credits: 1 },
    { code: 'ENG01', name: 'Anh văn 1', credits: 4 },
    { code: 'IT001', name: 'Nhập môn lập trình', credits: 4 },
    { code: 'MA003', name: 'Đại số tuyến tính', credits: 3 },
    { code: 'MA006', name: 'Giải tích', credits: 4 },
    { code: 'ME001', name: 'Giáo dục quốc phòng', credits: 0 },
    { code: 'SS006', name: 'Pháp luật đại cương', credits: 2 },
  ];

  const initialCourses: Course[] = rawCourses.map((c, idx) => {
    const courseId = `course-hk1-${idx + 1}-${c.code.toLowerCase()}`;
    return {
      id: courseId,
      semesterId: semester1Id,
      code: c.code,
      name: c.name,
      credits: c.credits,
      includeInGpa: true,
      weightScale: 10,
      components: createDefaultComponents(courseId),
      targetScore10: 8.0,
      targetGrade4: 3.5,
      isRetake: false,
      retakeOfCourseCode: null,
      notes: '',
    };
  });

  return {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    semesters: [initialSemester],
    courses: initialCourses,
    settings: DEFAULT_SETTINGS,
  };
}
