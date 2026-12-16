import React, { useState, useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';
import {
  ArrowLeft,
  Target,
  Sliders,
  Lock,
  Equal,
  Plus,
  X,
  AlertTriangle,
  CheckCircle2,
  Layers,
  FileText,
  Calculator,
  Copy,
  Trash2,
  Info,
} from 'lucide-react';
import {
  AppSettings,
  ComponentPresetType,
  Course,
  ScoreComponent,
  Semester,
  SubScoreComponent,
  TargetCalcMode,
} from '../types';
import { COMPONENT_PRESETS } from '../lib/defaults';
import {
  calculateCourseScore,
  calculateTargetScore,
  convertScore10ToGrade4,
  formatCompactWeights,
  getMinScore10ForGrade4,
  resolveEffectiveComponentScore,
  validateScoreValue,
} from '../lib/gradeCalculator';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface CourseDetailViewProps {
  course: Course;
  semesters: Semester[];
  allCourses: Course[];
  settings: AppSettings;
  onBack: () => void;
  onUpdateCourse: (courseId: string, patch: Partial<Omit<Course, 'id'>>, immediate?: boolean) => void;
  onDeleteCourse: (courseId: string) => void;
  onCopyStructure: (sourceCourseId: string, targetCourseId: string) => void;
}

export const CourseDetailView: React.FC<CourseDetailViewProps> = ({
  course,
  semesters,
  allCourses,
  settings,
  onBack,
  onUpdateCourse,
  onDeleteCourse,
  onCopyStructure,
}) => {
  const locked=semesters.some(s=>s.id===course.semesterId && s.stage==='studying');
  const [activeSubTab, setActiveSubTab] = useState<'calc' | 'subcomponents' | 'info'>('calc');
  const [calcMode, setCalcMode] = useState<TargetCalcMode>('equal');
  const [lockedScores, setLockedScores] = useState<Record<string, string>>({});
  const [simulatedScores, setSimulatedScores] = useState<Record<string, number>>({});
  const [scoreInputErrors, setScoreInputErrors] = useState<Record<string, string>>({});
  const [selectedPreset, setSelectedPreset] = useState<ComponentPresetType>('assignment');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [copySourceId, setCopySourceId] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const weightScale = course.weightScale ?? settings.defaultWeightScale ?? 10;
  const targetScore10 = course.targetScore10 ?? 8.0;

  const courseScoreRes = useMemo(
    () => calculateCourseScore(course.components, weightScale),
    [course.components, weightScale]
  );

  // Chuyển lockedScores dạng string sang number | null
  const parsedLockedScores = useMemo(() => {
    const out: Record<string, number | null> = {};
    if (calcMode !== 'locked') return out;
    for (const [k, val] of Object.entries(lockedScores)) {
      if (val.trim() === '') {
        out[k] = null;
      } else {
        const num = Number(val);
        if (!Number.isNaN(num)) {
          out[k] = num;
        }
      }
    }
    return out;
  }, [lockedScores, calcMode]);

  // Giá trị mặc định cho thanh trượt mô phỏng (Chế độ 3)
  const effectiveSimulatedScores = useMemo(() => {
    const out: Record<string, number> = {};
    for (const comp of course.components) {
      const resolved = resolveEffectiveComponentScore(comp);
      if (resolved.isComplete && resolved.officialScore !== null) {
        out[comp.id] = resolved.officialScore;
      } else if (simulatedScores[comp.id] !== undefined) {
        out[comp.id] = simulatedScores[comp.id];
      } else {
        out[comp.id] = 8.0;
      }
    }
    return out;
  }, [course.components, simulatedScores]);

  const targetCalcRes = useMemo(
    () =>
      calculateTargetScore({
        components: course.components,
        targetScore10,
        weightScale,
        lockedScores: calcMode === 'locked' ? parsedLockedScores : {},
        simulatedScores: effectiveSimulatedScores,
      }),
    [course.components, targetScore10, weightScale, calcMode, parsedLockedScores, effectiveSimulatedScores]
  );

  // Quy đổi kết quả sang hệ 4
  const displayedFinalScore10 =
    calcMode === 'simulate' && !courseScoreRes.finalScore10
      ? targetCalcRes.simulatedFinalScore10
      : courseScoreRes.finalScore10 !== null
      ? courseScoreRes.finalScore10
      : courseScoreRes.projectedScore10 !== null
      ? courseScoreRes.projectedScore10
      : targetScore10;

  const gradeConversion = useMemo(() => {
    if (displayedFinalScore10 === null || displayedFinalScore10 === undefined) return null;
    return convertScore10ToGrade4(
      displayedFinalScore10,
      settings.conversionTable,
      settings.roundingBeforeConversion
    );
  }, [displayedFinalScore10, settings.conversionTable, settings.roundingBeforeConversion]);

  // Cập nhật trọng số của 1 thành phần
  const handleWeightChange = (compId: string, rawWeight: string) => {
    const num = rawWeight === '' ? 0 : Number(rawWeight);
    if (Number.isNaN(num) || num < 0) return;
    const nextComponents = course.components.map((c) =>
      c.id === compId ? { ...c, weight: num } : c
    );
    onUpdateCourse(course.id, { components: nextComponents });
  };

  // Cập nhật điểm thực tế của 1 thành phần
  const handleScoreChange = (compId: string, rawValue: string) => {
    if (rawValue.trim() === '') {
      setScoreInputErrors((prev) => {
        const clone = { ...prev };
        delete clone[compId];
        return clone;
      });
      const nextComponents = course.components.map((c) =>
        c.id === compId ? { ...c, score: null } : c
      );
      onUpdateCourse(course.id, { components: nextComponents });
      return;
    }

    const num = Number(rawValue);
    const check = validateScoreValue(num);
    if (!check.isValid) {
      setScoreInputErrors((prev) => ({
        ...prev,
        [compId]: check.error || 'Điểm phải từ 0 đến 10',
      }));
      return;
    }

    setScoreInputErrors((prev) => {
      const clone = { ...prev };
      delete clone[compId];
      return clone;
    });

    const nextComponents = course.components.map((c) =>
      c.id === compId ? { ...c, score: num } : c
    );
    onUpdateCourse(course.id, { components: nextComponents });
  };

  // Thêm thành phần điểm mới
  const handleAddComponent = () => {
    const preset =
      COMPONENT_PRESETS.find((p) => p.type === selectedPreset) || COMPONENT_PRESETS[0];
    const newComp: ScoreComponent = {
      id: `comp-${uuidv4()}`,
      name: preset.name,
      shortLabel: preset.shortLabel,
      type: preset.type,
      weight: preset.defaultWeight,
      score: null,
      subWeightScale: 10,
      subComponents: [],
    };
    onUpdateCourse(
      course.id,
      { components: [...course.components, newComp] },
      true
    );
  };

  const handleRemoveComponent = (compId: string) => {
    if (course.components.length <= 1) return;
    onUpdateCourse(
      course.id,
      { components: course.components.filter((c) => c.id !== compId) },
      true
    );
  };

  // Quản lý thành phần con (Sub-components)
  const handleAddSubComponent = (parentId: string) => {
    const nextComponents = course.components.map((c) => {
      if (c.id !== parentId) return c;
      const existingSubs = c.subComponents || [];
      const newSub: SubScoreComponent = {
        id: `sub-${uuidv4()}`,
        name: `${c.name} #${existingSubs.length + 1}`,
        weight: existingSubs.length === 0 ? 5 : 2,
        score: null,
      };
      return {
        ...c,
        subWeightScale: c.subWeightScale ?? 10,
        subComponents: [...existingSubs, newSub],
      };
    });
    onUpdateCourse(course.id, { components: nextComponents }, true);
  };

  const handleUpdateSubComponent = (
    parentId: string,
    subId: string,
    patch: Partial<SubScoreComponent>
  ) => {
    const nextComponents = course.components.map((c) => {
      if (c.id !== parentId) return c;
      const nextSubs = (c.subComponents || []).map((s) =>
        s.id === subId ? { ...s, ...patch } : s
      );
      return { ...c, subComponents: nextSubs };
    });
    onUpdateCourse(course.id, { components: nextComponents });
  };

  const handleDeleteSubComponent = (parentId: string, subId: string) => {
    const nextComponents = course.components.map((c) => {
      if (c.id !== parentId) return c;
      return {
        ...c,
        subComponents: (c.subComponents || []).filter((s) => s.id !== subId),
      };
    });
    onUpdateCourse(course.id, { components: nextComponents }, true);
  };

  const handleTargetGrade4Select = (g4Str: string) => {
    const g4 = Number(g4Str);
    const min10 = getMinScore10ForGrade4(g4, settings.conversionTable);
    onUpdateCourse(course.id, {
      targetGrade4: g4,
      targetScore10: min10,
    });
  };

  const triggerManualSaveFeedback = () => {
    onUpdateCourse(course.id, { components: course.components }, true);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="space-y-3">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFFFFF] hover:bg-[#F6FBF8] text-xs font-medium text-[#3F5C4F] hover:text-[#0F291E] border border-[#C8DED0] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại
          </button>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#0F291E] flex flex-wrap items-center gap-2.5">
              <span>
                {course.code} - {course.name}
              </span>
              <span className="text-xs font-medium px-2.5 py-0.5 rounded-md bg-[#F6FBF8] text-[#3F5C4F] border border-[#C8DED0]">
                {course.credits} tín chỉ
              </span>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-[#1A7C58]/20 text-[#1A7C58] border border-[#1A7C58]/40">
                Trọng số: {formatCompactWeights(course.components, weightScale)}
              </span>
              {!course.includeInGpa || course.credits === 0 ? (
                <span className="text-xs font-medium px-2.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 border border-amber-500/30">
                  Không tính GPA
                </span>
              ) : null}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {locked?<span className="code">Đã khóa danh sách môn</span>:<button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFFFFF] hover:bg-red-600/20 text-xs font-medium text-red-700 border border-[#C8DED0] hover:border-red-500/50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Xóa môn
          </button>}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#C8DED0] pb-3">
        <button
          type="button"
          onClick={() => setActiveSubTab('calc')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeSubTab === 'calc'
              ? 'bg-[#1A7C58] text-white shadow-xs'
              : 'bg-[#FFFFFF] text-[#3F5C4F] hover:text-[#0F291E] border border-[#C8DED0]'
          }`}
        >
          <Calculator className="w-4 h-4" />
          Nhập điểm
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('subcomponents')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeSubTab === 'subcomponents'
              ? 'bg-[#1A7C58] text-white shadow-xs'
              : 'bg-[#FFFFFF] text-[#3F5C4F] hover:text-[#0F291E] border border-[#C8DED0]'
          }`}
        >
          <Layers className="w-4 h-4" />
          Điểm thành phần con
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('info')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeSubTab === 'info'
              ? 'bg-[#1A7C58] text-white shadow-xs'
              : 'bg-[#FFFFFF] text-[#3F5C4F] hover:text-[#0F291E] border border-[#C8DED0]'
          }`}
        >
          <FileText className="w-4 h-4" />
          Thông tin môn
        </button>
      </div>

      {/* Cảnh báo nếu tổng trọng số khác thang chuẩn */}
      {!courseScoreRes.isValidWeight && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-700">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm space-y-1">
            <div className="font-semibold">
              Cảnh báo trọng số: Tổng trọng số hiện tại bằng {courseScoreRes.totalWeight} thay vì thang chuẩn {weightScale}!
            </div>
            <p className="text-amber-700/90">
              Hệ thống không tự động chuẩn hóa trọng số sai và sẽ tạm ngưng tính điểm tổng kết chính thức cho đến khi tổng trọng số bằng đúng {weightScale}. Vui lòng điều chỉnh các ô trọng số bên dưới.
            </p>
          </div>
        </div>
      )}

      {/* TAB 1: ĐIỂM & TÍNH TOÁN (3 cột chuẩn theo Mockup) */}
      {activeSubTab === 'calc' && (
        <div className="space-y-3">
<div className="score-layout">
            <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#C8DED0] rounded-xl p-4 flex flex-col justify-between space-y-4">
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#0F291E]">Điểm thành phần</h2>
                  <span className="text-[11px] text-[#3F5C4F]">Thang 0.0 – 10.0</span>
                </div>

                <div className="space-y-3">
                  {course.components.map((comp) => {
                    const resolved = resolveEffectiveComponentScore(comp);
                    const hasSubs = comp.subComponents && comp.subComponents.length > 0;
                    const errMsg = scoreInputErrors[comp.id];
                    const requiredForThis = targetCalcRes.requiredByComponent[comp.id];
                    const isLocked =
                      calcMode === 'locked' &&
                      parsedLockedScores[comp.id] !== undefined &&
                      parsedLockedScores[comp.id] !== null;

                    return (
                      <div
                        key={comp.id}
                        className="p-2.5 rounded-lg bg-[#E3F4EC] border border-[#C8DED0] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-medium text-[#3F5C4F]">
                            Điểm {comp.name.toLowerCase()} ({comp.weight})
                          </label>

                          {hasSubs ? (
                            <button
                              type="button"
                              onClick={() => setActiveSubTab('subcomponents')}
                              className="px-2.5 py-1 rounded bg-[#F6FBF8] border border-[#C8DED0] text-xs font-semibold text-[#1A7C58] hover:text-[#136345]"
                            >
                              {resolved.officialScore !== null
                                ? `${resolved.officialScore.toFixed(2)} (Nhóm con)`
                                : resolved.projectedScore !== null
                                ? `~${resolved.projectedScore.toFixed(2)} (Đang nhập)`
                                : 'Nhập nhóm con →'}
                            </button>
                          ) : (
                            <input
                              type="number"
                              min={0}
                              max={10}
                              step="0.1"
                              placeholder="Chưa nhập"
                              aria-label={`Điểm ${comp.name}`}
                              value={comp.score === null ? '' : comp.score}
                              onChange={(e) => handleScoreChange(comp.id, e.target.value)}
                              className="w-28 px-3 py-1.5 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-xs font-semibold text-[#0F291E] placeholder-[#3F5C4F]/50 text-right"
                            />
                          )}
                        </div>

                        {/* Phân biệt rõ: Điểm thực tế / Điểm giả định / Điểm cần đạt */}
                        <div className="flex items-center justify-between text-[11px]">
                          {resolved.isComplete && resolved.officialScore !== null ? (
                            <span className="text-emerald-700 font-medium">
                              ● Điểm thực tế đã nhập: {resolved.officialScore.toFixed(2)}
                            </span>
                          ) : isLocked ? (
                            <span className="text-amber-700 font-medium">
                              ● Điểm giả định (đã khóa): {Number(parsedLockedScores[comp.id]).toFixed(2)}
                            </span>
                          ) : requiredForThis !== undefined && targetCalcRes.isValid ? (
                            <span
                              className={`font-medium ${
                                requiredForThis > 10 ? 'text-red-700' : 'text-[#1A7C58]'
                              }`}
                            >
                              ◎ Điểm cần đạt tối thiểu: {Math.max(0, requiredForThis).toFixed(2)}
                            </span>
                          ) : (
                            <span className="text-[#3F5C4F]/70">○ Chưa có điểm (—)</span>
                          )}
                        </div>

                        {errMsg && <p className="text-[11px] text-red-700">{errMsg}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-[#C8DED0] flex items-center justify-between text-xs text-[#3F5C4F]">
                <span>Điểm đã tích lũy:</span>
                <span className="font-bold text-[#0F291E]">
                  {courseScoreRes.currentAccumulatedScore10.toFixed(2)} / 10.00
                </span>
              </div>
            </div>
<div className="space-y-3">
<details className="paper"><summary>Trọng số thành phần</summary>
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#0F291E]">Cách tính</h2>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-[#3F5C4F]">Thang chuẩn:</span>
                    <select
                      aria-label="Thang tổng trọng số chuẩn"
                      value={weightScale}
                      onChange={(e) =>
                        onUpdateCourse(course.id, { weightScale: Number(e.target.value) }, true)
                      }
                      className="px-2 py-1 rounded bg-[#F6FBF8] border border-[#C8DED0] text-xs font-semibold text-[#0F291E]"
                    >
                      <option value={10}>10</option>
                      <option value={100}>100</option>
                    </select>
                  </div>
                </div>

                {/* Danh sách thành phần và ô nhập trọng số ngắn (VD: 2, 2, 6) */}
                <div className="space-y-2.5">
                  {course.components.map((comp) => (
                    <div
                      key={comp.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#E3F4EC] border border-[#C8DED0]"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className="w-2 h-2 rounded-full bg-[#1A7C58] shrink-0" />
                        <input
                          type="text"
                          value={comp.name}
                          onChange={(e) => {
                            const next = course.components.map((c) =>
                              c.id === comp.id ? { ...c, name: e.target.value } : c
                            );
                            onUpdateCourse(course.id, { components: next });
                          }}
                          className="bg-transparent text-xs font-medium text-[#0F291E] truncate w-full border-none focus:outline-none"
                          title="Nhấn để đổi tên thành phần"
                        />
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="number"
                          min={0}
                          max={weightScale}
                          step="0.5"
                          aria-label={`Trọng số ${comp.name}`}
                          value={comp.weight}
                          onChange={(e) => handleWeightChange(comp.id, e.target.value)}
                          className="w-14 px-2 py-1 rounded bg-[#F6FBF8] border border-[#C8DED0] text-center text-xs font-bold text-[#0F291E]"
                        />
                        {course.components.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveComponent(comp.id)}
                            aria-label={`Xóa thành phần ${comp.name}`}
                            className="p-1 rounded text-[#3F5C4F] hover:text-red-700 hover:bg-red-500/15 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Thêm thành phần mới (Bài tập, Quiz, Thực hành, Đồ án...) */}
                <div className="pt-2 border-t border-[#C8DED0]/60 flex items-center gap-2">
                  <select
                    aria-label="Chọn loại thành phần điểm cần thêm"
                    value={selectedPreset}
                    onChange={(e) => setSelectedPreset(e.target.value as ComponentPresetType)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-xs text-[#0F291E]"
                  >
                    {COMPONENT_PRESETS.map((p) => (
                      <option key={p.type} value={p.type}>
                        + {p.name} ({p.shortLabel})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddComponent}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F6FBF8] hover:bg-[#1A7C58] text-xs font-medium text-[#0F291E] border border-[#C8DED0] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Thêm
                  </button>
                </div>
              </div>

              {/* Footer Trọng số */}
              <div className="pt-3 border-t border-[#C8DED0] flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs">
                  <Info className="w-3.5 h-3.5 text-[#1A7C58]" />
                  <span
                    className={`font-semibold ${
                      courseScoreRes.isValidWeight ? 'text-[#3F5C4F]' : 'text-amber-700'
                    }`}
                  >
                    Tổng: {courseScoreRes.totalWeight} / {weightScale}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={triggerManualSaveFeedback}
                  className="px-3.5 py-1.5 rounded-lg bg-[#1A7C58] hover:bg-[#136345] text-xs font-semibold text-white transition-colors shadow-xs"
                >
                  {savedNotice ? 'Đã lưu!' : 'Lưu thay đổi'}
                </button>
              </div>
</details>
<details className="paper"><summary>Mục tiêu & mô phỏng</summary>
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#0F291E]">Tính toán mục tiêu</h2>
                  <Target className="w-4 h-4 text-[#1A7C58]" />
                </div>

                {/* Chọn mục tiêu Hệ 4 hoặc Hệ 10 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-[#3F5C4F] mb-1">
                      Mục tiêu GPA môn (Hệ 4)
                    </label>
                    <select
                      aria-label="Mục tiêu GPA môn hệ 4"
                      value={course.targetGrade4 ?? 3.5}
                      onChange={(e) => handleTargetGrade4Select(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-xs font-semibold text-[#0F291E]"
                    >
                      {settings.conversionTable
                        .filter((r) => r.grade4 > 0)
                        .map((rule) => (
                          <option key={rule.id} value={rule.grade4}>
                            {rule.grade4.toFixed(2)} ({rule.letterGrade} - ≥{rule.minScore10})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#3F5C4F] mb-1">
                      Mục tiêu Hệ 10 (Tùy chỉnh)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      step="0.1"
                      aria-label="Mục tiêu điểm hệ 10"
                      value={targetScore10}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val) && val >= 0 && val <= 10) {
                          const conv = convertScore10ToGrade4(
                            val,
                            settings.conversionTable,
                            settings.roundingBeforeConversion
                          );
                          onUpdateCourse(course.id, {
                            targetScore10: val,
                            targetGrade4: conv.grade4,
                          });
                        }
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-xs font-bold text-[#0F291E]"
                    />
                  </div>
                </div>

                {/* Khung thông báo kết quả tính mục tiêu (giống hộp xanh lá trong Mockup) */}
                <div
                  className={`p-3.5 rounded-xl border text-xs leading-relaxed ${
                    !targetCalcRes.isValid
                      ? 'bg-red-500/15 border-red-400/40 text-red-700'
                      : targetCalcRes.isComplete
                      ? 'bg-[#1A7C58]/20 border-[#1A7C58]/50 text-[#0F291E]'
                      : targetCalcRes.isFeasible
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-700'
                      : 'bg-red-500/15 border-red-400/40 text-red-700'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {targetCalcRes.isFeasible ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <p className="font-semibold">{targetCalcRes.message}</p>
                      {!targetCalcRes.isComplete && targetCalcRes.isValid && (
                        <p className="text-[11px] opacity-90">
                          Điểm tối đa có thể đạt: <strong>{targetCalcRes.maxPossibleScore10.toFixed(2)}</strong> | Điểm tối thiểu: <strong>{targetCalcRes.minPossibleScore10.toFixed(2)}</strong>
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3 Chế độ khi còn thành phần chưa nhập */}
                {!targetCalcRes.isComplete && (
                  <div className="space-y-3 pt-1">
                    <div className="text-[11px] font-medium text-[#3F5C4F]">
                      Chế độ phân tích các thành phần chưa nhập:
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCalcMode('equal')}
                        className={`flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                          calcMode === 'equal'
                            ? 'bg-[#1A7C58] text-white border-[#1A7C58]'
                            : 'bg-[#E3F4EC] text-[#3F5C4F] border-[#C8DED0] hover:text-[#136345]'
                        }`}
                      >
                        <Equal className="w-3 h-3" />
                        1. Chia đều
                      </button>
                      <button
                        type="button"
                        onClick={() => setCalcMode('locked')}
                        className={`flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                          calcMode === 'locked'
                            ? 'bg-[#1A7C58] text-white border-[#1A7C58]'
                            : 'bg-[#E3F4EC] text-[#3F5C4F] border-[#C8DED0] hover:text-[#136345]'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        2. Khóa điểm
                      </button>
                      <button
                        type="button"
                        onClick={() => setCalcMode('simulate')}
                        className={`flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                          calcMode === 'simulate'
                            ? 'bg-[#1A7C58] text-white border-[#1A7C58]'
                            : 'bg-[#E3F4EC] text-[#3F5C4F] border-[#C8DED0] hover:text-[#136345]'
                        }`}
                      >
                        <Sliders className="w-3 h-3" />
                        3. Mô phỏng
                      </button>
                    </div>

                    {/* Giao diện chi tiết cho Chế độ 2: Khóa điểm giả định */}
                    {calcMode === 'locked' && (
                      <div className="p-3 rounded-lg bg-[#E3F4EC] border border-[#C8DED0] space-y-2">
                        <div className="text-[11px] text-[#3F5C4F]">
                          Nhập điểm dự kiến muốn khóa cho một số ô trống, các ô còn lại sẽ tự tính lại:
                        </div>
                        {course.components
                          .filter((c) => !resolveEffectiveComponentScore(c).isComplete)
                          .map((comp) => (
                            <div
                              key={comp.id}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="text-[#0F291E]">{comp.name} ({comp.weight}):</span>
                              <input
                                type="number"
                                min={0}
                                max={10}
                                step="0.1"
                                placeholder={
                                  targetCalcRes.requiredByComponent[comp.id] !== undefined
                                    ? `Cần ${targetCalcRes.requiredByComponent[comp.id].toFixed(2)}`
                                    : 'Tự động tính'
                                }
                                value={lockedScores[comp.id] ?? ''}
                                onChange={(e) =>
                                  setLockedScores((prev) => ({
                                    ...prev,
                                    [comp.id]: e.target.value,
                                  }))
                                }
                                className="w-28 px-2 py-1 rounded bg-[#F6FBF8] border border-[#C8DED0] text-right text-xs text-amber-700 font-semibold"
                              />
                            </div>
                          ))}
                      </div>
                    )}

                    {/* Giao diện chi tiết cho Chế độ 3: Mô phỏng kịch bản bằng Slider */}
                    {calcMode === 'simulate' && (
                      <div className="p-3 rounded-lg bg-[#E3F4EC] border border-[#C8DED0] space-y-2.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#3F5C4F]">Kéo thanh trượt để thử kịch bản:</span>
                          <span className="font-bold text-[#1A7C58]">
                            Tổng kết mô phỏng:{' '}
                            {targetCalcRes.simulatedFinalScore10 !== null
                              ? targetCalcRes.simulatedFinalScore10.toFixed(2)
                              : '—'}
                          </span>
                        </div>
                        {course.components
                          .filter((c) => !resolveEffectiveComponentScore(c).isComplete)
                          .map((comp) => {
                            const val = effectiveSimulatedScores[comp.id] ?? 8.0;
                            return (
                              <div key={comp.id} className="space-y-1">
                                <div className="flex justify-between text-xs">
                                  <span className="text-[#0F291E]">
                                    {comp.name} (trọng số {comp.weight})
                                  </span>
                                  <span className="font-bold text-[#1A7C58]">
                                    {val.toFixed(1)} điểm
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={10}
                                  step="0.1"
                                  value={val}
                                  onChange={(e) =>
                                    setSimulatedScores((prev) => ({
                                      ...prev,
                                      [comp.id]: Number(e.target.value),
                                    }))
                                  }
                                  className="w-full cursor-pointer"
                                />
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                )}
              </div>
</details></div></div>
          {/* Card Kết quả môn học ở dưới cùng (giống Mockup) */}
          <div className="bg-[#FFFFFF] border border-[#C8DED0] rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#0F291E]">
                {courseScoreRes.status === 'completed'
                  ? 'Kết quả môn (Chính thức)'
                  : calcMode === 'simulate'
                  ? 'Kết quả môn (Đang mô phỏng kịch bản)'
                  : 'Kết quả môn (Dự kiến / Mục tiêu)'}
              </h3>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-md ${
                  courseScoreRes.status === 'completed'
                    ? 'bg-emerald-500/20 text-emerald-700'
                    : courseScoreRes.status === 'in_progress'
                    ? 'bg-[#1A7C58]/20 text-[#1A7C58]'
                    : 'bg-[#F6FBF8] text-[#3F5C4F]'
                }`}
              >
                {courseScoreRes.status === 'completed'
                  ? 'Hoàn thành'
                  : courseScoreRes.status === 'in_progress'
                  ? 'Đang học'
                  : 'Chưa có điểm'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-3.5 rounded-lg bg-[#E3F4EC] border border-[#C8DED0]">
                <div className="text-xs text-[#3F5C4F]">Điểm tổng kết (Hệ 10)</div>
                <div className="text-2xl font-bold text-[#0F291E] mt-1">
                  {courseScoreRes.finalScore10 !== null
                    ? courseScoreRes.finalScore10.toFixed(2)
                    : calcMode === 'simulate' && targetCalcRes.simulatedFinalScore10 !== null
                    ? `${targetCalcRes.simulatedFinalScore10.toFixed(2)} (mô phỏng)`
                    : courseScoreRes.projectedScore10 !== null
                    ? `${courseScoreRes.projectedScore10.toFixed(2)} (dự kiến)`
                    : `${targetScore10.toFixed(2)} (mục tiêu)`}
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#E3F4EC] border border-[#C8DED0]">
                <div className="text-xs text-[#3F5C4F]">Điểm hệ 4</div>
                <div className="text-2xl font-bold text-[#1A7C58] mt-1">
                  {gradeConversion ? gradeConversion.grade4.toFixed(2) : '—'}
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#E3F4EC] border border-[#C8DED0]">
                <div className="text-xs text-[#3F5C4F]">Đánh giá (Điểm chữ)</div>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="inline-flex items-center justify-center px-3 py-1 rounded-md bg-emerald-500/20 text-emerald-700 font-bold text-sm border border-emerald-500/30">
                    {gradeConversion ? gradeConversion.letterGrade : '—'}
                  </span>
                  <span className="text-xs text-[#3F5C4F]">
                    {gradeConversion ? gradeConversion.classification : ''}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#E3F4EC] border border-[#C8DED0]">
                <div className="text-xs text-[#3F5C4F]">Điểm thực tế đã tích lũy</div>
                <div className="text-2xl font-bold text-[#0F291E] mt-1">
                  {courseScoreRes.currentAccumulatedScore10.toFixed(2)}{' '}
                  <span className="text-xs font-normal text-[#3F5C4F]">/ 10.0</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: NHÓM THÀNH PHẦN CON */}
      {activeSubTab === 'subcomponents' && (
        <div className="bg-[#FFFFFF] border border-[#C8DED0] rounded-xl p-4 space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#0F291E]">
              Điểm thành phần con (Bài tập, Quiz, Lab...)
            </h2>
            <p className="text-xs text-[#3F5C4F] mt-0.5">
              Ví dụ: Thành phần "Quá trình (trọng số 2)" có thể gồm nhiều cột bài tập/quiz nhỏ có trọng số nội bộ. Khi nhập đủ các cột con, điểm thành phần cha sẽ tự động được tính.
            </p>
          </div>

          <div className="space-y-4">
            {course.components.map((comp) => {
              const subs = comp.subComponents || [];
              const subScale = comp.subWeightScale ?? 10;
              const subWeightSum = subs.reduce((s, item) => s + item.weight, 0);
              const resolved = resolveEffectiveComponentScore(comp);

              return (
                <div
                  key={comp.id}
                  className="p-4 rounded-xl bg-[#E3F4EC] border border-[#C8DED0] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-sm font-bold text-[#0F291E]">
                        {comp.name} (Trọng số môn: {comp.weight}/{weightScale})
                      </span>
                      {subs.length > 0 && (
                        <span className="ml-3 text-xs text-[#1A7C58] font-medium">
                          Điểm nhóm:{' '}
                          {resolved.officialScore !== null
                            ? resolved.officialScore.toFixed(2)
                            : resolved.projectedScore !== null
                            ? `~${resolved.projectedScore.toFixed(2)} (dự kiến)`
                            : '—'}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddSubComponent(comp.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A7C58] hover:bg-[#136345] text-xs font-medium text-white transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Thêm cột điểm con cho {comp.name}
                    </button>
                  </div>

                  {subs.length === 0 ? (
                    <p className="text-xs text-[#3F5C4F]/75 italic">
                      Thành phần này đang nhập điểm trực tiếp ({comp.score ?? '—'}). Nhấn nút bên trên nếu bạn muốn chia nhỏ thành nhiều bài tập/quiz con.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {subs.map((sub) => (
                        <div
                          key={sub.id}
                          className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 p-2 rounded-lg bg-[#FFFFFF] border border-[#C8DED0]"
                        >
                          <div className="sm:col-span-5">
                            <input
                              type="text"
                              value={sub.name}
                              onChange={(e) =>
                                handleUpdateSubComponent(comp.id, sub.id, { name: e.target.value })
                              }
                              className="w-full px-2.5 py-1 rounded bg-[#F6FBF8] border border-[#C8DED0] text-xs text-[#0F291E]"
                            />
                          </div>
                          <div className="sm:col-span-3 flex items-center gap-1.5">
                            <span className="text-xs text-[#3F5C4F]">Trọng số:</span>
                            <input
                              type="number"
                              min={0}
                              max={subScale}
                              step="0.5"
                              value={sub.weight}
                              onChange={(e) =>
                                handleUpdateSubComponent(comp.id, sub.id, {
                                  weight: Number(e.target.value),
                                })
                              }
                              className="w-16 px-2 py-1 rounded bg-[#F6FBF8] border border-[#C8DED0] text-xs text-center font-semibold text-[#0F291E]"
                            />
                          </div>
                          <div className="sm:col-span-3 flex items-center gap-1.5">
                            <span className="text-xs text-[#3F5C4F]">Điểm:</span>
                            <input
                              type="number"
                              min={0}
                              max={10}
                              step="0.1"
                              placeholder="—"
                              value={sub.score === null ? '' : sub.score}
                              onChange={(e) => {
                                const val =
                                  e.target.value.trim() === '' ? null : Number(e.target.value);
                                if (val !== null && (val < 0 || val > 10)) return;
                                handleUpdateSubComponent(comp.id, sub.id, { score: val });
                              }}
                              className="w-20 px-2 py-1 rounded bg-[#F6FBF8] border border-[#C8DED0] text-xs text-right font-semibold text-[#0F291E]"
                            />
                          </div>
                          <div className="sm:col-span-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleDeleteSubComponent(comp.id, sub.id)}
                              className="p-1 rounded text-[#3F5C4F] hover:text-red-700"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                      <div className="flex items-center justify-between text-xs pt-1">
                        <span
                          className={
                            Math.abs(subWeightSum - subScale) < 1e-5
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }
                        >
                          Tổng trọng số nội bộ: {subWeightSum} / {subScale}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: THÔNG TIN & CẤU HÌNH MÔN */}
      {activeSubTab === 'info' && (
        <div className="bg-[#FFFFFF] border border-[#C8DED0] rounded-xl p-4 space-y-4">
          <h2 className="text-base font-bold text-[#0F291E]">Thông tin & Cấu hình môn học</h2>

          <fieldset disabled={locked} className="space-y-3 disabled:opacity-75">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#3F5C4F] mb-1">Mã môn học</label>
              <input
                type="text"
                value={course.code}
                onChange={(e) =>
                  onUpdateCourse(course.id, { code: e.target.value.toUpperCase() })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-sm text-[#0F291E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3F5C4F] mb-1">Tên môn học</label>
              <input
                type="text"
                value={course.name}
                onChange={(e) => onUpdateCourse(course.id, { name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-sm text-[#0F291E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3F5C4F] mb-1">
                Số tín chỉ (Hỗ trợ 0 TC)
              </label>
              <input
                type="number"
                min={0}
                max={30}
                value={course.credits}
                onChange={(e) =>
                  onUpdateCourse(course.id, { credits: Math.max(0, Number(e.target.value)) })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-sm text-[#0F291E]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3F5C4F] mb-1">Thuộc học kỳ</label>
              <select
                value={course.semesterId}
                onChange={(e) => {
                  onUpdateCourse(course.id, { semesterId: e.target.value }, true);
                  onBack();
                }}
                className="w-full px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-sm text-[#0F291E]"
              >
                {semesters.filter(s=>s.id===course.semesterId || (!course.majorId && s.stage!=='studying')).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.academicYear})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center pt-5">
              <label className="flex items-center gap-2.5 cursor-pointer text-sm text-[#0F291E]">
                <input
                  type="checkbox"
                  checked={course.includeInGpa}
                  onChange={(e) =>
                    onUpdateCourse(course.id, { includeInGpa: e.target.checked }, true)
                  }
                  className="w-4 h-4 rounded"
                />
                <span>Tính môn học này vào GPA</span>
              </label>
            </div>

            <div className="flex items-center pt-5">
              <label className="flex items-center gap-2.5 cursor-pointer text-sm text-[#0F291E]">
                <input
                  type="checkbox"
                  checked={Boolean(course.isRetake)}
                  onChange={(e) =>
                    onUpdateCourse(course.id, { isRetake: e.target.checked }, true)
                  }
                  className="w-4 h-4 rounded"
                />
                <span>Là môn học lại / cải thiện điểm</span>
              </label>
            </div>
          </div>

          {course.isRetake && (
            <div>
              <label className="block text-xs font-medium text-[#3F5C4F] mb-1">
                Mã môn học gốc / tương đương cần thay thế:
              </label>
              <input
                type="text"
                value={course.retakeOfCourseCode ?? ''}
                onChange={(e) =>
                  onUpdateCourse(course.id, {
                    retakeOfCourseCode: e.target.value.trim().toUpperCase() || null,
                  })
                }
                placeholder={`Để trống nếu trùng mã ${course.code}`}
                className="w-full max-w-md px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-sm text-[#0F291E]"
              />
            </div>
          )}

          </fieldset>
          {/* Sao chép cấu trúc đánh giá từ môn khác */}
          <div className="pt-3 border-t border-[#C8DED0]">
            <label className="block text-xs font-medium text-[#3F5C4F] mb-2">
              Sao chép cấu trúc trọng số từ một môn học khác:
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={copySourceId}
                onChange={(e) => setCopySourceId(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-xs text-[#0F291E]"
              >
                <option value="">-- Chọn môn học nguồn --</option>
                {allCourses
                  .filter((c) => c.id !== course.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} - {c.name} ({formatCompactWeights(c.components, c.weightScale)})
                    </option>
                  ))}
              </select>
              <button
                type="button"
                disabled={!copySourceId}
                onClick={() => {
                  if (copySourceId) {
                    onCopyStructure(copySourceId, course.id);
                    setCopySourceId('');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1A7C58] hover:bg-[#136345] disabled:opacity-40 text-xs font-semibold text-white transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                Áp dụng cấu trúc
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          onDeleteCourse(course.id);
          onBack();
        }}
        title={`Xóa môn học ${course.code}?`}
        description={`Bạn có chắc chắn muốn xóa môn "${course.code} - ${course.name}" không? Toàn bộ điểm thành phần đã nhập của môn này sẽ bị xóa.`}
      />
    </div>
  );
};
