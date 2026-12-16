export type CourseStatus = 'not_started' | 'in_progress' | 'completed';

export type RoundingMode = 'none' | '1_decimal' | '2_decimals';

export type RetakePolicy = 'highest' | 'latest' | 'average';

export type ComponentPresetType =
  | 'process'      // Quá trình (QT)
  | 'midterm'      // Giữa kỳ (GK)
  | 'final'        // Cuối kỳ (CK)
  | 'assignment'   // Bài tập
  | 'quiz'         // Quiz
  | 'lab'          // Thực hành
  | 'project'      // Đồ án
  | 'attendance'   // Chuyên cần
  | 'presentation' // Thuyết trình
  | 'custom';      // Tùy chỉnh

export interface SubScoreComponent {
  id: string;
  name: string;
  weight: number;
  score: number | null;
}

export interface ScoreComponent {
  id: string;
  name: string;
  shortLabel?: string; // VD: QT, GK, CK, BT, TH, ĐA
  type: ComponentPresetType;
  weight: number; // Mặc định theo thang 10 (ví dụ: 2, 2, 6)
  score: number | null; // null = chưa nhập ("—"), tuyệt đối không tự coi là 0
  subWeightScale?: number; // Mặc định 10 nếu có thành phần con
  subComponents?: SubScoreComponent[];
}

export type Category = 'general' | 'foundation' | 'elective' | 'graduation' | 'major';
export interface Major { id: string; name: string }
export interface Course {
  category?: Category;
  majorId?: string;
  recommendedTerm?: number;
  elective?: boolean;

  id: string;
  semesterId: string;
  code: string;
  name: string;
  credits: number; // Hỗ trợ 0 tín chỉ (ví dụ GDQP ME001)
  includeInGpa: boolean; // Có tính vào GPA hay không
  weightScale: number; // Thang tổng trọng số chuẩn, mặc định 10
  components: ScoreComponent[];
  targetScore10?: number | null; // Điểm mục tiêu hệ 10 cho môn này
  targetGrade4?: number | null;  // Điểm mục tiêu hệ 4 cho môn này
  isTargetLocked?: boolean;      // Đã khóa/cố định mục tiêu môn học (không tự động điều chỉnh)
  isRetake?: boolean;            // Là môn học lại / cải thiện
  retakeOfCourseCode?: string | null; // Mã môn gốc hoặc môn tương đương
  notes?: string;
}

export interface Semester {
  stage?: 'planned' | 'ready' | 'studying';
  majors?: Major[]; // The first semester owns the program-wide specialization list.

  id: string;
  name: string;
  academicYear: string;
  order: number;
  targetSemesterGpa?: number | null;
}

export interface GradeConversionRule {
  id: string;
  minScore10: number;
  maxScore10: number;
  grade4: number;
  letterGrade: string;
  classification: string;
}

export interface AcademicClassificationRule {
  id: string;
  minGpa4: number;
  maxGpa4: number;
  label: string;
}

export interface AppSettings {
  defaultWeightScale: number; // Mặc định 10 (ví dụ 2-2-6)
  roundingBeforeConversion: RoundingMode; // Quy tắc làm tròn trước khi quy đổi
  displayDecimals: number; // Mặc định 2 chữ số thập phân
  retakePolicy: RetakePolicy; // Quy tắc xử lý môn học lại / cải thiện / tương đương
  conversionTable: GradeConversionRule[];
  classifications: AcademicClassificationRule[];
  targetCumulativeGpa: number;
  targetSemesterGpa: number;
  targetTotalCredits: number;
}

export interface AppData {
  schemaVersion: number;
  updatedAt: string;
  semesters: Semester[];
  courses: Course[];
  settings: AppSettings;
}

export type SaveStatus = 'saved' | 'saving' | 'error';

export type TargetCalcMode = 'equal' | 'locked' | 'simulate';
