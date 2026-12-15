import React, { useState } from 'react';
import {
  Calendar,
  Plus,
  Edit3,
  Trash2,
  BookOpen,
  ArrowRight,
  Target,
} from 'lucide-react';
import { AppSettings, Course, Semester } from '../types';
import { calculateSemesterGpa } from '../lib/gradeCalculator';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface SemestersPageProps {
  semesters: Semester[];
  courses: Course[];
  settings: AppSettings;
  onOpenAddSemester: () => void;
  onOpenEditSemester: (semester: Semester) => void;
  onDeleteSemester: (semesterId: string) => void;
  onSelectCourse: (id: string) => void;
  onViewSemesterInDashboard: (semesterId: string) => void;
  onAddCourseToSemester: (semesterId: string) => void;
}

export const SemestersPage: React.FC<SemestersPageProps> = ({
  semesters,
  courses,
  settings,
  onOpenAddSemester,
  onOpenEditSemester,
  onDeleteSemester,
  onSelectCourse, onViewSemesterInDashboard,
  onAddCourseToSemester,
}) => {
  const [deletingSemester, setDeletingSemester] = useState<Semester | null>(null);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F291E]">Quản lý học kỳ</h1>
          <p className="text-xs sm:text-sm text-[#3F5C4F]">
            Thêm, đổi tên, đặt mục tiêu GPA hoặc xóa các học kỳ trong chương trình đào tạo
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddSemester}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1A7C58] hover:bg-[#136345] text-xs sm:text-sm font-semibold text-white transition-colors"
        >
          <Plus className="w-4 h-4" />
          Thêm học kỳ mới
        </button>
      </div>

      {semesters.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#C8DED0] rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-[#3F5C4F]">Chưa có học kỳ nào được tạo.</p>
          <button
            type="button"
            onClick={onOpenAddSemester}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1A7C58] hover:bg-[#136345] text-xs font-semibold text-white"
          >
            <Plus className="w-4 h-4" />
            Tạo học kỳ đầu tiên
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {semesters.map((sem) => {
            const semCourses = courses.filter((c) => c.semesterId === sem.id);
            const summary = calculateSemesterGpa(semCourses, settings);

            return (
              <div
                key={sem.id}
                className="bg-[#FFFFFF] border border-[#C8DED0] rounded-xl p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-lg bg-[#E3F4EC] border border-[#C8DED0] flex items-center justify-center text-[#1A7C58]">
                        <Calendar className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-[#0F291E]">{sem.name}</h2>
                        <div className="text-xs text-[#3F5C4F]">Năm học: {sem.academicYear}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenEditSemester(sem)}
                        aria-label={`Đổi tên ${sem.name}`}
                        className="p-1.5 rounded-lg text-[#3F5C4F] hover:text-[#0F291E] hover:bg-[#F6FBF8] transition-colors"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingSemester(sem)}
                        aria-label={`Xóa ${sem.name}`}
                        className="p-1.5 rounded-lg text-[#3F5C4F] hover:text-red-700 hover:bg-red-500/15 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 pt-1">
                    <div className="p-2.5 rounded-lg bg-[#E3F4EC] border border-[#C8DED0]">
                      <div className="text-[11px] text-[#3F5C4F]">GPA thực tế</div>
                      <div className="text-sm font-bold text-[#0F291E] mt-0.5">
                        {summary.actualGpa !== null && summary.actualGpa10 !== null
                          ? `${summary.actualGpa.toFixed(2)} (${summary.actualGpa10.toFixed(2)})`
                          : '—'}
                      </div>
                      {summary.projectedGpa !== null && summary.projectedGpa10 !== null && (
                        <div className="text-[10px] text-[#1A7C58] mt-0.5">
                          Dự kiến: {summary.projectedGpa.toFixed(2)} ({summary.projectedGpa10.toFixed(2)})
                        </div>
                      )}
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#E3F4EC] border border-[#C8DED0]">
                      <div className="text-[11px] text-[#3F5C4F]">Tín chỉ</div>
                      <div className="text-base font-bold text-[#1A7C58] mt-0.5">
                        {summary.completedCredits}/{summary.totalRegisteredCredits}
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#E3F4EC] border border-[#C8DED0]">
                      <div className="text-[11px] text-[#3F5C4F]">Số môn</div>
                      <div className="text-base font-bold text-[#0F291E] mt-0.5">
                        {summary.courseCount}
                      </div>
                    </div>
                  </div>

                  {sem.targetSemesterGpa !== null && sem.targetSemesterGpa !== undefined && (
                    <div className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-[#E3F4EC]/70 border border-[#C8DED0]/60">
                      <span className="inline-flex items-center gap-1.5 text-[#3F5C4F]">
                        <Target className="w-3.5 h-3.5 text-[#1A7C58]" />
                        Mục tiêu kỳ:
                      </span>
                      <span className="font-semibold text-[#0F291E]">
                        {sem.targetSemesterGpa.toFixed(2)} / 4.00
                      </span>
                    </div>
                  )}
                </div>

                {!!semCourses.length && <details className="semester-list">
                  <summary>Chi tiết môn học ({semCourses.length})</summary>
                  {semCourses.map(c=><button key={c.id} onClick={()=>onSelectCourse(c.id)}>{c.code} · {c.name}</button>)}
                </details>}
                <div className="pt-3 border-t border-[#C8DED0] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onAddCourseToSemester(sem.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F6FBF8] hover:bg-[#D1EBDE] text-xs font-medium text-[#0F291E] border border-[#C8DED0] transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#1A7C58]" />
                    + Thêm môn
                  </button>

                  <button
                    type="button"
                    onClick={() => onViewSemesterInDashboard(sem.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A7C58] hover:bg-[#136345] text-xs font-semibold text-white transition-colors"
                  >
                    Mở học kỳ
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingSemester)}
        onClose={() => setDeletingSemester(null)}
        onConfirm={() => {
          if (deletingSemester) {
            onDeleteSemester(deletingSemester.id);
          }
        }}
        title={`Xóa ${deletingSemester?.name ?? 'học kỳ'}?`}
        description={`Cảnh báo: Khi xóa "${deletingSemester?.name}", toàn bộ ${
          courses.filter((c) => c.semesterId === deletingSemester?.id).length
        } môn học thuộc học kỳ này cũng sẽ bị xóa vĩnh viễn. Bạn có chắc chắn muốn tiếp tục?`}
      />
    </div>
  );
};
