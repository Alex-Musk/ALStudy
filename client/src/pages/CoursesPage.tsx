import React, { useMemo, useState } from 'react';
import {
  Search,
  Filter,
} from 'lucide-react';
import { AppSettings, Course, CourseStatus, Semester } from '../types';
import { calculateCourseScore } from '../lib/gradeCalculator';
import { CourseTable } from '../components/CourseTable';
import {DistributionChart} from '../components/GradeReports';
interface CoursesPageProps {
  semesters: Semester[];
  courses: Course[];
  settings: AppSettings;
}

export const CoursesPage: React.FC<CoursesPageProps> = ({
  semesters,
  courses,
  settings,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [semesterFilter, setSemesterFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | CourseStatus>('all');
  const [gpaFilter, setGpaFilter] = useState<'all' | 'gpa_only' | 'non_gpa' | 'retake'>('all');
  const semesterNameMap = useMemo(() => {
    const map = new Map<string, string>([['unassigned','· Chưa xếp kỳ']]);
    semesters.forEach((s) => map.set(s.id, "· "+s.name+(s.stage==="planned"?" (dự kiến)":s.stage==="ready"?" (chờ điểm)":"")));
    return map;
  }, [semesters]);

  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      if (semesterFilter !== 'all' && c.semesterId !== semesterFilter) return false;

      const q = searchQuery.trim().toLowerCase();
      if (q && !c.code.toLowerCase().includes(q) && !c.name.toLowerCase().includes(q)) {
        return false;
      }

      if (statusFilter !== 'all') {
        const calc = calculateCourseScore(
          c.components,
          c.weightScale ?? settings.defaultWeightScale
        );
        if (calc.status !== statusFilter) return false;
      }

      if (gpaFilter === 'gpa_only' && (!c.includeInGpa || c.credits === 0)) return false;
      if (gpaFilter === 'non_gpa' && c.includeInGpa && c.credits > 0) return false;
      if (gpaFilter === 'retake' && !c.isRetake) return false;

      return true;
    });
  }, [courses, semesterFilter, searchQuery, statusFilter, gpaFilter, settings.defaultWeightScale]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F291E]">
            Toàn bộ môn học ({filteredCourses.length}/{courses.length})
          </h1>
<p className="text-xs">Chỉ xem · Biểu đồ cập nhật theo bộ lọc.</p>
</div>
      </div>

      {/* Bộ lọc tìm kiếm */}
      <div className="bg-[#FFFFFF] border border-[#C8DED0] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#3F5C4F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo mã môn, tên môn..."
            aria-label="Tìm kiếm môn học"
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-xs sm:text-sm text-[#0F291E] placeholder-[#3F5C4F]/60"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-[#3F5C4F] shrink-0" />
          <select
            aria-label="Lọc theo học kỳ"
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-xs sm:text-sm text-[#0F291E]"
          >
            <option value="all">Tất cả học kỳ</option><option value="unassigned">Chưa xếp kỳ</option>
            {semesters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.academicYear})
              </option>
            ))}
          </select>
        </div>

        <select
          aria-label="Lọc theo trạng thái"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | CourseStatus)}
          className="w-full px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-xs sm:text-sm text-[#0F291E]"
        >
          <option value="all">Mọi trạng thái điểm</option>
          <option value="completed">Hoàn thành</option>
          <option value="in_progress">Đang học</option>
          <option value="not_started">Chưa có điểm</option>
        </select>

        <select
          aria-label="Lọc theo điều kiện GPA"
          value={gpaFilter}
          onChange={(e) =>
            setGpaFilter(e.target.value as 'all' | 'gpa_only' | 'non_gpa' | 'retake')
          }
          className="w-full px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-xs sm:text-sm text-[#0F291E]"
        >
          <option value="all">Tất cả loại môn học</option>
          <option value="gpa_only">Môn có tính GPA (&gt; 0 TC)</option>
          <option value="non_gpa">Môn không tính GPA / 0 TC</option>
          <option value="retake">Môn học lại / Cải thiện</option>
        </select>
      </div>
<section className="paper">
<CourseTable courses={filteredCourses} settings={settings} semesterNames={semesterNameMap}/>
</section>
<DistributionChart courses={filteredCourses} settings={settings}/>
</div>);}
