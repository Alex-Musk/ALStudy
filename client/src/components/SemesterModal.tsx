import React, { useEffect, useState } from 'react';
import { Semester } from '../types';
import { ModalDialog } from './ModalDialog';

interface SemesterModalProps {
  open: boolean;
  onClose: () => void;
  editingSemester?: Semester | null;
  onSave: (name: string, academicYear: string, targetGpa: number | null) => void;
}

export const SemesterModal: React.FC<SemesterModalProps> = ({
  open,
  onClose,
  editingSemester,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [academicYear, setAcademicYear] = useState('2024 - 2025');
  const [targetGpa, setTargetGpa] = useState<string>('3.5');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingSemester) {
      setName(editingSemester.name);
      setAcademicYear(editingSemester.academicYear);
      setTargetGpa(
        editingSemester.targetSemesterGpa !== null &&
          editingSemester.targetSemesterGpa !== undefined
          ? String(editingSemester.targetSemesterGpa)
          : '3.5'
      );
    } else {
      setName('');
      setAcademicYear(new Date().getFullYear()+' - '+(new Date().getFullYear()+1));
      setTargetGpa('3.5');
    }
  }, [open, editingSemester]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Vui lòng nhập tên học kỳ (ví dụ: Học kỳ 2).');
      return;
    }
    const parsedTarget = targetGpa.trim() === '' ? null : Number(targetGpa);
    if (parsedTarget !== null && (Number.isNaN(parsedTarget) || parsedTarget < 0 || parsedTarget > 4)) {
      setError('GPA mục tiêu học kỳ phải nằm trong khoảng 0.0 đến 4.0.');
      return;
    }
    onSave(name.trim(), academicYear.trim() || '2024 - 2025', parsedTarget);
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={editingSemester ? 'Chỉnh sửa học kỳ' : 'Thêm học kỳ mới'}
      subtitle="Quản lý thông tin học kỳ, năm học và GPA mục tiêu"
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-500/15 border border-red-500/40 text-red-700 text-xs">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-[#3F5C4F] mb-1">
            Tên học kỳ <span className="text-red-700">*</span>
          </label>
          <input
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="VD: Học kỳ 2, Học kỳ Hè"
            className="w-full px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-sm text-[#0F291E] placeholder-[#3F5C4F]/50"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#3F5C4F] mb-1">Năm học</label>
          <input
            type="text"
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            placeholder="VD: 2024 - 2025"
            className="w-full px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-sm text-[#0F291E]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#3F5C4F] mb-1">
            Mục tiêu GPA học kỳ (Hệ 4)
          </label>
          <input
            type="number"
            min={0}
            max={4}
            step="0.01"
            value={targetGpa}
            onChange={(e) => setTargetGpa(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-sm text-[#0F291E]"
          />
        </div>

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
            className="px-4 py-2 rounded-lg text-sm font-medium bg-[#1A7C58] hover:bg-[#136345] text-white transition-colors"
          >
            {editingSemester ? 'Cập nhật' : 'Tạo học kỳ'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
};
