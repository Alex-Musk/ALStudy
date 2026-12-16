import React, { useEffect, useState } from 'react';
import { useAppData } from './hooks/useAppData';
import { NavTabId, StudyNav } from './components/StudyNav';
import { DashboardPage } from './pages/DashboardPage';
import { SemestersPage } from './pages/SemestersPage';
import { CoursesPage } from './pages/CoursesPage';
import { SettingsPage } from './pages/SettingsPage';
import { CourseDetailView } from './pages/CourseDetailView';
import { activeCourses, isLocked, inGradebook } from './lib/curriculum';
import { SemesterModal } from './components/SemesterModal';
import { Semester } from './types';

export const App: React.FC = () => {
  const {
    data,
    localOnly,
    hasDraft,
    savePlan,
    isLoading,
    saveStatus,
    saveError,
    backups,

    updateSemester,

    updateCourse,
    deleteCourse,
    copyCourseStructure,
    updateSettings,
    createManualBackup,
    restoreBackup,
    importDataJson,
    exportDataJson,
    resetDefaultData,
  } = useAppData();

  const [activeTab, setActiveTab] = useState<NavTabId>('dashboard');
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>('');
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab, selectedCourseId]);

  const studying = React.useMemo(() => data.semesters.filter(isLocked), [data.semesters]);
  const gradebook = React.useMemo(() => data.semesters.filter(inGradebook), [data.semesters]);
  const listed = React.useMemo(
    () => data.courses.filter((c) => gradebook.some((s) => s.id === c.semesterId)),
    [data.courses, gradebook],
  );
  const enrolled = React.useMemo(() => activeCourses(data), [data]);
  const [openCatalog, setOpenCatalog] = useState(false);
  const planState = React.useRef<'clean' | 'dirty' | 'saving'>('clean');
  const canLeave = () =>
    planState.current === 'clean' ||
    (planState.current === 'dirty' && window.confirm('Bỏ các thay đổi chưa lưu trong kế hoạch?'));
  const goToPlanner = (add = false) => {
    setOpenCatalog(add);
    setActiveTab('semesters');
  };

  // Trạng thái Modal Thêm/Sửa Học kỳ
  const [semesterModalOpen, setSemesterModalOpen] = useState<boolean>(false);
  const [editingSemester, setEditingSemester] = useState<Semester | null>(null);

  useEffect(() => {
    if (!isLoading && !gradebook.some((s) => s.id === selectedSemesterId))
      setSelectedSemesterId(studying.at(-1)?.id ?? gradebook.at(-1)?.id ?? '');
  }, [gradebook, studying, selectedSemesterId, isLoading]);

  const selectedCourse = selectedCourseId
    ? data.courses.find((c) => c.id === selectedCourseId) || null
    : null;

  const handleOpenEditSemester = (semester: Semester) => {
    setEditingSemester(semester);
    setSemesterModalOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col  bg-[#F2F7F4] text-[#0F291E]">
      <StudyNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (tab === activeTab && !selectedCourseId) return;
          if (!canLeave()) return;
          setOpenCatalog(false);
          setSelectedCourseId(null);
          setActiveTab(tab);
        }}
        saveStatus={isLoading ? 'saving' : saveStatus}
        loading={isLoading}
        saveError={saveError}
      />

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-7 max-w-[1400px] pb-32 sm:pb-32 lg:pb-32 w-full mx-auto">
        {localOnly ? (
          <div className="mb-4 text-xs text-center text-[#3F5C4F]">
            Bản cục bộ · {saveError || 'Chỉ lưu trên trình duyệt này.'}
            <button
              className="ml-2 font-bold underline"
              onClick={() => location.replace('?cloud=' + Date.now())}
            >
              Thử kết nối lại
            </button>
          </div>
        ) : (
          hasDraft &&
          !isLoading && (
            <button
              className="soft mb-4"
              onClick={() => location.assign('?draft=' + Date.now() + '#local')}
            >
              Mở bản cục bộ
            </button>
          )
        )}
        {isLoading ? (
          <div className="flex items-center justify-center flex-col gap-4 h-64 text-sm text-[#3F5C4F]">
            Đang tải sổ điểm…
            <button className="soft" onClick={() => location.replace('?draft=' + Date.now() + '#local')}>
              Mở bản cục bộ
            </button>
          </div>
        ) : selectedCourse ? (
          <CourseDetailView
            course={selectedCourse}
            semesters={data.semesters}
            allCourses={listed}
            settings={data.settings}
            onBack={() => setSelectedCourseId(null)}
            onUpdateCourse={updateCourse}
            onDeleteCourse={deleteCourse}
            onCopyStructure={copyCourseStructure}
          />
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardPage
                semesters={gradebook}
                courses={listed}
                settings={data.settings}
                selectedSemesterId={selectedSemesterId}
                onSelectSemesterId={setSelectedSemesterId}
                onSelectCourse={(id) => setSelectedCourseId(id)}
                onOpenAddCourse={() => goToPlanner(true)}
                onOpenEditSemester={handleOpenEditSemester}
                onSaveTarget={(id, targetSemesterGpa) => updateSemester(id, { targetSemesterGpa })}
                onUpdateCourse={updateCourse}
                onOpenAddSemester={() => goToPlanner()}
              />
            )}

            {activeTab === 'semesters' && (
              <SemestersPage
                data={data}
                localOnly={localOnly}
                onSave={savePlan}
                planState={planState}
                openCatalog={openCatalog}
                onSelectCourse={(id) => {
                  if (canLeave()) {
                    setOpenCatalog(false);
                    setSelectedCourseId(id);
                  }
                }}
                onViewSemesterInDashboard={(id) => {
                  if (canLeave()) {
                    setSelectedSemesterId(id);
                    setActiveTab('dashboard');
                  }
                }}
                onPinned={setSelectedSemesterId}
              />
            )}

            {activeTab === 'courses' && (
              <CoursesPage semesters={data.semesters} courses={data.courses} settings={data.settings} />
            )}

            {activeTab === 'settings' && (
              <SettingsPage
                semesters={studying}
                courses={enrolled}
                settings={data.settings}
                backups={backups}
                onUpdateSettings={updateSettings}
                onCreateBackup={createManualBackup}
                onRestoreBackup={restoreBackup}
                onExportJson={exportDataJson}
                onImportJson={importDataJson}
                onResetDefault={resetDefaultData}
              />
            )}
          </>
        )}
      </main>

      {/* Modal Thêm / Sửa Học kỳ */}
      <SemesterModal
        open={semesterModalOpen}
        onClose={() => setSemesterModalOpen(false)}
        editingSemester={editingSemester}
        onSave={(name, academicYear, targetGpa) => {
          if (editingSemester) {
            updateSemester(editingSemester.id, {
              name,
              academicYear,
              targetSemesterGpa: targetGpa,
            });
          }
        }}
      />
    </div>
  );
};
