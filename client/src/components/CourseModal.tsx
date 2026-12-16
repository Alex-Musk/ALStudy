import React, { useEffect, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { Copy, Plus, Trash2, AlertCircle } from 'lucide-react';
import {categories,pool} from '../lib/curriculum';
import { Category, Course, ScoreComponent, Semester } from '../types';
import { ModalDialog } from './ModalDialog';
import { createDefaultComponents, COMPONENT_PRESETS } from '../lib/defaults';
import { formatCompactWeights, validateComponentWeights } from '../lib/gradeCalculator';

interface CourseModalProps {
  open: boolean;
  onClose: () => void;
  semesters: Semester[];
  existingCourses: Course[];
  defaultSemesterId: string;
  defaultWeightScale: number;
  editingCourse?: Course | null;
  onSave: (payload: {
    category: Category;
    semesterId: string;
    code: string;
    name: string;
    credits: number;
    includeInGpa: boolean;
    weightScale: number;
    components: ScoreComponent[];
    targetScore10: number | null;
    targetGrade4: number | null;
    isRetake: boolean;
    retakeOfCourseCode: string | null;
    notes: string;
  }) => void;
}

const WEIGHT_TEMPLATES: Array<{ label: string; weights: [number, number, number] }> = [
  { label: '2-2-6 (Mặc định)', weights: [2, 2, 6] },
  { label: '1-3-6', weights: [1, 3, 6] },
  { label: '2-3-5', weights: [2, 3, 5] },
  { label: '3-2-5', weights: [3, 2, 5] },
  { label: '0-0-10 (Chỉ thi CK)', weights: [0, 0, 10] },
];

export const CourseModal: React.FC<CourseModalProps> = ({
  open,
  onClose,
  semesters,
  existingCourses,
  defaultSemesterId,
  defaultWeightScale,
  editingCourse,
  onSave,
}) => {
  const [semesterId, setSemesterId] = useState(defaultSemesterId);
  const [category,setCategory]=useState<Category>('general');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [credits, setCredits] = useState<number>(3);
  const [includeInGpa, setIncludeInGpa] = useState<boolean>(true);
  const [weightScale, setWeightScale] = useState<number>(defaultWeightScale || 10);
  const [components, setComponents] = useState<ScoreComponent[]>(() =>
    createDefaultComponents('new')
  );
  const [targetGrade4, setTargetGrade4] = useState<number>(3.5);
  const [targetScore10, setTargetScore10] = useState<number>(8.0);
  const [isRetake, setIsRetake] = useState<boolean>(false);
  const [retakeOfCourseCode, setRetakeOfCourseCode] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [copySourceId, setCopySourceId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCategory(editingCourse?.category??'general');
    setCopySourceId('');
    if (editingCourse) {
      setSemesterId(editingCourse.semesterId);
      setCode(editingCourse.code);
      setName(editingCourse.name);
      setCredits(editingCourse.credits);
      setIncludeInGpa(editingCourse.includeInGpa);
      setWeightScale(editingCourse.weightScale ?? defaultWeightScale ?? 10);
      setComponents(structuredClone(editingCourse.components));
      setTargetGrade4(editingCourse.targetGrade4 ?? 3.5);
      setTargetScore10(editingCourse.targetScore10 ?? 8.0);
      setIsRetake(Boolean(editingCourse.isRetake));
      setRetakeOfCourseCode(editingCourse.retakeOfCourseCode ?? '');
      setNotes(editingCourse.notes ?? '');
    } else {
      setSemesterId(defaultSemesterId || semesters[0]?.id || '');
      setCode('');
      setName('');
      setCredits(3);
      setIncludeInGpa(true);
      setWeightScale(defaultWeightScale || 10);
      setComponents(createDefaultComponents(`new-${Date.now()}`));
      setTargetGrade4(3.5);
      setTargetScore10(8.0);
      setIsRetake(false);
      setRetakeOfCourseCode('');
      setNotes('');
    }
  }, [open, editingCourse, defaultSemesterId, defaultWeightScale, semesters]);

  const applyTemplate = (weights: [number, number, number]) => {
    setWeightScale(10);
    setComponents([
      {
        id: `comp-${uuidv4()}`,
        name: 'Quá trình',
        shortLabel: 'QT',
        type: 'process',
        weight: weights[0],
        score: editingCourse?.components[0]?.score ?? null,
        subWeightScale: 10,
        subComponents: [],
      },
      {
        id: `comp-${uuidv4()}`,
        name: 'Giữa kỳ',
        shortLabel: 'GK',
        type: 'midterm',
        weight: weights[1],
        score: editingCourse?.components[1]?.score ?? null,
        subWeightScale: 10,
        subComponents: [],
      },
      {
        id: `comp-${uuidv4()}`,
        name: 'Cuối kỳ',
        shortLabel: 'CK',
        type: 'final',
        weight: weights[2],
        score: editingCourse?.components[2]?.score ?? null,
        subWeightScale: 10,
        subComponents: [],
      },
    ]);
  };

  const handleCopyFromCourse = (sourceId: string) => {
    setCopySourceId(sourceId);
    const source = existingCourses.find((c) => c.id === sourceId);
    if (!source) return;
    setWeightScale(source.weightScale ?? 10);
    setComponents(
      source.components.map((c) => ({
        ...c,
        id: `comp-${uuidv4()}`,
        score: null,
        subComponents: c.subComponents
          ? c.subComponents.map((s) => ({ ...s, id: `sub-${uuidv4()}`, score: null }))
          : [],
      }))
    );
  };

  const weightValidation = validateComponentWeights(components, weightScale);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setError('Vui lòng nhập mã môn học (ví dụ: IT001, MA006).');
      return;
    }
    if (!name.trim()) {
      setError('Vui lòng nhập tên môn học.');
      return;
    }
    if (Number.isNaN(credits) || credits < 0 || credits > 30) {
      setError('Số tín chỉ phải từ 0 đến 30.');
      return;
    }
    if (components.length === 0) {
      setError('Môn học cần có ít nhất 1 thành phần đánh giá.');
      return;
    }

    if(!isRetake && existingCourses.some(c=>c.id!==editingCourse?.id && c.code.toUpperCase()===code.trim().toUpperCase())){
      setError('Mã môn đã có trong chương trình. Nếu học lại, hãy chọn Học lại trong phần nâng cao.');
      return;
    }
    onSave({
      category,semesterId,
      code: code.trim().toUpperCase(),
      name: name.trim(),
      credits: Number(credits),
      includeInGpa,
      weightScale: Number(weightScale) || 10,
      components,
      targetScore10,
      targetGrade4,
      isRetake,
      retakeOfCourseCode: isRetake && retakeOfCourseCode.trim() ? retakeOfCourseCode.trim().toUpperCase() : null,
      notes: notes.trim(),
    });
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={editingCourse ? `Chỉnh sửa môn: ${editingCourse.code}` : 'Thêm môn học mới'}
      subtitle="Thiết lập thông tin môn học, số tín chỉ và cấu trúc trọng số rút gọn (VD: 2-2-6)"
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/15 border border-red-500/40 text-red-700 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-[#3F5C4F] mb-1">
              Học kỳ <span className="text-red-700">*</span>
            </label>
            <select
              value={semesterId}
              onChange={(e) => setSemesterId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-sm text-[#0F291E]"
            >
              <option value={pool}>Kho môn học</option>
              {semesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.academicYear})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3F5C4F] mb-1">
              Mã môn <span className="text-red-700">*</span>
            </label>
            <input
              type="text"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="VD: IT001, CS101"
              className="w-full px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-sm text-[#0F291E] placeholder-[#3F5C4F]/50 uppercase"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3F5C4F] mb-1">
              Số tín chỉ (hỗ trợ 0 TC) <span className="text-red-700">*</span>
            </label>
            <input
              type="number"
              min={0}
              max={30}
              step={1}
              value={credits}
              onChange={(e) => setCredits(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-sm text-[#0F291E]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#3F5C4F] mb-1">
            Tên môn học <span className="text-red-700">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="VD: Nhập môn lập trình"
            className="w-full px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-sm text-[#0F291E] placeholder-[#3F5C4F]/50"
          />
        </div>

        <label className="block text-xs">Nhóm kiến thức
          <select className="picker w-full mt-1" value={category} onChange={e=>setCategory(e.target.value as Category)}>
            {Object.entries(categories).map(([id,name])=><option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <details className="space-y-3"><summary>Nâng cao · Trọng số, GPA & học lại</summary>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-lg bg-[#F2F7F4] border border-[#C8DED0]">
          <label className="flex items-center gap-2.5 cursor-pointer text-sm text-[#0F291E]">
            <input
              type="checkbox"
              checked={includeInGpa}
              onChange={(e) => setIncludeInGpa(e.target.checked)}
              className="w-4 h-4 rounded border-[#C8DED0]"
            />
            <span>Tính môn học này vào GPA</span>
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer text-sm text-[#0F291E]">
            <input
              type="checkbox"
              checked={isRetake}
              onChange={(e) => setIsRetake(e.target.checked)}
              className="w-4 h-4 rounded border-[#C8DED0]"
            />
            <span>Môn học lại / Cải thiện / Tương đương</span>
          </label>

          {isRetake && (
            <div className="sm:col-span-2 pt-1">
              <label className="block text-xs text-[#3F5C4F] mb-1">
                Mã môn học gốc hoặc môn tương đương cần thay thế (nếu khác mã hiện tại):
              </label>
              <input
                type="text"
                value={retakeOfCourseCode}
                onChange={(e) => setRetakeOfCourseCode(e.target.value.toUpperCase())}
                placeholder={`Mặc định trùng với ${code || 'mã môn này'}`}
                className="w-full px-3 py-1.5 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-xs text-[#0F291E]"
              />
            </div>
          )}
        </div>

        {/* Cấu trúc trọng số */}
        <div className="p-4 rounded-xl bg-[#F2F7F4] border border-[#C8DED0] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-[#0F291E]">
                Trọng số thành phần ({formatCompactWeights(components, weightScale)})
              </div>
              <div className="text-xs text-[#3F5C4F]">
                Nhập dạng rút gọn như 2-2-6, 1-3-6, 2-3-5 (Thang chuẩn: {weightScale})
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-[#3F5C4F]">Thang chuẩn:</label>
              <select
                value={weightScale}
                onChange={(e) => setWeightScale(Number(e.target.value))}
                className="px-2.5 py-1 rounded bg-[#F6FBF8] border border-[#C8DED0] text-xs text-[#0F291E]"
              >
                <option value={10}>10 (Rút gọn 2-2-6)</option>
                <option value={100}>100 (Phần trăm 20-20-60)</option>
              </select>
            </div>
          </div>

          {/* Mẫu nhanh & Sao chép từ môn khác */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {WEIGHT_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => applyTemplate(tpl.weights)}
                className="px-2.5 py-1 rounded text-xs bg-[#FFFFFF] hover:bg-[#1A7C58] text-[#3F5C4F] hover:text-[#136345] border border-[#C8DED0] transition-colors"
              >
                {tpl.label}
              </button>
            ))}
          </div>

          {existingCourses.length > 0 && (
            <div className="flex items-center gap-2 pt-1">
              <Copy className="w-3.5 h-3.5 text-[#1A7C58] shrink-0" />
              <select
                value={copySourceId}
                onChange={(e) => handleCopyFromCourse(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-xs text-[#0F291E]"
              >
                <option value="">-- Sao chép cấu trúc đánh giá từ môn học khác --</option>
                {existingCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} - {c.name} ({formatCompactWeights(c.components, c.weightScale)})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Danh sách thành phần */}
          <div className="space-y-2 pt-1">
            {components.map((comp, idx) => (
              <div key={comp.id} className="flex items-center gap-2">
                <input
                  type="text"
                  value={comp.name}
                  onChange={(e) => {
                    const next = [...components];
                    next[idx] = { ...comp, name: e.target.value };
                    setComponents(next);
                  }}
                  placeholder="Tên thành phần"
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-xs text-[#0F291E]"
                />
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-[#3F5C4F]">Trọng số:</span>
                  <input
                    type="number"
                    min={0}
                    max={weightScale}
                    step="0.5"
                    value={comp.weight}
                    onChange={(e) => {
                      const next = [...components];
                      next[idx] = { ...comp, weight: Number(e.target.value) };
                      setComponents(next);
                    }}
                    className="w-16 px-2 py-1.5 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-xs text-center font-semibold text-[#0F291E]"
                  />
                </div>
                {components.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setComponents(components.filter((_, i) => i !== idx))}
                    aria-label={`Xóa thành phần ${comp.name}`}
                    className="p-1.5 rounded-lg text-[#3F5C4F] hover:text-red-700 hover:bg-red-500/15"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => {
                const preset = COMPONENT_PRESETS[3];
                setComponents([
                  ...components,
                  {
                    id: `comp-${uuidv4()}`,
                    name: `${preset.name} ${components.length + 1}`,
                    shortLabel: preset.shortLabel,
                    type: preset.type,
                    weight: 1,
                    score: null,
                    subWeightScale: 10,
                    subComponents: [],
                  },
                ]);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1A7C58] hover:text-[#0F291E]"
            >
              <Plus className="w-3.5 h-3.5" />
              Thêm thành phần điểm
            </button>

            <span
              className={`text-xs font-medium ${
                weightValidation.isValid ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              Tổng trọng số: {weightValidation.totalWeight} / {weightScale}
            </span>
          </div>

          {!weightValidation.isValid && (
            <p className="text-xs text-amber-700 bg-amber-500/15 border border-amber-500/30 rounded-lg px-3 py-2">
              Cảnh báo: {weightValidation.error} (Bạn vẫn có thể lưu môn học, nhưng hệ thống sẽ chỉ tính điểm chính thức khi tổng trọng số bằng {weightScale}).
            </p>
          )}
        </div>

        </details>
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-[#F6FBF8] text-[#0F291E] border border-[#C8DED0] hover:bg-[#D1EBDE] transition-colors"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-lg text-sm font-medium bg-[#1A7C58] hover:bg-[#136345] text-white transition-colors shadow-sm"
          >
            {editingCourse ? 'Lưu thay đổi' : 'Thêm môn học'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
};
