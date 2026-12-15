import { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,

} from 'recharts';
import {
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  Award,
} from 'lucide-react';
import { AppSettings, Course, Semester } from '../types';
import {
  analyzeGpaTarget,
  calculateCourseScore,
  calculateCumulativeGpa,
  calculateSemesterGpa,
  convertScore10ToGrade4,

} from '../lib/gradeCalculator';
type ReportProps = {courses: Course[]; settings: AppSettings; semesters: Semester[]};
export function SemesterChart({courses,settings,semesters}: ReportProps) {
  const semesterChartData = useMemo(() => {
    return semesters.map((sem) => {
      const semCourses = courses.filter((c) => c.semesterId === sem.id);
      const sum = calculateSemesterGpa(semCourses, settings);
      return {
        name: sem.name + " · " + sem.academicYear,
        actualGpa: sum.actualGpa !== null ? Number(sum.actualGpa.toFixed(2)) : null,
        projectedGpa: sum.projectedGpa !== null ? Number(sum.projectedGpa.toFixed(2)) : null,
        targetGpa: sem.targetSemesterGpa ?? settings.targetSemesterGpa,
        credits: sum.totalRegisteredCredits,
      };
    });
  }, [semesters, courses, settings]);
return (
        <div className="bg-[#FFFFFF] border border-[#C8DED0] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#0F291E] flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#1A7C58]" />
                Biểu đồ GPA theo từng học kỳ
              </h2>
              <p className="text-xs text-[#3F5C4F]">
                So sánh GPA thực tế, GPA dự kiến và ngưỡng mục tiêu
              </p>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart maxBarSize={42} data={semesterChartData} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#C8DED0" opacity={0.45} />
                <XAxis dataKey="name" stroke="#3F5C4F" fontSize={12} />
                <YAxis domain={[0, 4]} stroke="#3F5C4F" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#E3F4EC',
                    borderColor: '#C8DED0',
                    borderRadius: '0.5rem',
                    color: '#0F291E',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', color: '#3F5C4F' }} />
<Bar dataKey="targetGpa" name="Mục tiêu kỳ" fill="#e7b35b" radius={[6,6,0,0]}/>
                <Bar
                  dataKey="actualGpa"
                  name="GPA Thực tế"
                  fill="#1A7C58"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="projectedGpa"
                  name="GPA Dự kiến"
                  fill="#82d7b2"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
);}
const GRADE_COLORS=['#136345','#1a7c58','#279d78','#41ae90','#5abba2','#6c97be','#ae8fcc','#e5ad61','#d87671'];
export function DistributionChart({courses,settings}: Omit<ReportProps,'semesters'>) {
  const gradeDistributionData = useMemo(() => {
    const counts = new Map<string, { label: string; count: number; credits: number; grade4: number }>();
    for (const rule of settings.conversionTable) {
      counts.set(rule.letterGrade, {
        label: `${rule.grade4.toFixed(1)} (${rule.letterGrade})`,
        count: 0,
        credits: 0,
        grade4: rule.grade4,
      });
    }

    for (const course of courses) {
      const calc = calculateCourseScore(
        course.components,
        course.weightScale ?? settings.defaultWeightScale
      );
      const scoreToUse = calc.finalScore10 ?? calc.projectedScore10;
      if (scoreToUse !== null) {
        const conv = convertScore10ToGrade4(
          scoreToUse,
          settings.conversionTable,
          settings.roundingBeforeConversion
        );
        const bucket = counts.get(conv.letterGrade);
        if (bucket) {
          bucket.count += 1;
          bucket.credits += course.credits;
        }
      }
    }

    return Array.from(counts.values());
  }, [courses, settings]);
return (
        <div className="bg-[#FFFFFF] border border-[#C8DED0] rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-[#0F291E]">
              Biểu đồ phân bố điểm các môn học
            </h2>
            <p className="text-xs text-[#3F5C4F]">
              Số lượng môn học ở từng mức điểm hệ 4 (tính các môn đã có điểm thực tế hoặc dự kiến)
            </p>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart maxBarSize={42}
                data={gradeDistributionData}
                margin={{ top: 10, right: 16, left: -12, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#C8DED0" opacity={0.45} />
                <XAxis dataKey="label" stroke="#3F5C4F" fontSize={11} />
                <YAxis allowDecimals={false} stroke="#3F5C4F" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#E3F4EC',
                    borderColor: '#C8DED0',
                    borderRadius: '0.5rem',
                    color: '#0F291E',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Số môn học" radius={[6, 6, 0, 0]}>
                  {gradeDistributionData.map((entry, idx) => (
                    <Cell
                      key={entry.label}
                      fill={GRADE_COLORS[idx % GRADE_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
);}
export function CumulativeGoal({courses,settings,semesters,onUpdateSettings}: ReportProps & {
 onUpdateSettings:(patch:Partial<AppSettings>)=>void
}) {
  const cumulativeSummary = useMemo(
    () => calculateCumulativeGpa(courses, semesters, settings),
    [courses, semesters, settings]
  );
  const remainingGraduationCredits = Math.max(
    0,
    settings.targetTotalCredits - cumulativeSummary.eligibleGpaCredits
  );

  const cumulativeTargetAnalysis = useMemo(
    () =>
      analyzeGpaTarget({
        currentGpa: cumulativeSummary.actualGpa,
        completedCredits: cumulativeSummary.eligibleGpaCredits,
        remainingCredits: remainingGraduationCredits,
        targetGpa: settings.targetCumulativeGpa,
      }),
    [
      cumulativeSummary.actualGpa,
      cumulativeSummary.eligibleGpaCredits,
      remainingGraduationCredits,
      settings.targetCumulativeGpa,
    ]
  );
return (
        <div className="bg-[#FFFFFF] border border-[#C8DED0] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-[#1A7C58]" />
              <h2 className="text-base font-bold text-[#0F291E]">GPA tích lũy mục tiêu</h2>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#3F5C4F]">Tổng TC tốt nghiệp:</span>
              <input
                type="number"
                min={10}
                max={250}
                aria-label="Tổng tín chỉ tốt nghiệp" defaultValue={settings.targetTotalCredits}
                onBlur={e=>{
                  if(!e.target.value || !e.target.validity.valid) e.target.value=String(settings.targetTotalCredits);
                  else onUpdateSettings({targetTotalCredits:Number(e.target.value)});
                }}
                className="w-20 px-2 py-1 rounded bg-[#F6FBF8] border border-[#C8DED0] text-xs font-semibold text-center text-[#0F291E]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-lg bg-[#E3F4EC] border border-[#C8DED0]">
              <div className="text-[11px] text-[#3F5C4F]">Mục tiêu tích lũy</div>
              <input
                type="number"
                min={0}
                max={4}
                step="0.05"
                aria-label="GPA tích lũy mục tiêu" value={settings.targetCumulativeGpa}
                onChange={(e) => {
                  const val = Math.min(4, Math.max(0, Number(e.target.value)));
                  onUpdateSettings({ targetCumulativeGpa: val });
                }}
                className="w-full mt-1 px-2 py-1 rounded bg-[#F6FBF8] border border-[#C8DED0] text-sm font-bold text-[#1A7C58]"
              />
            </div>

            <div className="p-3 rounded-lg bg-[#E3F4EC] border border-[#C8DED0]">
              <div className="text-[11px] text-[#3F5C4F]">GPA tích lũy hiện tại</div>
              <div className="text-base font-bold text-[#0F291E] mt-1">
                {cumulativeSummary.actualGpa !== null && cumulativeSummary.actualGpa10 !== null
                  ? `${cumulativeSummary.actualGpa.toFixed(2)} (${cumulativeSummary.actualGpa10.toFixed(2)})`
                  : 'Chưa có'}
              </div>
              {cumulativeSummary.projectedGpa !== null &&
                cumulativeSummary.projectedGpa10 !== null && (
                  <div className="text-[10px] text-[#1A7C58] mt-0.5">
                    Dự kiến: {cumulativeSummary.projectedGpa.toFixed(2)} (
                    {cumulativeSummary.projectedGpa10.toFixed(2)})
                  </div>
                )}
            </div>

            <div className="p-3 rounded-lg bg-[#E3F4EC] border border-[#C8DED0]">
              <div className="text-[11px] text-[#3F5C4F]">TC tích lũy / Còn lại</div>
              <div className="text-lg font-bold text-[#0F291E] mt-1">
                {cumulativeTargetAnalysis.completedCredits} /{' '}
                {cumulativeTargetAnalysis.remainingCredits}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#E3F4EC] border border-[#C8DED0]">
              <div className="text-[11px] text-[#3F5C4F]">TB cần đạt (còn lại)</div>
              <div className="text-lg font-bold text-[#1A7C58] mt-1">
                {cumulativeTargetAnalysis.requiredAverageGpa !== null
                  ? cumulativeTargetAnalysis.requiredAverageGpa.toFixed(2)
                  : '—'}
              </div>
            </div>
          </div>

          <div
            className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
              cumulativeTargetAnalysis.isFeasible
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-700'
                : 'bg-red-500/15 border-red-400/40 text-red-700'
            }`}
          >
            {cumulativeTargetAnalysis.isFeasible ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            )}
            <span>{cumulativeTargetAnalysis.message}</span>
          </div>
        </div>
);}
