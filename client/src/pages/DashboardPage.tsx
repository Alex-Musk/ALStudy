import {useMemo,useState,useEffect} from 'react';
import {BookOpen, CalendarDays, Pencil, Plus, Target, GraduationCap} from 'lucide-react';
import { AppSettings, Course, Semester } from '../types';
import {
  calculateCourseScore,
  calculateCumulativeGpa,
  calculateSemesterGpa,
} from '../lib/gradeCalculator';
import { CourseTable } from '../components/CourseTable';
import { isLocked } from '../lib/curriculum';
import { SemesterChart } from '../components/GradeReports';

interface DashboardPageProps {
  semesters: Semester[];
  courses: Course[];
  settings: AppSettings;
  selectedSemesterId: string;
  onSelectSemesterId: (id: string) => void;
  onSelectCourse: (courseId: string) => void;
  onOpenAddCourse: () => void;
  onOpenEditSemester: (semester: Semester) => void;
  onSaveTarget:(id:string,value:number)=>void;
  onUpdateCourse:(id:string,patch:Partial<Course>,immediate:boolean)=>void;
  onOpenAddSemester: () => void;
}

const TARGET_PRESETS = [3.0, 3.2, 3.5, 3.6, 3.8];

export const DashboardPage: React.FC<DashboardPageProps> = ({
  semesters,
  courses,
  settings,
  selectedSemesterId,
  onSelectSemesterId,
  onSelectCourse,
  onOpenAddCourse,
  onOpenEditSemester,
  onSaveTarget,onUpdateCourse,
  onOpenAddSemester,
}) => {
  const activeSemester = useMemo(
    () => semesters.find((s) => s.id === selectedSemesterId) ?? semesters[semesters.length-1],
    [semesters, selectedSemesterId]
  );

  const activeTargetGpa =
    activeSemester?.targetSemesterGpa ?? settings.targetSemesterGpa ?? 3.5;

  const [targetInputStr, setTargetInputStr] = useState<string>(activeTargetGpa.toFixed(2));

  useEffect(() => {
    setTargetInputStr(activeTargetGpa.toFixed(2));
  }, [activeTargetGpa, activeSemester?.id]);

  const semesterCourses = useMemo(() => {
    if (!activeSemester) return courses;
    return courses.filter((c) => c.semesterId === activeSemester.id);
  }, [courses, activeSemester]);

  const ongoing=semesterCourses.filter(c=>calculateCourseScore(c.components,c.weightScale??settings.defaultWeightScale).status!=='completed');
  const semesterSummary = useMemo(
    () => calculateSemesterGpa(semesterCourses, settings),
    [semesterCourses, settings]
  );

  const started = useMemo(()=>semesters.filter(isLocked),[semesters]);
  const enrolled = useMemo(()=>courses.filter(c=>started.some(s=>s.id===c.semesterId)),[started,courses]);
  const cumulativeSummary = useMemo(
    () => calculateCumulativeGpa(enrolled, started, settings),
    [enrolled, started, settings]
  );

  if (!activeSemester) return <section className="paper text-center">
    <h1>Chưa có học kỳ trong bảng điểm</h1>
    <button className="primary mt-4" onClick={onOpenAddSemester}>Chọn học kỳ từ kế hoạch</button>
  </section>;

  const {completedCourseCount,courseCount,totalRegisteredCredits,completedCredits} = semesterSummary;
  const progress = courseCount ? completedCourseCount/courseCount : 0;
  return <div className="journal">
    <div className="lineup">
      <h1>Tổng quan học kỳ</h1>
      <div className="flex gap-2 max-w-full">
        <label className="picker"><CalendarDays size={17}/>
          <select aria-label="Chọn học kỳ" value={activeSemester.id} onChange={e=>{
            onSelectSemesterId(e.target.value);
          }}>
            {semesters.map(s=><option key={s.id} value={s.id}>{s.name} · {s.academicYear}{isLocked(s)?'':' · Chờ nhập điểm'}</option>)}
          </select>
        </label>
        <button className="soft" aria-label="Sửa học kỳ" title="Sửa học kỳ" onClick={()=>onOpenEditSemester(activeSemester)}><Pencil size={16}/></button>
      </div>
    </div>
    <div className="spread">
      <section className="paper">
        <h2><GraduationCap/> Tổng hợp điểm</h2>
        <div className="results">
          <div className="ring" style={{background:'conic-gradient(#1a9769 '+progress*360+'deg,#e2f1e9 0)'}}>
            <div><b>{completedCourseCount}/{courseCount}</b><small>Môn hoàn thành</small></div>
          </div>
          <div className="numbers">
            {[semesterSummary,cumulativeSummary].map((report,i)=>
              <p key={i}><span>{i?'GPA tích lũy':'GPA học kỳ'}
                {report.actualGpa!==null && <small className="block">{report.classification} · {report.actualGpa10?.toFixed(2)}/10</small>}
                {report.actualGpa===null && report.projectedGpa!==null && <small className="block">Dự kiến</small>}
              </span><b>{(report.actualGpa??report.projectedGpa)?.toFixed(2)??'—'}</b></p>)}
            <p>Tín chỉ hoàn thành <b>{completedCredits}/{totalRegisteredCredits}</b></p>
            <p>Tín chỉ tích lũy <b>{cumulativeSummary.completedCredits}</b></p>
          </div>
        </div>
      </section>
      <section className="paper goals">
        <h2><Target/> Mục tiêu GPA học kỳ</h2>
        <form onSubmit={e=>{e.preventDefault();onSaveTarget(activeSemester.id,Number(targetInputStr))}}>
          <div className="goal-row">
            <input type="number" aria-label="GPA mục tiêu" required min="0" max="4" step=".01" value={targetInputStr} onChange={e=>setTargetInputStr(e.target.value)}/>
            <span>/ 4.00</span>
            <button className="primary">Lưu mục tiêu</button>
          </div>
          <div className="presets">{TARGET_PRESETS.map(n=><button type="button" key={n} aria-pressed={Number(targetInputStr)===n} onClick={()=>setTargetInputStr(n.toFixed(2))}>{n.toFixed(1)}</button>)}</div>
        </form>
        <p role="status">Mục tiêu hiện tại: <b>{activeTargetGpa.toFixed(2)}</b> / 4.00</p>
      </section>
    </div>
    <section className="paper subjects">
      <div className="lineup">
        <h2><BookOpen/> {isLocked(activeSemester)?'Môn đang học':'Môn chờ nhập điểm'} <small>{ongoing.length}</small></h2>
        <button className="primary" onClick={onOpenAddCourse}><Plus size={17}/>Thêm vào kho</button></div>

      <p className="text-xs my-3 text-[#3F5C4F]">{!isLocked(activeSemester) && 'Điểm đầu tiên sẽ khóa danh sách môn của kỳ. '}Nhập điểm hệ 10 rồi nhấn Enter hoặc rời ô để lưu. Chọn tên môn để xem chi tiết.</p>
      {ongoing.length ? <CourseTable courses={ongoing} settings={settings} onSelectCourse={onSelectCourse}
        onSave={(course,components)=>onUpdateCourse(course.id,{components},true)}/>
        : <p className="py-4 text-center">{courseCount?'Đã hoàn thành tất cả các môn trong kỳ! 🌱':'Chưa có môn học trong kỳ này.'}</p>}
    </section>
    {!!started.length && <SemesterChart courses={enrolled} settings={settings} semesters={started}/>}
  </div>;
};

