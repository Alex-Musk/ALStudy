import {
  AcademicClassificationRule,
  AppSettings,
  Course,
  CourseStatus,
  GradeConversionRule,
  RoundingMode,
  ScoreComponent,
  Semester,
} from '../types';
import { DEFAULT_SETTINGS } from './defaults';

const EPSILON = 1e-6;

export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

export interface WeightValidationResult extends ValidationResult {
  totalWeight: number;
  expectedScale: number;
}

/**
 * Kiểm tra điểm hợp lệ trong khoảng [0, 10] hoặc null (chưa nhập).
 */
export function validateScoreValue(score: number | null | undefined): ValidationResult {
  if (score === null || score === undefined) {
    return { isValid: true };
  }
  if (typeof score !== 'number' || Number.isNaN(score) || !Number.isFinite(score)) {
    return { isValid: false, error: 'Điểm nhập phải là một số hợp lệ.' };
  }
  if (score < 0 || score > 10) {
    return { isValid: false, error: 'Điểm nhập phải nằm trong khoảng từ 0 đến 10.' };
  }
  return { isValid: true };
}

/**
 * Kiểm tra tổng trọng số so với thang chuẩn (mặc định 10, hoặc 100 nếu truyền vào).
 * Không tự động chuẩn hóa tổng trọng số sai.
 */
export function validateComponentWeights(
  components: Pick<ScoreComponent, 'weight'>[],
  expectedScale?: number
): WeightValidationResult {
  if (!components || components.length === 0) {
    return {
      isValid: false,
      totalWeight: 0,
      expectedScale: expectedScale ?? 10,
      error: 'Môn học phải có ít nhất một thành phần đánh giá.',
    };
  }

  for (const comp of components) {
    if (typeof comp.weight !== 'number' || Number.isNaN(comp.weight) || comp.weight < 0) {
      return {
        isValid: false,
        totalWeight: 0,
        expectedScale: expectedScale ?? 10,
        error: 'Trọng số thành phần không được âm.',
      };
    }
  }

  const totalWeight = components.reduce((sum, c) => sum + c.weight, 0);

  // Nếu expectedScale được chỉ định rõ (VD: 10 hoặc 100), kiểm tra khớp tuyệt đối
  if (expectedScale !== undefined) {
    const isValid = Math.abs(totalWeight - expectedScale) < EPSILON;
    return {
      isValid,
      totalWeight: Number(totalWeight.toFixed(4)),
      expectedScale,
      error: isValid
        ? undefined
        : `Tổng trọng số hiện tại là ${Number(totalWeight.toFixed(2))}, phải bằng đúng ${expectedScale} trước khi tính điểm chính thức.`,
    };
  }

  // Nếu không truyền expectedScale, hỗ trợ thang 10 (mặc định mới) hoặc thang 100 (tương thích phần trăm)
  if (Math.abs(totalWeight - 10) < EPSILON) {
    return { isValid: true, totalWeight: 10, expectedScale: 10 };
  }
  if (Math.abs(totalWeight - 100) < EPSILON) {
    return { isValid: true, totalWeight: 100, expectedScale: 100 };
  }

  const targetScale = totalWeight > 20 ? 100 : 10;
  return {
    isValid: false,
    totalWeight: Number(totalWeight.toFixed(4)),
    expectedScale: targetScale,
    error: `Tổng trọng số hiện tại là ${Number(totalWeight.toFixed(2))}, khác với thang chuẩn ${targetScale}. Vui lòng chỉnh sửa.`,
  };
}

/**
 * Hiển thị trọng số rút gọn dạng "2-2-6" hoặc "1-3-6" cho bảng môn học.
 */
export function formatCompactWeights(
  components: Pick<ScoreComponent, 'weight'>[],
  weightScale = 10
): string {
  if (!components || components.length === 0) return '—';
  // Nếu dữ liệu cũ đang lưu dạng 20-20-60 (thang 100), rút gọn về thang 10 để hiển thị 2-2-6
  const total = components.reduce((acc, c) => acc + c.weight, 0);
  const divisor = weightScale === 100 || Math.abs(total - 100) < EPSILON ? 10 : 1;

  return components
    .map((c) => {
      const val = c.weight / divisor;
      return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(2)));
    })
    .join('-');
}

/**
 * Tính điểm của một thành phần (hỗ trợ cả nhóm thành phần con nếu có).
 */
export function resolveEffectiveComponentScore(component: ScoreComponent): {
  officialScore: number | null;
  projectedScore: number | null;
  hasAnyInput: boolean;
  isComplete: boolean;
  subWeightError?: string;
} {
  if (component.subComponents && component.subComponents.length > 0) {
    const subScale = component.subWeightScale ?? 10;
    const subTotalWeight = component.subComponents.reduce((s, sub) => s + sub.weight, 0);
    const isSubWeightValid =
      Math.abs(subTotalWeight - subScale) < EPSILON ||
      Math.abs(subTotalWeight - 100) < EPSILON;
    const effectiveSubScale = Math.abs(subTotalWeight - 100) < EPSILON ? 100 : subScale;

    for (const sub of component.subComponents) {
      const check = validateScoreValue(sub.score);
      if (!check.isValid) {
        throw new Error(check.error);
      }
    }

    const enteredSubs = component.subComponents.filter(
      (sub) => sub.score !== null && sub.score !== undefined
    );
    const allEntered = enteredSubs.length === component.subComponents.length;

    if (enteredSubs.length === 0) {
      return {
        officialScore: null,
        projectedScore: null,
        hasAnyInput: false,
        isComplete: false,
        subWeightError: isSubWeightValid
          ? undefined
          : `Tổng trọng số nhóm "${component.name}" đang là ${subTotalWeight}/${subScale}`,
      };
    }

    const enteredWeightSum = enteredSubs.reduce((s, sub) => s + sub.weight, 0);
    const weightedSum = enteredSubs.reduce((s, sub) => s + (sub.score as number) * sub.weight, 0);

    if (allEntered && isSubWeightValid) {
      const exactScore = weightedSum / effectiveSubScale;
      return {
        officialScore: exactScore,
        projectedScore: exactScore,
        hasAnyInput: true,
        isComplete: true,
      };
    }

    const projected = enteredWeightSum > 0 ? weightedSum / enteredWeightSum : null;
    return {
      officialScore: null,
      projectedScore: projected,
      hasAnyInput: true,
      isComplete: false,
      subWeightError: isSubWeightValid
        ? undefined
        : `Tổng trọng số nhóm "${component.name}" đang là ${subTotalWeight}/${subScale}`,
    };
  }

  const check = validateScoreValue(component.score);
  if (!check.isValid) {
    throw new Error(check.error);
  }

  const isEntered = component.score !== null && component.score !== undefined;
  return {
    officialScore: isEntered ? component.score : null,
    projectedScore: isEntered ? component.score : null,
    hasAnyInput: isEntered,
    isComplete: isEntered,
  };
}

export interface CourseScoreResult {
  status: CourseStatus;
  isValidWeight: boolean;
  totalWeight: number;
  expectedScale: number;
  weightError?: string;
  scoreError?: string;
  finalScore10: number | null; // Điểm chính thức (chỉ có khi đủ tất cả thành phần và đúng trọng số)
  projectedScore10: number | null; // Điểm dự kiến dựa trên các thành phần đã nhập
  currentAccumulatedScore10: number; // Điểm đã tích lũy được tính trên tổng thang điểm
  enteredWeight: number;
  missingWeight: number;
}

/**
 * Tính điểm tổng kết môn học.
 * Công thức: FinalScore = SUM(component.score * component.weight) / expectedScale
 * Không làm tròn sớm trong quá trình tính.
 */
export function calculateCourseScore(
  components: ScoreComponent[],
  weightScale?: number
): CourseScoreResult {
  // Kiểm tra tính hợp lệ của điểm trước
  for (const comp of components) {
    const scoreCheck = validateScoreValue(comp.score);
    if (!scoreCheck.isValid) {
      return {
        status: 'in_progress',
        isValidWeight: false,
        totalWeight: 0,
        expectedScale: weightScale ?? 10,
        scoreError: scoreCheck.error,
        finalScore10: null,
        projectedScore10: null,
        currentAccumulatedScore10: 0,
        enteredWeight: 0,
        missingWeight: 0,
      };
    }
    if (comp.subComponents) {
      for (const sub of comp.subComponents) {
        const subCheck = validateScoreValue(sub.score);
        if (!subCheck.isValid) {
          return {
            status: 'in_progress',
            isValidWeight: false,
            totalWeight: 0,
            expectedScale: weightScale ?? 10,
            scoreError: subCheck.error,
            finalScore10: null,
            projectedScore10: null,
            currentAccumulatedScore10: 0,
            enteredWeight: 0,
            missingWeight: 0,
          };
        }
      }
    }
  }

  const weightValidation = validateComponentWeights(components, weightScale);
  const scale = weightValidation.expectedScale;

  const activeComponents = components.filter((c) => c.weight > 0);
  let enteredWeight = 0;
  let missingWeight = 0;
  let weightedOfficialSum = 0;
  let weightedProjectedSum = 0;
  let projectedWeightSum = 0;
  let anyInput = false;
  let allComplete = activeComponents.length > 0;
  let subError: string | undefined;

  for (const comp of components) {
    const resolved = resolveEffectiveComponentScore(comp);
    if (resolved.subWeightError && !subError) {
      subError = resolved.subWeightError;
    }
    if (resolved.hasAnyInput) {
      anyInput = true;
    }
    if (comp.weight === 0) {
      continue;
    }
    if (resolved.isComplete && resolved.officialScore !== null) {
      enteredWeight += comp.weight;
      weightedOfficialSum += resolved.officialScore * comp.weight;
      weightedProjectedSum += resolved.officialScore * comp.weight;
      projectedWeightSum += comp.weight;
    } else {
      allComplete = false;
      missingWeight += comp.weight;
      if (resolved.projectedScore !== null) {
        weightedProjectedSum += resolved.projectedScore * comp.weight;
        projectedWeightSum += comp.weight;
      }
    }
  }

  const currentAccumulatedScore10 = scale > 0 ? weightedOfficialSum / scale : 0;

  if (!anyInput) {
    return {
      status: 'not_started',
      isValidWeight: weightValidation.isValid && !subError,
      totalWeight: weightValidation.totalWeight,
      expectedScale: scale,
      weightError: weightValidation.error || subError,
      finalScore10: null,
      projectedScore10: null,
      currentAccumulatedScore10: 0,
      enteredWeight: 0,
      missingWeight: weightValidation.totalWeight,
    };
  }

  if (allComplete && weightValidation.isValid && !subError) {
    // Không làm tròn sớm trong quá trình tính
    const finalScore10 = weightedOfficialSum / scale;
    return {
      status: 'completed',
      isValidWeight: true,
      totalWeight: weightValidation.totalWeight,
      expectedScale: scale,
      finalScore10,
      projectedScore10: finalScore10,
      currentAccumulatedScore10: finalScore10,
      enteredWeight,
      missingWeight: 0,
    };
  }

  const projectedScore10 =
    projectedWeightSum > 0 ? weightedProjectedSum / projectedWeightSum : null;

  return {
    status: 'in_progress',
    isValidWeight: weightValidation.isValid && !subError,
    totalWeight: weightValidation.totalWeight,
    expectedScale: scale,
    weightError: weightValidation.error || subError,
    finalScore10: null,
    projectedScore10,
    currentAccumulatedScore10,
    enteredWeight,
    missingWeight,
  };
}

export interface TargetCalculationInput {
  components: ScoreComponent[];
  targetScore10: number;
  weightScale?: number;
  lockedScores?: Record<string, number | null>; // Cho Chế độ 2: Khóa điểm giả định
  simulatedScores?: Record<string, number>; // Cho Chế độ 3: Mô phỏng kịch bản
}

export interface TargetCalculationOutput {
  isValid: boolean;
  error?: string;
  isComplete: boolean;
  isFeasible: boolean;
  alreadyAchieved: boolean;
  requiredScore: number | null; // Điểm cần đạt chung cho các thành phần chưa nhập (và chưa khóa)
  requiredByComponent: Record<string, number>; // Điểm cần đạt cho từng ID thành phần
  currentAccumulatedScore10: number;
  maxPossibleScore10: number;
  minPossibleScore10: number;
  simulatedFinalScore10: number | null;
  missingComponentIds: string[];
  unlockedComponentIds: string[];
  message: string;
}

/**
 * Tính toán điểm mục tiêu thông minh (Hỗ trợ 3 chế độ: Chia đều / Khóa điểm giả định / Mô phỏng).
 * Không làm tròn sớm trong quá trình tính.
 */
export function calculateTargetScore(input: TargetCalculationInput): TargetCalculationOutput {
  const { components, targetScore10, weightScale, lockedScores = {}, simulatedScores = {} } = input;

  if (typeof targetScore10 !== 'number' || Number.isNaN(targetScore10) || targetScore10 < 0 || targetScore10 > 10) {
    return {
      isValid: false,
      error: 'Điểm mục tiêu phải nằm trong khoảng từ 0 đến 10.',
      isComplete: false,
      isFeasible: false,
      alreadyAchieved: false,
      requiredScore: null,
      requiredByComponent: {},
      currentAccumulatedScore10: 0,
      maxPossibleScore10: 0,
      minPossibleScore10: 0,
      simulatedFinalScore10: null,
      missingComponentIds: [],
      unlockedComponentIds: [],
      message: 'Điểm mục tiêu không hợp lệ.',
    };
  }

  for (const comp of components) {
    const check = validateScoreValue(comp.score);
    if (!check.isValid) {
      return {
        isValid: false,
        error: check.error,
        isComplete: false,
        isFeasible: false,
        alreadyAchieved: false,
        requiredScore: null,
        requiredByComponent: {},
        currentAccumulatedScore10: 0,
        maxPossibleScore10: 0,
        minPossibleScore10: 0,
        simulatedFinalScore10: null,
        missingComponentIds: [],
        unlockedComponentIds: [],
        message: check.error || 'Điểm thành phần không hợp lệ.',
      };
    }
  }

  const weightCheck = validateComponentWeights(components, weightScale);
  if (!weightCheck.isValid) {
    return {
      isValid: false,
      error: weightCheck.error,
      isComplete: false,
      isFeasible: false,
      alreadyAchieved: false,
      requiredScore: null,
      requiredByComponent: {},
      currentAccumulatedScore10: 0,
      maxPossibleScore10: 0,
      minPossibleScore10: 0,
      simulatedFinalScore10: null,
      missingComponentIds: [],
      unlockedComponentIds: [],
      message: weightCheck.error || 'Tổng trọng số không hợp lệ.',
    };
  }

  const scale = weightCheck.expectedScale;
  let pointsEarned = 0;
  let missingWeight = 0;
  const missingComponents: ScoreComponent[] = [];

  for (const comp of components) {
    if (comp.weight <= 0) continue;
    const resolved = resolveEffectiveComponentScore(comp);
    if (resolved.isComplete && resolved.officialScore !== null) {
      pointsEarned += resolved.officialScore * comp.weight;
    } else {
      missingWeight += comp.weight;
      missingComponents.push(comp);
    }
  }

  const currentAccumulatedScore10 = pointsEarned / scale;
  const maxPossibleScore10 = (pointsEarned + 10 * missingWeight) / scale;
  const minPossibleScore10 = currentAccumulatedScore10;

  // Nếu tất cả thành phần đã có điểm thực tế
  if (missingComponents.length === 0) {
    const achieved = currentAccumulatedScore10 + EPSILON >= targetScore10;
    return {
      isValid: true,
      isComplete: true,
      isFeasible: achieved,
      alreadyAchieved: achieved,
      requiredScore: null,
      requiredByComponent: {},
      currentAccumulatedScore10,
      maxPossibleScore10: currentAccumulatedScore10,
      minPossibleScore10: currentAccumulatedScore10,
      simulatedFinalScore10: currentAccumulatedScore10,
      missingComponentIds: [],
      unlockedComponentIds: [],
      message: achieved
        ? `Môn học đã hoàn thành với điểm thực tế ${currentAccumulatedScore10.toFixed(2)} (Đạt mục tiêu ${targetScore10.toFixed(2)}).`
        : `Môn học đã hoàn thành với điểm thực tế ${currentAccumulatedScore10.toFixed(2)} (Chưa đạt mục tiêu ${targetScore10.toFixed(2)}).`,
    };
  }

  // Xử lý điểm khóa (Chế độ 2)
  let lockedPoints = 0;
  let unlockedWeight = 0;
  const unlockedComponents: ScoreComponent[] = [];
  const requiredByComponent: Record<string, number> = {};

  for (const comp of missingComponents) {
    const lockedVal = lockedScores[comp.id];
    if (lockedVal !== undefined && lockedVal !== null && !Number.isNaN(lockedVal)) {
      const check = validateScoreValue(lockedVal);
      if (!check.isValid) {
        return {
          isValid: false,
          error: check.error,
          isComplete: false,
          isFeasible: false,
          alreadyAchieved: false,
          requiredScore: null,
          requiredByComponent: {},
          currentAccumulatedScore10,
          maxPossibleScore10,
          minPossibleScore10,
          simulatedFinalScore10: null,
          missingComponentIds: missingComponents.map((c) => c.id),
          unlockedComponentIds: [],
          message: check.error || 'Điểm khóa giả định không hợp lệ.',
        };
      }
      lockedPoints += lockedVal * comp.weight;
      requiredByComponent[comp.id] = lockedVal;
    } else {
      unlockedWeight += comp.weight;
      unlockedComponents.push(comp);
    }
  }

  // Tính điểm mô phỏng (Chế độ 3)
  let simPoints = pointsEarned;
  for (const comp of missingComponents) {
    const simVal =
      simulatedScores[comp.id] !== undefined
        ? simulatedScores[comp.id]
        : lockedScores[comp.id] !== undefined && lockedScores[comp.id] !== null
        ? (lockedScores[comp.id] as number)
        : 0;
    simPoints += Math.min(10, Math.max(0, simVal)) * comp.weight;
  }
  const simulatedFinalScore10 = simPoints / scale;

  const targetTotalPoints = targetScore10 * scale;
  const remainingPointsNeeded = targetTotalPoints - pointsEarned - lockedPoints;

  if (unlockedWeight <= 0) {
    const resultingScore = (pointsEarned + lockedPoints) / scale;
    const isFeasible = resultingScore + EPSILON >= targetScore10;
    return {
      isValid: true,
      isComplete: false,
      isFeasible,
      alreadyAchieved: isFeasible,
      requiredScore: 0,
      requiredByComponent,
      currentAccumulatedScore10,
      maxPossibleScore10: resultingScore,
      minPossibleScore10: resultingScore,
      simulatedFinalScore10,
      missingComponentIds: missingComponents.map((c) => c.id),
      unlockedComponentIds: [],
      message: isFeasible
        ? `Với các điểm giả định đã khóa, bạn đạt tổng kết ${resultingScore.toFixed(2)} (Đạt mục tiêu ${targetScore10.toFixed(2)}).`
        : `Với các điểm giả định đã khóa, tổng kết chỉ đạt ${resultingScore.toFixed(2)} (Thấp hơn mục tiêu ${targetScore10.toFixed(2)}).`,
    };
  }

  // Công thức chính xác, không làm tròn sớm:
  const rawRequiredScore = remainingPointsNeeded / unlockedWeight;
  const effectiveMaxWithLocks = (pointsEarned + lockedPoints + 10 * unlockedWeight) / scale;

  for (const comp of unlockedComponents) {
    requiredByComponent[comp.id] = rawRequiredScore;
  }

  if (rawRequiredScore > 10 + EPSILON) {
    return {
      isValid: true,
      isComplete: false,
      isFeasible: false,
      alreadyAchieved: false,
      requiredScore: rawRequiredScore,
      requiredByComponent,
      currentAccumulatedScore10,
      maxPossibleScore10: effectiveMaxWithLocks,
      minPossibleScore10,
      simulatedFinalScore10,
      missingComponentIds: missingComponents.map((c) => c.id),
      unlockedComponentIds: unlockedComponents.map((c) => c.id),
      message: `Không khả thi! Bạn cần đạt ${rawRequiredScore.toFixed(2)} điểm ở phần còn lại (vượt quá 10). Điểm tối đa có thể đạt được là ${effectiveMaxWithLocks.toFixed(2)}.`,
    };
  }

  if (rawRequiredScore <= 0) {
    for (const comp of unlockedComponents) {
      requiredByComponent[comp.id] = 0;
    }
    return {
      isValid: true,
      isComplete: false,
      isFeasible: true,
      alreadyAchieved: true,
      requiredScore: 0,
      requiredByComponent,
      currentAccumulatedScore10,
      maxPossibleScore10: effectiveMaxWithLocks,
      minPossibleScore10,
      simulatedFinalScore10,
      missingComponentIds: missingComponents.map((c) => c.id),
      unlockedComponentIds: unlockedComponents.map((c) => c.id),
      message: `Bạn đã tích lũy đủ ${currentAccumulatedScore10.toFixed(2)} điểm để đạt mục tiêu ${targetScore10.toFixed(2)}!`,
    };
  }

  const targetNames = unlockedComponents.map((c) => c.name.toLowerCase()).join(', ');
  return {
    isValid: true,
    isComplete: false,
    isFeasible: true,
    alreadyAchieved: false,
    requiredScore: rawRequiredScore,
    requiredByComponent,
    currentAccumulatedScore10,
    maxPossibleScore10: effectiveMaxWithLocks,
    minPossibleScore10,
    simulatedFinalScore10,
    missingComponentIds: missingComponents.map((c) => c.id),
    unlockedComponentIds: unlockedComponents.map((c) => c.id),
    message: `Bạn cần đạt tối thiểu ${rawRequiredScore.toFixed(2)} điểm ${targetNames} để có tổng kết ${targetScore10.toFixed(1)}.`,
  };
}

/**
 * Áp dụng quy tắc làm tròn điểm hệ 10 trước khi quy đổi sang hệ 4.
 */
export function applyScoreRounding(score10: number, mode: RoundingMode): number {
  if (mode === '1_decimal') {
    return Math.round((score10 + Number.EPSILON) * 10) / 10;
  }
  if (mode === '2_decimals') {
    return Math.round((score10 + Number.EPSILON) * 100) / 100;
  }
  return score10;
}

export interface GradeConversionOutput {
  roundedScore10: number;
  grade4: number;
  letterGrade: string;
  classification: string;
}

/**
 * Quy đổi điểm hệ 10 sang điểm hệ 4 dựa trên bảng cấu hình của người dùng.
 */
export function convertScore10ToGrade4(
  score10: number,
  conversionTable: GradeConversionRule[] = DEFAULT_SETTINGS.conversionTable,
  roundingMode: RoundingMode = 'none'
): GradeConversionOutput {
  const roundedScore10 = applyScoreRounding(score10, roundingMode);
  const sortedRules = [...conversionTable].sort((a, b) => b.minScore10 - a.minScore10);

  for (const rule of sortedRules) {
    if (roundedScore10 + EPSILON >= rule.minScore10) {
      return {
        roundedScore10,
        grade4: rule.grade4,
        letterGrade: rule.letterGrade,
        classification: rule.classification,
      };
    }
  }

  return {
    roundedScore10,
    grade4: 0.0,
    letterGrade: 'F',
    classification: 'Không đạt',
  };
}

/**
 * Tìm điểm hệ 10 tối thiểu để đạt được mức điểm hệ 4 mong muốn.
 */
export function getMinScore10ForGrade4(
  targetGrade4: number,
  conversionTable: GradeConversionRule[] = DEFAULT_SETTINGS.conversionTable
): number {
  const matchingRules = conversionTable.filter((r) => r.grade4 + EPSILON >= targetGrade4);
  if (matchingRules.length === 0) return 9.0;
  return Math.min(...matchingRules.map((r) => r.minScore10));
}

/**
 * Xếp loại học lực theo GPA hệ 4.
 */
export function getGpaClassification(
  gpa4: number | null,
  classifications: AcademicClassificationRule[] = DEFAULT_SETTINGS.classifications
): string {
  if (gpa4 === null || Number.isNaN(gpa4)) return 'Chưa có dữ liệu';
  const sorted = [...classifications].sort((a, b) => b.minGpa4 - a.minGpa4);
  for (const cls of sorted) {
    if (gpa4 + EPSILON >= cls.minGpa4) {
      return cls.label;
    }
  }
  return 'Kém';
}

export interface GpaSummaryResult {
  actualGpa: number | null; // GPA chính thức hệ 4 (chỉ tính các môn đã hoàn thành)
  actualGpa10: number | null; // GPA chính thức hệ 10 (chỉ tính các môn đã hoàn thành)
  projectedGpa: number | null; // GPA dự kiến/mục tiêu hệ 4 (tính cả môn chưa hoàn thành theo mục tiêu/dự kiến)
  projectedGpa10: number | null; // GPA dự kiến/mục tiêu hệ 10
  targetPlanGpa4: number | null; // GPA kế hoạch hệ 4 dựa trên target của từng môn
  targetPlanGpa10: number | null; // GPA kế hoạch hệ 10 dựa trên target của từng môn
  totalRegisteredCredits: number; // Tổng số tín chỉ đăng ký (bao gồm cả môn chưa hoàn thành)
  completedCredits: number; // Số tín chỉ đã có điểm chính thức
  eligibleGpaCredits: number; // Số tín chỉ dùng để chia mẫu số GPA thực tế
  courseCount: number;
  completedCourseCount: number;
  inProgressCourseCount: number;
  notStartedCourseCount: number;
  classification: string;
}

/**
 * Tính GPA cho một danh sách môn học (dùng cho GPA học kỳ).
 * - Chỉ tính môn đã hoàn thành chính thức vào actualGpa và actualGpa10.
 * - Môn 0 tín chỉ không làm thay đổi GPA.
 * - Môn có includeInGpa = false không tính vào GPA.
 * - Môn chưa hoàn thành tuyệt đối không tự coi là 0.
 */
export function calculateSemesterGpa(
  courses: Course[],
  settings: AppSettings = DEFAULT_SETTINGS
): GpaSummaryResult {
  let totalRegisteredCredits = 0;
  let completedCredits = 0;
  let eligibleGpaCredits = 0;
  let totalActualWeightedGrade4 = 0;
  let totalActualWeightedScore10 = 0;

  let projectedEligibleCredits = 0;
  let totalProjectedWeightedGrade4 = 0;
  let totalProjectedWeightedScore10 = 0;

  let targetPlanEligibleCredits = 0;
  let totalTargetPlanWeightedGrade4 = 0;
  let totalTargetPlanWeightedScore10 = 0;

  let completedCourseCount = 0;
  let inProgressCourseCount = 0;
  let notStartedCourseCount = 0;

  for (const course of courses) {
    totalRegisteredCredits += course.credits;
    const calc = calculateCourseScore(
      course.components,
      course.weightScale ?? settings.defaultWeightScale
    );

    if (calc.status === 'completed') {
      completedCourseCount++;
      completedCredits += course.credits;
    } else if (calc.status === 'in_progress') {
      inProgressCourseCount++;
    } else {
      notStartedCourseCount++;
    }

    // Môn 0 tín chỉ hoặc môn đánh dấu không tính GPA sẽ không ảnh hưởng đến GPA
    if (!course.includeInGpa || course.credits <= 0) {
      continue;
    }

    if (calc.status === 'completed' && calc.finalScore10 !== null) {
      const conv = convertScore10ToGrade4(
        calc.finalScore10,
        settings.conversionTable,
        settings.roundingBeforeConversion
      );
      eligibleGpaCredits += course.credits;
      totalActualWeightedGrade4 += conv.grade4 * course.credits;
      totalActualWeightedScore10 += calc.finalScore10 * course.credits;

      projectedEligibleCredits += course.credits;
      totalProjectedWeightedGrade4 += conv.grade4 * course.credits;
      totalProjectedWeightedScore10 += calc.finalScore10 * course.credits;

      targetPlanEligibleCredits += course.credits;
      totalTargetPlanWeightedGrade4 += conv.grade4 * course.credits;
      totalTargetPlanWeightedScore10 += calc.finalScore10 * course.credits;
    } else {
      // Xác định điểm mục tiêu của môn (ưu tiên target để khớp kế hoạch mục tiêu học kỳ)
      const hasTarget4 = course.targetGrade4 !== null && course.targetGrade4 !== undefined;
      const hasTarget10 = course.targetScore10 !== null && course.targetScore10 !== undefined;

      let planGrade4: number | null = null;
      let planScore10: number | null = null;

      if (hasTarget10) {
        planScore10 = course.targetScore10 as number;
        planGrade4 = hasTarget4
          ? (course.targetGrade4 as number)
          : convertScore10ToGrade4(
              planScore10,
              settings.conversionTable,
              settings.roundingBeforeConversion
            ).grade4;
      } else if (hasTarget4) {
        planGrade4 = course.targetGrade4 as number;
        planScore10 = getMinScore10ForGrade4(planGrade4, settings.conversionTable);
      }

      if (planGrade4 !== null && planScore10 !== null) {
        targetPlanEligibleCredits += course.credits;
        totalTargetPlanWeightedGrade4 += planGrade4 * course.credits;
        totalTargetPlanWeightedScore10 += planScore10 * course.credits;

        projectedEligibleCredits += course.credits;
        totalProjectedWeightedGrade4 += planGrade4 * course.credits;
        totalProjectedWeightedScore10 += planScore10 * course.credits;
      } else if (calc.status === 'in_progress' && calc.projectedScore10 !== null) {
        const conv = convertScore10ToGrade4(
          calc.projectedScore10,
          settings.conversionTable,
          settings.roundingBeforeConversion
        );
        projectedEligibleCredits += course.credits;
        totalProjectedWeightedGrade4 += conv.grade4 * course.credits;
        totalProjectedWeightedScore10 += calc.projectedScore10 * course.credits;
      }
    }
  }

  const actualGpa =
    eligibleGpaCredits > 0 ? totalActualWeightedGrade4 / eligibleGpaCredits : null;
  const actualGpa10 =
    eligibleGpaCredits > 0 ? totalActualWeightedScore10 / eligibleGpaCredits : null;
  const projectedGpa =
    projectedEligibleCredits > 0
      ? totalProjectedWeightedGrade4 / projectedEligibleCredits
      : actualGpa;
  const projectedGpa10 =
    projectedEligibleCredits > 0
      ? totalProjectedWeightedScore10 / projectedEligibleCredits
      : actualGpa10;
  const targetPlanGpa4 =
    targetPlanEligibleCredits > 0
      ? totalTargetPlanWeightedGrade4 / targetPlanEligibleCredits
      : actualGpa;
  const targetPlanGpa10 =
    targetPlanEligibleCredits > 0
      ? totalTargetPlanWeightedScore10 / targetPlanEligibleCredits
      : actualGpa10;

  return {
    actualGpa,
    actualGpa10,
    projectedGpa,
    projectedGpa10,
    targetPlanGpa4,
    targetPlanGpa10,
    totalRegisteredCredits,
    completedCredits,
    eligibleGpaCredits,
    courseCount: courses.length,
    completedCourseCount,
    inProgressCourseCount,
    notStartedCourseCount,
    classification: getGpaClassification(actualGpa, settings.classifications),
  };
}

/**
 * Tính GPA tích lũy toàn khóa, có xử lý môn học lại, cải thiện điểm và môn tương đương.
 */
export function calculateCumulativeGpa(
  courses: Course[],
  semesters: Semester[] = [],
  settings: AppSettings = DEFAULT_SETTINGS
): GpaSummaryResult {
  const semesterOrderMap = new Map<string, number>();
  semesters.forEach((s, idx) => semesterOrderMap.set(s.id, s.order ?? idx));

  // Sắp xếp môn học theo thứ tự học kỳ
  const orderedCourses = [...courses].sort((a, b) => {
    const orderA = semesterOrderMap.get(a.semesterId) ?? 0;
    const orderB = semesterOrderMap.get(b.semesterId) ?? 0;
    return orderA - orderB;
  });

  let totalRegisteredCredits = 0;
  let completedCourseCount = 0;
  let inProgressCourseCount = 0;
  let notStartedCourseCount = 0;

  // Nhóm các môn theo mã môn gốc (hoặc mã môn tương đương) để xử lý học lại
  interface EvaluatedCourseEntry {
    course: Course;
    status: CourseStatus;
    finalScore10: number | null;
    projectedScore10: number | null;
    actualGrade4: number | null;
    actualScore10: number | null;
    projectedGrade4: number | null;
    projectedVal10: number | null;
  }

  const evaluatedList: EvaluatedCourseEntry[] = [];

  for (const course of orderedCourses) {
    totalRegisteredCredits += course.credits;
    const calc = calculateCourseScore(
      course.components,
      course.weightScale ?? settings.defaultWeightScale
    );

    if (calc.status === 'completed') completedCourseCount++;
    else if (calc.status === 'in_progress') inProgressCourseCount++;
    else notStartedCourseCount++;

    let actualGrade4: number | null = null;
    let actualScore10: number | null = null;
    let projectedGrade4: number | null = null;
    let projectedVal10: number | null = null;

    if (calc.status === 'completed' && calc.finalScore10 !== null) {
      actualGrade4 = convertScore10ToGrade4(
        calc.finalScore10,
        settings.conversionTable,
        settings.roundingBeforeConversion
      ).grade4;
      actualScore10 = calc.finalScore10;
      projectedGrade4 = actualGrade4;
      projectedVal10 = actualScore10;
    } else {
      const hasTarget4 = course.targetGrade4 !== null && course.targetGrade4 !== undefined;
      const hasTarget10 = course.targetScore10 !== null && course.targetScore10 !== undefined;
      if (hasTarget10) {
        projectedVal10 = course.targetScore10 as number;
        projectedGrade4 = hasTarget4
          ? (course.targetGrade4 as number)
          : convertScore10ToGrade4(
              projectedVal10,
              settings.conversionTable,
              settings.roundingBeforeConversion
            ).grade4;
      } else if (hasTarget4) {
        projectedGrade4 = course.targetGrade4 as number;
        projectedVal10 = getMinScore10ForGrade4(projectedGrade4, settings.conversionTable);
      } else if (calc.status === 'in_progress' && calc.projectedScore10 !== null) {
        projectedVal10 = calc.projectedScore10;
        projectedGrade4 = convertScore10ToGrade4(
          calc.projectedScore10,
          settings.conversionTable,
          settings.roundingBeforeConversion
        ).grade4;
      }
    }

    evaluatedList.push({
      course,
      status: calc.status,
      finalScore10: calc.finalScore10,
      projectedScore10: calc.projectedScore10,
      actualGrade4,
      actualScore10,
      projectedGrade4,
      projectedVal10,
    });
  }

  // Xử lý gộp môn học lại / cải thiện / tương đương cho các môn hoàn thành
  const groupedActual = new Map<string, EvaluatedCourseEntry[]>();
  const groupedProjected = new Map<string, EvaluatedCourseEntry[]>();

  let completedCredits = 0;

  for (const entry of evaluatedList) {
    const key = (
      entry.course.isRetake && entry.course.retakeOfCourseCode
        ? entry.course.retakeOfCourseCode
        : entry.course.code
    )
      .trim()
      .toUpperCase();

    if (entry.status === 'completed') {
      if (!groupedActual.has(key)) groupedActual.set(key, []);
      groupedActual.get(key)!.push(entry);
    }

    if (entry.projectedGrade4 !== null) {
      if (!groupedProjected.has(key)) groupedProjected.set(key, []);
      groupedProjected.get(key)!.push(entry);
    }
  }

  let eligibleGpaCredits = 0;
  let totalActualWeightedGrade4 = 0;
  let totalActualWeightedScore10 = 0;

  for (const [, entries] of groupedActual.entries()) {
    const representative = entries[entries.length - 1].course;
    completedCredits += representative.credits;

    if (!representative.includeInGpa || representative.credits <= 0) {
      continue;
    }

    const validEntries = entries.filter(
      (e): e is EvaluatedCourseEntry & { actualGrade4: number; actualScore10: number } =>
        e.actualGrade4 !== null && e.actualScore10 !== null
    );
    if (validEntries.length === 0) continue;

    let chosenGrade4 = validEntries[validEntries.length - 1].actualGrade4;
    let chosenScore10 = validEntries[validEntries.length - 1].actualScore10;

    if (settings.retakePolicy === 'highest') {
      let best = validEntries[0];
      for (const item of validEntries) {
        if (item.actualScore10 > best.actualScore10) best = item;
      }
      chosenGrade4 = best.actualGrade4;
      chosenScore10 = best.actualScore10;
    } else if (settings.retakePolicy === 'latest') {
      chosenGrade4 = validEntries[validEntries.length - 1].actualGrade4;
      chosenScore10 = validEntries[validEntries.length - 1].actualScore10;
    } else if (settings.retakePolicy === 'average') {
      chosenGrade4 =
        validEntries.reduce((s, g) => s + g.actualGrade4, 0) / validEntries.length;
      chosenScore10 =
        validEntries.reduce((s, g) => s + g.actualScore10, 0) / validEntries.length;
    }

    eligibleGpaCredits += representative.credits;
    totalActualWeightedGrade4 += chosenGrade4 * representative.credits;
    totalActualWeightedScore10 += chosenScore10 * representative.credits;
  }

  let projectedEligibleCredits = 0;
  let totalProjectedWeightedGrade4 = 0;
  let totalProjectedWeightedScore10 = 0;

  for (const [, entries] of groupedProjected.entries()) {
    const representative = entries[entries.length - 1].course;
    if (!representative.includeInGpa || representative.credits <= 0) {
      continue;
    }
    const validEntries = entries.filter(
      (e): e is EvaluatedCourseEntry & { projectedGrade4: number; projectedVal10: number } =>
        e.projectedGrade4 !== null && e.projectedVal10 !== null
    );
    if (validEntries.length === 0) continue;

    let chosenGrade4 = validEntries[validEntries.length - 1].projectedGrade4;
    let chosenScore10 = validEntries[validEntries.length - 1].projectedVal10;

    if (settings.retakePolicy === 'highest') {
      let best = validEntries[0];
      for (const item of validEntries) {
        if (item.projectedVal10 > best.projectedVal10) best = item;
      }
      chosenGrade4 = best.projectedGrade4;
      chosenScore10 = best.projectedVal10;
    } else if (settings.retakePolicy === 'latest') {
      chosenGrade4 = validEntries[validEntries.length - 1].projectedGrade4;
      chosenScore10 = validEntries[validEntries.length - 1].projectedVal10;
    } else if (settings.retakePolicy === 'average') {
      chosenGrade4 =
        validEntries.reduce((s, g) => s + g.projectedGrade4, 0) / validEntries.length;
      chosenScore10 =
        validEntries.reduce((s, g) => s + g.projectedVal10, 0) / validEntries.length;
    }

    projectedEligibleCredits += representative.credits;
    totalProjectedWeightedGrade4 += chosenGrade4 * representative.credits;
    totalProjectedWeightedScore10 += chosenScore10 * representative.credits;
  }

  const actualGpa =
    eligibleGpaCredits > 0 ? totalActualWeightedGrade4 / eligibleGpaCredits : null;
  const actualGpa10 =
    eligibleGpaCredits > 0 ? totalActualWeightedScore10 / eligibleGpaCredits : null;
  const projectedGpa =
    projectedEligibleCredits > 0
      ? totalProjectedWeightedGrade4 / projectedEligibleCredits
      : actualGpa;
  const projectedGpa10 =
    projectedEligibleCredits > 0
      ? totalProjectedWeightedScore10 / projectedEligibleCredits
      : actualGpa10;

  return {
    actualGpa,
    actualGpa10,
    projectedGpa,
    projectedGpa10,
    targetPlanGpa4: projectedGpa,
    targetPlanGpa10: projectedGpa10,
    totalRegisteredCredits,
    completedCredits,
    eligibleGpaCredits,
    courseCount: courses.length,
    completedCourseCount,
    inProgressCourseCount,
    notStartedCourseCount,
    classification: getGpaClassification(actualGpa, settings.classifications),
  };
}

export interface GpaTargetAnalysis {
  currentGpa: number | null;
  completedCredits: number;
  remainingCredits: number;
  targetGpa: number;
  requiredAverageGpa: number | null;
  maxPossibleGpa: number | null;
  isFeasible: boolean;
  alreadyAchieved: boolean;
  message: string;
}

/**
 * Phân tích khả năng đạt GPA mục tiêu (cho học kỳ hoặc tích lũy).
 */
export function analyzeGpaTarget(params: {
  currentGpa: number | null;
  completedCredits: number;
  remainingCredits: number;
  targetGpa: number;
}): GpaTargetAnalysis {
  const { currentGpa, completedCredits, remainingCredits, targetGpa } = params;
  const currentPoints = (currentGpa ?? 0) * completedCredits;
  const totalCredits = completedCredits + remainingCredits;

  if (totalCredits <= 0) {
    return {
      currentGpa,
      completedCredits,
      remainingCredits,
      targetGpa,
      requiredAverageGpa: null,
      maxPossibleGpa: null,
      isFeasible: true,
      alreadyAchieved: false,
      message: 'Chưa có tín chỉ tính GPA nào được đăng ký.',
    };
  }

  if (remainingCredits <= 0) {
    const achieved = (currentGpa ?? 0) + EPSILON >= targetGpa;
    return {
      currentGpa,
      completedCredits,
      remainingCredits: 0,
      targetGpa,
      requiredAverageGpa: null,
      maxPossibleGpa: currentGpa,
      isFeasible: achieved,
      alreadyAchieved: achieved,
      message: achieved
        ? `Tất cả tín chỉ đã hoàn thành. Bạn đã đạt GPA ${(currentGpa ?? 0).toFixed(2)} ≥ mục tiêu ${targetGpa.toFixed(2)}.`
        : `Tất cả tín chỉ đã hoàn thành. GPA đạt ${(currentGpa ?? 0).toFixed(2)}, thấp hơn mục tiêu ${targetGpa.toFixed(2)}.`,
    };
  }

  const targetTotalPoints = targetGpa * totalCredits;
  const neededPoints = targetTotalPoints - currentPoints;
  const requiredAverageGpa = neededPoints / remainingCredits;
  const maxPossibleGpa = (currentPoints + 4.0 * remainingCredits) / totalCredits;

  if (requiredAverageGpa > 4.0 + EPSILON) {
    return {
      currentGpa,
      completedCredits,
      remainingCredits,
      targetGpa,
      requiredAverageGpa,
      maxPossibleGpa,
      isFeasible: false,
      alreadyAchieved: false,
      message: `Không khả thi! Bạn cần trung bình ${requiredAverageGpa.toFixed(2)}/4.00 ở ${remainingCredits} tín chỉ còn lại. GPA tối đa có thể đạt là ${maxPossibleGpa.toFixed(2)}.`,
    };
  }

  if (requiredAverageGpa <= 0) {
    return {
      currentGpa,
      completedCredits,
      remainingCredits,
      targetGpa,
      requiredAverageGpa: 0,
      maxPossibleGpa,
      isFeasible: true,
      alreadyAchieved: true,
      message: `Bạn đã tích lũy đủ điểm để chắc chắn đạt mục tiêu ${targetGpa.toFixed(2)}!`,
    };
  }

  return {
    currentGpa,
    completedCredits,
    remainingCredits,
    targetGpa,
    requiredAverageGpa,
    maxPossibleGpa,
    isFeasible: true,
    alreadyAchieved: false,
    message: `Khả thi! Bạn cần đạt GPA trung bình tối thiểu ${requiredAverageGpa.toFixed(2)}/4.00 trong ${remainingCredits} tín chỉ còn lại.`,
  };
}

export interface CourseGradeScenarioItem {
  courseId: string;
  code: string;
  name: string;
  credits: number;
  suggestedGrade4: number;
  minScore10: number;
}

export interface GradeCombinationScenario {
  name: string;
  description: string;
  resultingGpa: number;
  items: CourseGradeScenarioItem[];
}

/**
 * Gợi ý tổ hợp điểm hệ 4 cho các môn chưa hoàn thành (tính đúng trọng số tín chỉ từng môn).
 */
export function suggestGradeCombinationsForIncompleteCourses(
  courses: Course[],
  targetGpa: number,
  settings: AppSettings = DEFAULT_SETTINGS
): GradeCombinationScenario[] {
  const eligibleCourses = courses.filter((c) => c.includeInGpa && c.credits > 0);
  if (eligibleCourses.length === 0) return [];

  let completedPoints = 0;
  let completedCredits = 0;
  const incompleteCourses: Course[] = [];

  for (const c of eligibleCourses) {
    const res = calculateCourseScore(c.components, c.weightScale ?? settings.defaultWeightScale);
    if (res.status === 'completed' && res.finalScore10 !== null) {
      const g4 = convertScore10ToGrade4(
        res.finalScore10,
        settings.conversionTable,
        settings.roundingBeforeConversion
      ).grade4;
      completedPoints += g4 * c.credits;
      completedCredits += c.credits;
    } else {
      incompleteCourses.push(c);
    }
  }

  if (incompleteCourses.length === 0) return [];

  const remainingCredits = incompleteCourses.reduce((s, c) => s + c.credits, 0);
  const totalCredits = completedCredits + remainingCredits;
  const neededPoints = targetGpa * totalCredits - completedPoints;

  if (neededPoints > 4.0 * remainingCredits + EPSILON) {
    return [];
  }

  const discreteGrades = [4.0, 3.5, 3.0, 2.5, 2.0, 1.5, 1.0];
  const scenarios: GradeCombinationScenario[] = [];

  // Kịch bản 1: Đồng đều nhất (Chọn mức điểm hệ 4 gần nhất đủ đạt mục tiêu cho tất cả các môn)
  const reqAvg = Math.max(0, neededPoints / remainingCredits);
  const baseGrade =
    discreteGrades.slice().reverse().find((g) => g + EPSILON >= reqAvg) ?? 4.0;

  const uniformItems: CourseGradeScenarioItem[] = incompleteCourses.map((c) => ({
    courseId: c.id,
    code: c.code,
    name: c.name,
    credits: c.credits,
    suggestedGrade4: baseGrade,
    minScore10: getMinScore10ForGrade4(baseGrade, settings.conversionTable),
  }));

  // Tinh chỉnh giảm từng môn ít tín chỉ nếu tổng điểm vượt xa mức cần thiết
  let currentComboPoints = uniformItems.reduce(
    (s, item) => s + item.suggestedGrade4 * item.credits,
    0
  );
  const sortedByCreditsAsc = [...uniformItems].sort((a, b) => a.credits - b.credits);
  for (const item of sortedByCreditsAsc) {
    const lowerGrades = discreteGrades.filter((g) => g < item.suggestedGrade4);
    for (const lg of lowerGrades) {
      const diff = (item.suggestedGrade4 - lg) * item.credits;
      if (currentComboPoints - diff + EPSILON >= neededPoints) {
        currentComboPoints -= diff;
        item.suggestedGrade4 = lg;
        item.minScore10 = getMinScore10ForGrade4(lg, settings.conversionTable);
      }
    }
  }

  scenarios.push({
    name: 'Kịch bản Cân bằng',
    description: 'Phân bổ đều mức điểm hợp lý giữa các môn học còn lại',
    resultingGpa: (completedPoints + currentComboPoints) / totalCredits,
    items: uniformItems,
  });

  // Kịch bản 2: Ưu tiên môn nhiều tín chỉ đạt điểm cao (A/A+) để gánh môn ít tín chỉ
  if (incompleteCourses.length > 1) {
    const heavyItems: CourseGradeScenarioItem[] = incompleteCourses.map((c) => ({
      courseId: c.id,
      code: c.code,
      name: c.name,
      credits: c.credits,
      suggestedGrade4: 4.0,
      minScore10: getMinScore10ForGrade4(4.0, settings.conversionTable),
    }));

    let heavyPoints = heavyItems.reduce((s, i) => s + i.suggestedGrade4 * i.credits, 0);
    // Giảm điểm cho các môn ít tín chỉ trước
    const ascItems = [...heavyItems].sort((a, b) => a.credits - b.credits);
    for (const item of ascItems) {
      for (const g of [3.5, 3.0, 2.5, 2.0]) {
        if (g >= item.suggestedGrade4) continue;
        const diff = (item.suggestedGrade4 - g) * item.credits;
        if (heavyPoints - diff + EPSILON >= neededPoints) {
          heavyPoints -= diff;
          item.suggestedGrade4 = g;
          item.minScore10 = getMinScore10ForGrade4(g, settings.conversionTable);
        }
      }
    }

    scenarios.push({
      name: 'Tập trung môn nhiều tín chỉ',
      description: 'Đầu tư điểm cao ở môn nhiều tín chỉ để giảm áp lực cho các môn còn lại',
      resultingGpa: (completedPoints + heavyPoints) / totalCredits,
      items: heavyItems,
    });
  }

  return scenarios;
}

export interface AllocatedCourseTarget {
  courseId: string;
  targetGrade4: number;
  targetScore10: number;
  requiredComponentScores: Record<string, number>;
  isCourseFeasible: boolean;
  isLocked?: boolean;
}

export interface SemesterTargetAllocationResult {
  targetSemesterGpa: number;
  achievableGpa4: number | null;
  achievableGpa10: number | null;
  isFeasible: boolean;
  allocations: AllocatedCourseTarget[];
}

/**
 * Tự động phân bổ mục tiêu GPA (hệ 4 & hệ 10) cho từng môn chưa hoàn thành trong học kỳ
 * dựa trên mục tiêu GPA học kỳ, số tín chỉ và các điểm thành phần đã nhập.
 * Hỗ trợ môn được TICK (khóa mục tiêu cố định): giữ nguyên GPA môn đã set,
 * tự động cân đối và ước tính GPA cho các môn CHƯA TICK còn lại để vừa đủ mục tiêu học kỳ.
 */
export function allocateCourseTargetsForSemester(
  courses: Course[],
  targetSemesterGpa: number,
  settings: AppSettings = DEFAULT_SETTINGS
): SemesterTargetAllocationResult {
  const clampedTarget = Math.min(4.0, Math.max(0.0, targetSemesterGpa));

  // Lấy các mức điểm hệ 4 chuẩn từ bảng quy đổi, sắp xếp tăng dần từ thấp đến cao
  const levelMap = new Map<number, number>();
  for (const rule of settings.conversionTable) {
    const existing = levelMap.get(rule.grade4);
    if (existing === undefined || rule.minScore10 < existing) {
      levelMap.set(rule.grade4, rule.minScore10);
    }
  }
  if (!levelMap.has(0)) {
    levelMap.set(0, 0);
  }
  const levels = Array.from(levelMap.entries())
    .map(([grade4, minScore10]) => ({ grade4, minScore10 }))
    .sort((a, b) => a.grade4 - b.grade4);

  let completedPoints4 = 0;
  let completedPoints10 = 0;
  let completedCredits = 0;

  let lockedPoints4 = 0;
  let lockedPoints10 = 0;
  let lockedCredits = 0;
  const lockedAllocations: AllocatedCourseTarget[] = [];

  interface CandidateState {
    course: Course;
    scale: number;
    maxPossibleScore10: number;
    minPossibleScore10: number;
    levelIdx: number;
    maxFeasibleIdx: number;
    minFeasibleIdx: number;
  }

  const candidates: CandidateState[] = [];
  const nonGpaIncomplete: Course[] = [];

  for (const course of courses) {
    const scale = course.weightScale ?? settings.defaultWeightScale ?? 10;
    const calc = calculateCourseScore(course.components, scale);

    if (calc.status === 'completed' && calc.finalScore10 !== null) {
      if (course.includeInGpa && course.credits > 0) {
        const g4 = convertScore10ToGrade4(
          calc.finalScore10,
          settings.conversionTable,
          settings.roundingBeforeConversion
        ).grade4;
        completedPoints4 += g4 * course.credits;
        completedPoints10 += calc.finalScore10 * course.credits;
        completedCredits += course.credits;
      }
      continue;
    }

    if (!course.includeInGpa || course.credits <= 0) {
      nonGpaIncomplete.push(course);
      continue;
    }

    // Nếu môn này được khóa mục tiêu (isTargetLocked === true)
    if (course.isTargetLocked) {
      const hasTarget4 = course.targetGrade4 !== null && course.targetGrade4 !== undefined;
      const hasTarget10 = course.targetScore10 !== null && course.targetScore10 !== undefined;

      let targetGrade4 = 3.5;
      let targetScore10 = 8.0;

      if (hasTarget4) {
        targetGrade4 = course.targetGrade4 as number;
        targetScore10 = hasTarget10
          ? (course.targetScore10 as number)
          : getMinScore10ForGrade4(targetGrade4, settings.conversionTable);
      } else if (hasTarget10) {
        targetScore10 = course.targetScore10 as number;
        targetGrade4 = convertScore10ToGrade4(
          targetScore10,
          settings.conversionTable,
          settings.roundingBeforeConversion
        ).grade4;
      }

      lockedPoints4 += targetGrade4 * course.credits;
      lockedPoints10 += targetScore10 * course.credits;
      lockedCredits += course.credits;

      const targetCalc = calculateTargetScore({
        components: course.components,
        targetScore10,
        weightScale: scale,
      });

      lockedAllocations.push({
        courseId: course.id,
        targetGrade4,
        targetScore10,
        requiredComponentScores: targetCalc.requiredByComponent,
        isCourseFeasible: targetCalc.isFeasible,
        isLocked: true,
      });
      continue;
    }

    // Môn chưa khóa (unlocked candidate) -> đưa vào thuật toán tự động cân đối
    const probeMax = calculateTargetScore({
      components: course.components,
      targetScore10: 10,
      weightScale: scale,
    });
    const maxPossibleScore10 = probeMax.isValid ? probeMax.maxPossibleScore10 : 10;
    const minPossibleScore10 = probeMax.isValid ? probeMax.minPossibleScore10 : 0;

    let maxFeasibleIdx = 0;
    let minFeasibleIdx = 0;
    for (let i = 0; i < levels.length; i++) {
      if (levels[i].minScore10 <= maxPossibleScore10 + EPSILON) {
        maxFeasibleIdx = i;
      }
      if (levels[i].minScore10 <= minPossibleScore10 + EPSILON) {
        minFeasibleIdx = i;
      }
    }

    // Ước tính mức điểm trung bình cần cho phần môn chưa khóa còn lại
    const remainingCredits = courses
      .filter((c) => c.includeInGpa && c.credits > 0 && !c.isTargetLocked)
      .reduce((s, c) => s + c.credits, 0);
    const totalCreditsEstimate = completedCredits + lockedCredits + remainingCredits;
    const remainingPointsNeeded =
      clampedTarget * totalCreditsEstimate - completedPoints4 - lockedPoints4;
    const estimatedNeededAvg =
      remainingCredits > 0 ? remainingPointsNeeded / remainingCredits : clampedTarget;

    let bestInitIdx = minFeasibleIdx;
    let bestDist = Infinity;
    for (let i = minFeasibleIdx; i <= maxFeasibleIdx; i++) {
      const dist = Math.abs(levels[i].grade4 - estimatedNeededAvg);
      if (
        dist < bestDist - EPSILON ||
        (Math.abs(dist - bestDist) < EPSILON && levels[i].grade4 >= estimatedNeededAvg)
      ) {
        bestDist = dist;
        bestInitIdx = i;
      }
    }

    candidates.push({
      course,
      scale,
      maxPossibleScore10,
      minPossibleScore10,
      levelIdx: bestInitIdx,
      maxFeasibleIdx,
      minFeasibleIdx,
    });
  }

  const incompleteCredits = candidates.reduce((s, c) => s + c.course.credits, 0);
  const totalCredits = completedCredits + lockedCredits + incompleteCredits;

  if (totalCredits <= 0) {
    return {
      targetSemesterGpa: clampedTarget,
      achievableGpa4: null,
      achievableGpa10: null,
      isFeasible: true,
      allocations: [...lockedAllocations],
    };
  }

  const computeTotals = () => {
    let pts4 = completedPoints4 + lockedPoints4;
    let pts10 = completedPoints10 + lockedPoints10;
    for (const c of candidates) {
      const lvl = levels[c.levelIdx];
      pts4 += lvl.grade4 * c.course.credits;
      pts10 += lvl.minScore10 * c.course.credits;
    }
    return {
      gpa4: pts4 / totalCredits,
      gpa10: pts10 / totalCredits,
      pts4,
    };
  };

  const getReqScoreForLevel = (c: CandidateState, idx: number): number => {
    const t = calculateTargetScore({
      components: c.course.components,
      targetScore10: levels[idx].minScore10,
      weightScale: c.scale,
    });
    return t.isValid && t.requiredScore !== null ? t.requiredScore : levels[idx].minScore10;
  };

  // Nếu có các môn chưa khóa cần điều chỉnh:
  if (candidates.length > 0) {
    // Bước 1: Nếu tổng GPA hiện tại chưa đạt mục tiêu -> nâng từng môn dễ đạt nhất lên 1 nấc
    while (computeTotals().gpa4 + EPSILON < clampedTarget) {
      let bestCand: CandidateState | null = null;
      let lowestReq = Infinity;

      for (const c of candidates) {
        if (c.levelIdx >= c.maxFeasibleIdx) continue;
        const req = getReqScoreForLevel(c, c.levelIdx + 1);
        if (
          req < lowestReq - EPSILON ||
          (Math.abs(req - lowestReq) < EPSILON &&
            bestCand !== null &&
            c.course.credits > bestCand.course.credits)
        ) {
          lowestReq = req;
          bestCand = c;
        }
      }

      if (!bestCand) break;
      bestCand.levelIdx += 1;
    }

    // Bước 2: Nếu tổng GPA dư so với mục tiêu -> hạ bớt môn có điểm yêu cầu cao nhất mà vẫn giữ GPA >= mục tiêu
    while (true) {
      const { pts4 } = computeTotals();
      let bestDrop: CandidateState | null = null;
      let bestDropScore = -Infinity;

      for (const c of candidates) {
        if (c.levelIdx <= c.minFeasibleIdx) continue;
        const curLvl = levels[c.levelIdx];
        const nextLower = levels[c.levelIdx - 1];
        const diffPts = (curLvl.grade4 - nextLower.grade4) * c.course.credits;
        const newGpa4 = (pts4 - diffPts) / totalCredits;
        if (newGpa4 + EPSILON < clampedTarget) continue;

        const req = getReqScoreForLevel(c, c.levelIdx);
        // Ưu tiên hạ môn đang cao hơn mục tiêu nhiều nhất, sau đó tới môn khó đạt nhất
        const excessOverTarget = curLvl.grade4 - clampedTarget;
        const dropPriority = excessOverTarget * 100 + req;
        if (dropPriority > bestDropScore) {
          bestDropScore = dropPriority;
          bestDrop = c;
        }
      }

      if (!bestDrop) break;
      bestDrop.levelIdx -= 1;
    }
  }

  const finalTotals = computeTotals();
  const isFeasible = finalTotals.gpa4 + EPSILON >= clampedTarget;

  const candidateAllocations: AllocatedCourseTarget[] = candidates.map((c) => {
    const chosen = levels[c.levelIdx];
    const targetCalc = calculateTargetScore({
      components: c.course.components,
      targetScore10: chosen.minScore10,
      weightScale: c.scale,
    });
    return {
      courseId: c.course.id,
      targetGrade4: chosen.grade4,
      targetScore10: chosen.minScore10,
      requiredComponentScores: targetCalc.requiredByComponent,
      isCourseFeasible: targetCalc.isFeasible,
      isLocked: false,
    };
  });

  // Giữ nguyên mục tiêu cho các môn 0 tín chỉ / không tính GPA nếu chưa có thì gợi ý mức 5.0 (đạt)
  const nonGpaAllocations: AllocatedCourseTarget[] = [];
  for (const c of nonGpaIncomplete) {
    const scale = c.weightScale ?? settings.defaultWeightScale ?? 10;
    const t10 = c.targetScore10 ?? 5.0;
    const t4 =
      c.targetGrade4 ??
      convertScore10ToGrade4(t10, settings.conversionTable, settings.roundingBeforeConversion).grade4;
    const targetCalc = calculateTargetScore({
      components: c.components,
      targetScore10: t10,
      weightScale: scale,
    });
    nonGpaAllocations.push({
      courseId: c.id,
      targetGrade4: t4,
      targetScore10: t10,
      requiredComponentScores: targetCalc.requiredByComponent,
      isCourseFeasible: targetCalc.isFeasible,
      isLocked: c.isTargetLocked ?? false,
    });
  }

  const allocations = [...candidateAllocations, ...lockedAllocations, ...nonGpaAllocations];

  return {
    targetSemesterGpa: clampedTarget,
    achievableGpa4: finalTotals.gpa4,
    achievableGpa10: finalTotals.gpa10,
    isFeasible,
    allocations,
  };
}
