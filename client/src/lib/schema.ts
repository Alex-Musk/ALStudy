import { z } from 'zod';

export const SubScoreComponentSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, 'Tên thành phần con không được để trống'),
  weight: z.number().nonnegative('Trọng số không được âm'),
  score: z
    .number()
    .min(0, 'Điểm phải từ 0 đến 10')
    .max(10, 'Điểm phải từ 0 đến 10')
    .nullable(),
});

export const ScoreComponentSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, 'Tên thành phần không được để trống'),
  shortLabel: z.string().optional(),
  type: z.enum([
    'process',
    'midterm',
    'final',
    'assignment',
    'quiz',
    'lab',
    'project',
    'attendance',
    'presentation',
    'custom',
  ]),
  weight: z.number().nonnegative('Trọng số không được âm'),
  score: z
    .number()
    .min(0, 'Điểm phải từ 0 đến 10')
    .max(10, 'Điểm phải từ 0 đến 10')
    .nullable(),
  subWeightScale: z.number().positive().optional(),
  subComponents: z.array(SubScoreComponentSchema).optional(),
});

export const CourseSchema = z.object({
  category: z.enum(['general','foundation','elective','graduation','major']).optional(),
  majorId: z.string().optional(),
  recommendedTerm: z.number().int().positive().optional(),
  elective: z.boolean().optional(),
  id: z.string().min(1),
  semesterId: z.string().min(1),
  code: z.string().min(1, 'Mã môn không được để trống'),
  name: z.string().min(1, 'Tên môn không được để trống'),
  credits: z.number().min(0, 'Số tín chỉ không được âm').max(30),
  includeInGpa: z.boolean(),
  weightScale: z.number().positive().default(10),
  components: z.array(ScoreComponentSchema),
  targetScore10: z.number().min(0).max(10).nullable().optional(),
  targetGrade4: z.number().min(0).max(4).nullable().optional(),
  isTargetLocked: z.boolean().optional(),
  isRetake: z.boolean().optional(),
  retakeOfCourseCode: z.string().nullable().optional(),
  notes: z.string().optional(),
});

export const SemesterSchema = z.object({
  stage: z.enum(['planned','ready','studying']).optional(),
  majors: z.array(z.object({id:z.string().min(1),name:z.string().trim().min(1)})).optional(),
  id: z.string().min(1),
  name: z.string().min(1, 'Tên học kỳ không được để trống'),
  academicYear: z.string().default('2024 - 2025'),
  order: z.number().int(),
  targetSemesterGpa: z.number().min(0).max(4).nullable().optional(),
});

export const GradeConversionRuleSchema = z.object({
  id: z.string().min(1),
  minScore10: z.number().min(0).max(10),
  maxScore10: z.number().min(0).max(10),
  grade4: z.number().min(0).max(4),
  letterGrade: z.string().min(1),
  classification: z.string().min(1),
});

export const AcademicClassificationRuleSchema = z.object({
  id: z.string().min(1),
  minGpa4: z.number().min(0).max(4),
  maxGpa4: z.number().min(0).max(4),
  label: z.string().min(1),
});

export const AppSettingsSchema = z.object({
  defaultWeightScale: z.number().positive().default(10),
  roundingBeforeConversion: z.enum(['none', '1_decimal', '2_decimals']),
  displayDecimals: z.number().int().min(1).max(4).default(2),
  retakePolicy: z.enum(['highest', 'latest', 'average']),
  conversionTable: z.array(GradeConversionRuleSchema).min(1),
  classifications: z.array(AcademicClassificationRuleSchema).min(1),
  targetCumulativeGpa: z.number().min(0).max(4),
  targetSemesterGpa: z.number().min(0).max(4),
  targetTotalCredits: z.number().min(0).max(300),
});

export const AppDataSchema = z.object({
  schemaVersion: z.number().int().positive(),
  updatedAt: z.string(),
  semesters: z.array(SemesterSchema),
  courses: z.array(CourseSchema),
  settings: AppSettingsSchema,
});
