import React, { useEffect, useState } from 'react';
import { useAppData } from './hooks/useAppData';
import { NavTabId, StudyNav } from './components/StudyNav';
import { DashboardPage } from './pages/DashboardPage';
import { SemestersPage } from './pages/SemestersPage';
import { CoursesPage } from './pages/CoursesPage';
import { SettingsPage } from './pages/SettingsPage';
import { CourseDetailView } from './pages/CourseDetailView';
import { CourseModal } from './components/CourseModal';
import { SemesterModal } from './components/SemesterModal';
import { Semester } from './types';

export const App: React.FC = () => {
  const {
    data, localOnly, hasDraft,
    isLoading,
    saveStatus,
    saveError,
    backups,
    addSemester,
    updateSemester,
    deleteSemester,
    addCourse,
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

  // Trạng thái Modal Thêm/Sửa Môn học
  const [courseModalOpen, setCourseModalOpen] = useState<boolean>(false);
  const [modalSemesterId, setModalSemesterId] = useState<string>('');

  // Trạng thái Modal Thêm/Sửa Học kỳ
  const [semesterModalOpen, setSemesterModalOpen] = useState<boolean>(false);
  const [editingSemester, setEditingSemester] = useState<Semester | null>(null);

  useEffect(() => {
    if (isLoading) return;
    if (!selectedSemesterId && data.semesters.length > 0) {
      setSelectedSemesterId(data.semesters[data.semesters.length - 1].id);
    } else if (
      selectedSemesterId &&
      data.semesters.length > 0 &&
      !data.semesters.some((s) => s.id === selectedSemesterId)
    ) {
      setSelectedSemesterId(data.semesters[data.semesters.length - 1].id);
    }
  }, [data.semesters, selectedSemesterId, isLoading]);

  const selectedCourse = selectedCourseId
    ? data.courses.find((c) => c.id === selectedCourseId) || null
    : null;

  const handleOpenAddCourse = (semId?: string) => {
    setModalSemesterId(semId || selectedSemesterId || data.semesters[0]?.id || '');
    setCourseModalOpen(true);
  };

  const handleOpenAddSemester = () => {
    setEditingSemester(null);
    setSemesterModalOpen(true);
  };

  const handleOpenEditSemester = (semester: Semester) => {
    setEditingSemester(semester);
    setSemesterModalOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col  bg-[#F2F7F4] text-[#0F291E]">
      <StudyNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setSelectedCourseId(null);
          setActiveTab(tab);
        }}
        saveStatus={isLoading ? 'saving' : saveStatus} loading={isLoading}
        saveError={saveError}


      />

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-7 max-w-[1400px] pb-32 sm:pb-32 lg:pb-32 w-full mx-auto">
        {localOnly ? <div className="mb-4 text-xs text-center text-[#3F5C4F]">
          Bản cục bộ · {saveError || 'Chỉ lưu trên trình duyệt này.'}
          <button className="ml-2 font-bold underline" onClick={()=>location.replace('?cloud='+Date.now())}>Thử kết nối lại</button>
        </div> : hasDraft && !isLoading && <button className="soft mb-4" onClick={()=>location.assign('?draft='+Date.now()+'#local')}>Mở bản cục bộ</button>}
        {isLoading ? (
          <div className="flex items-center justify-center flex-col gap-4 h-64 text-sm text-[#3F5C4F]">
            Đang tải sổ điểm…
            <button className="soft" onClick={()=>location.replace('?draft='+Date.now()+'#local')}>Mở bản cục bộ</button>
          </div>
        ) : selectedCourse ? (
          <CourseDetailView
            course={selectedCourse}
            semesters={data.semesters}
            allCourses={data.courses}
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
                semesters={data.semesters}
                courses={data.courses}
                settings={data.settings}
                selectedSemesterId={selectedSemesterId}
                onSelectSemesterId={setSelectedSemesterId}
                onSelectCourse={(id) => setSelectedCourseId(id)}
                onOpenAddCourse={() => handleOpenAddCourse(selectedSemesterId)}
                onOpenEditSemester={handleOpenEditSemester}
                onSaveTarget={(id, targetSemesterGpa) => updateSemester(id, {targetSemesterGpa})}
                onUpdateCourse={updateCourse}
                onOpenAddSemester={handleOpenAddSemester}
              />
            )}

            {activeTab === 'semesters' && (
              <SemestersPage
                onSelectCourse={setSelectedCourseId}
                semesters={data.semesters}
                courses={data.courses}
                settings={data.settings}
                onOpenAddSemester={handleOpenAddSemester}
                onOpenEditSemester={handleOpenEditSemester}
                onDeleteSemester={deleteSemester}
                onViewSemesterInDashboard={(semId) => {
                  setSelectedSemesterId(semId);
                  setActiveTab('dashboard');
                }}
                onAddCourseToSemester={(semId) => handleOpenAddCourse(semId)}
              />
            )}

            {activeTab === 'courses' && (
              <CoursesPage
                semesters={data.semesters}
                courses={data.courses}
                settings={data.settings}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsPage
                semesters={data.semesters}
                courses={data.courses}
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

      {/* Modal Thêm / Sửa Môn học */}
      <CourseModal
        open={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        semesters={data.semesters}
        existingCourses={data.courses}
        defaultSemesterId={modalSemesterId || selectedSemesterId}
        defaultWeightScale={data.settings.defaultWeightScale}
        editingCourse={null}
        onSave={(payload) => {
          addCourse(payload);
        }}
      />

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
          } else {
            const created = addSemester(name, academicYear, targetGpa);
            setSelectedSemesterId(created.id);
          }
        }}
      />
    </div>
  );
};

