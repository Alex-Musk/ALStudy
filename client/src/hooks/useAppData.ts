import { useState, useEffect, useRef, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import {
  AppData,
  AppSettings,
  Course,
  SaveStatus,
  ScoreComponent,
  Semester,
} from '../types';
import { createDefaultComponents, createInitialAppData } from '../lib/defaults';

import { AppDataSchema } from '../lib/schema';
import {
  createFirebaseBackup,
  FirebaseBackupMeta,
  listFirebaseBackups,
  loadAppDataFromFirebase,
  readLocalCache,
  resetFirebaseDataToDefault,
  restoreFirebaseBackup,
  saveAppDataToFirebase,
} from '../lib/firebase';

export type BackupMetaItem = FirebaseBackupMeta;

const draftKey = 'al-study-local-draft';
function readDraft() {
  try { return AppDataSchema.parse(JSON.parse(localStorage.getItem(draftKey) || 'null')); }
  catch { return null; }
}

export function useAppData() {
  const [localOnly, setLocalOnly] = useState(location.hash === '#local');
  const [hasDraft] = useState(() => !!readDraft());
  const [data, setData] = useState<AppData>(() => (localOnly ? readDraft() : null) ?? readLocalCache() ?? createInitialAppData());
  const [isLoading, setIsLoading] = useState<boolean>(!localOnly);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [backups, setBackups] = useState<BackupMetaItem[]>([]);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestDataRef = useRef<AppData>(data);

  useEffect(() => {
    latestDataRef.current = data;
  }, [data]);

  const fetchBackups = useCallback(async () => {
    try {
      const list = await listFirebaseBackups();
      setBackups(list);
    } catch {
      // Bỏ qua lỗi tải danh sách sao lưu tạm thời (ví dụ khi chưa có index hoặc mất mạng)
    }
  }, []);

  // Tải dữ liệu ban đầu trực tiếp từ Firebase Cloud Firestore
  useEffect(() => {
    if (localOnly) return;
    let active = true;


    async function load() {
      setIsLoading(true);
      try {
        const loaded = await loadAppDataFromFirebase();
        if (active) {
          setData(loaded);
          latestDataRef.current = loaded;
          setSaveStatus('saved');
          setSaveError(null);
          setIsLoading(false);
        }
      } catch (err) {
        if (active) {
          window.history.replaceState(null, '', '#local');
          setLocalOnly(true);
          const cached = readDraft() ?? readLocalCache();
          if (cached) {
            setData(cached);
            latestDataRef.current = cached;
          }
          setSaveStatus('error');
          setSaveError(
            err instanceof Error
              ? `Không thể kết nối Firebase: ${err.message}`
              : 'Lỗi kết nối Cloud Firestore'
          );
          setIsLoading(false);
        }
      }
    }

    load();
    fetchBackups();
    return () => {
      active = false;
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [fetchBackups, localOnly]);

  // Hàm lưu dữ liệu trực tiếp lên Cloud Firestore (có debounce)
  const persistToFirebase = useCallback(async (nextData: AppData, immediate = false) => {
    if (localOnly) {
      try {
        localStorage.setItem(draftKey, JSON.stringify(nextData));
        setSaveStatus('saved');
        setSaveError(null);
      } catch {
        setSaveStatus('error');
        setSaveError('Không lưu được bản nháp. Hãy xuất JSON.');
      }
      return;
    }
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    setSaveStatus('saving');
    setSaveError(null);

    const doSave = async () => {
      try {
        await saveAppDataToFirebase(nextData);
        setSaveStatus('saved');
        setSaveError(null);
      } catch (err) {
        setSaveStatus('error');
        setSaveError(
          err instanceof Error ? err.message : 'Lỗi lưu dữ liệu lên Cloud Firestore'
        );
      }
    };

    if (immediate) {
      await doSave();
    } else {
      debounceTimerRef.current = setTimeout(doSave, 400);
    }
  }, [localOnly]);

  const updateData = useCallback(
    (updater: (prev: AppData) => AppData, immediate = false) => {
      setData((prev) => {
        const next: AppData = {
          ...updater(prev),
          updatedAt: new Date().toISOString(),
        };
        latestDataRef.current = next;
        persistToFirebase(next, immediate);
        return next;
      });
    },
    [persistToFirebase]
  );

  // --- Quản lý Học kỳ ---
  const addSemester = useCallback(
    (name: string, academicYear: string, targetSemesterGpa: number | null = 3.5): Semester => {
      const newSemester: Semester = {
        id: `sem-${uuidv4()}`,
        name: name.trim(),
        academicYear: academicYear.trim() || '2024 - 2025',
        order: latestDataRef.current.semesters.length + 1,
        targetSemesterGpa,
      };
      updateData(
        (prev) => ({
          ...prev,
          semesters: [...prev.semesters, newSemester],
        }),
        true
      );
      return newSemester;
    },
    [updateData]
  );

  const updateSemester = useCallback(
    (semesterId: string, patch: Partial<Omit<Semester, 'id'>>) => {
      updateData((prev) => ({
        ...prev,
        semesters: prev.semesters.map((s) => (s.id === semesterId ? { ...s, ...patch } : s)),
      }));
    },
    [updateData]
  );

  const deleteSemester = useCallback(
    (semesterId: string) => {
      updateData(
        (prev) => ({
          ...prev,
          semesters: prev.semesters.filter((s) => s.id !== semesterId),
          courses: prev.courses.filter((c) => c.semesterId !== semesterId),
        }),
        true
      );
    },
    [updateData]
  );

  // --- Quản lý Môn học ---
  const addCourse = useCallback(
    (courseInput: {
      semesterId: string;
      code: string;
      name: string;
      credits: number;
      includeInGpa?: boolean;
      weightScale?: number;
      components?: ScoreComponent[];
      targetScore10?: number | null;
      targetGrade4?: number | null;
      isRetake?: boolean;
      retakeOfCourseCode?: string | null;
      notes?: string;
    }): Course => {
      const id = `course-${uuidv4()}`;
      const scale =
        courseInput.weightScale ?? latestDataRef.current.settings.defaultWeightScale ?? 10;
      const components =
        courseInput.components && courseInput.components.length > 0
          ? courseInput.components.map((c) => ({
              ...c,
              id: `comp-${uuidv4()}`,
              subComponents: c.subComponents
                ? c.subComponents.map((sub) => ({ ...sub, id: `sub-${uuidv4()}` }))
                : [],
            }))
          : createDefaultComponents(id);

      const newCourse: Course = {
        id,
        semesterId: courseInput.semesterId,
        code: courseInput.code.trim().toUpperCase(),
        name: courseInput.name.trim(),
        credits: courseInput.credits,
        includeInGpa: courseInput.includeInGpa ?? true,
        weightScale: scale,
        components,
        targetScore10: courseInput.targetScore10 ?? 8.0,
        targetGrade4: courseInput.targetGrade4 ?? 3.5,
        isRetake: courseInput.isRetake ?? false,
        retakeOfCourseCode: courseInput.retakeOfCourseCode ?? null,
        notes: courseInput.notes ?? '',
      };

      updateData(
        (prev) => ({
          ...prev,
          courses: [...prev.courses, newCourse],
        }),
        true
      );

      return newCourse;
    },
    [updateData]
  );

  const updateCourse = useCallback(
    (courseId: string, patch: Partial<Omit<Course, 'id'>>, immediate = false) => {
      updateData(
        (prev) => ({
          ...prev,
          courses: prev.courses.map((c) => (c.id === courseId ? { ...c, ...patch } : c)),
        }),
        immediate
      );
    },
    [updateData]
  );

  const deleteCourse = useCallback(
    (courseId: string) => {
      updateData(
        (prev) => ({
          ...prev,
          courses: prev.courses.filter((c) => c.id !== courseId),
        }),
        true
      );
    },
    [updateData]
  );

  const copyCourseStructure = useCallback(
    (sourceCourseId: string, targetCourseId: string) => {
      updateData((prev) => {
        const source = prev.courses.find((c) => c.id === sourceCourseId);
        const target = prev.courses.find((c) => c.id === targetCourseId);
        if (!source || !target) return prev;

        const clonedComponents: ScoreComponent[] = source.components.map((comp) => ({
          ...comp,
          id: `comp-${uuidv4()}`,
          score: null,
          subComponents: comp.subComponents
            ? comp.subComponents.map((sub) => ({
                ...sub,
                id: `sub-${uuidv4()}`,
                score: null,
              }))
            : [],
        }));

        return {
          ...prev,
          courses: prev.courses.map((c) =>
            c.id === targetCourseId
              ? {
                  ...c,
                  weightScale: source.weightScale,
                  components: clonedComponents,
                }
              : c
          ),
        };
      }, true);
    },
    [updateData]
  );

  // --- Quản lý Cài đặt ---
  const updateSettings = useCallback(
    (patch: Partial<AppSettings>, immediate = false) => {
      updateData(
        (prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            ...patch,
          },
        }),
        immediate
      );
    },
    [updateData]
  );

  // --- Sao lưu, Khôi phục, Nhập / Xuất JSON trên Cloud Firestore ---
  const createManualBackup = useCallback(
    async (label = 'manual') => {
      if (localOnly) throw new Error('Cần kết nối đám mây để thực hiện thao tác này.');
        const meta = await createFirebaseBackup(latestDataRef.current, label);
      await fetchBackups();
      return meta;
    },
    [fetchBackups, localOnly]
  );

  const restoreBackup = useCallback(
    async (filename: string) => {
      setSaveStatus('saving');
      try {
        if (localOnly) throw new Error('Cần kết nối đám mây để thực hiện thao tác này.');
        const restored = await restoreFirebaseBackup(filename, latestDataRef.current);
        setData(restored);
        latestDataRef.current = restored;
        setSaveStatus('saved');
        setSaveError(null);
        await fetchBackups();
        return restored;
      } catch (err) {
        setSaveStatus('error');
        throw err instanceof Error ? err : new Error('Khôi phục thất bại.');
      }
    },
    [fetchBackups, localOnly]
  );

  const importDataJson = useCallback(
    async (jsonPayload: unknown) => {
      setSaveStatus('saving');
      try {
        if (localOnly) throw new Error('Cần kết nối đám mây để thực hiện thao tác này.');
        const validated = AppDataSchema.parse(jsonPayload);
        await createFirebaseBackup(latestDataRef.current, 'before-import').catch(() => {});
        const saved = await saveAppDataToFirebase(validated);
        setData(saved);
        latestDataRef.current = saved;
        setSaveStatus('saved');
        setSaveError(null);
        await fetchBackups();
        return saved;
      } catch (err) {
        setSaveStatus('error');
        throw err instanceof Error ? err : new Error('File JSON không hợp lệ.');
      }
    },
    [fetchBackups, localOnly]
  );

  const exportDataJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(latestDataRef.current, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `uit-gpa-data-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  const resetDefaultData = useCallback(async () => {
    setSaveStatus('saving');
    try {
      if (localOnly) throw new Error('Cần kết nối đám mây để thực hiện thao tác này.');
        const fresh = await resetFirebaseDataToDefault(latestDataRef.current);
      setData(fresh);
      latestDataRef.current = fresh;
      setSaveStatus('saved');
      setSaveError(null);
      await fetchBackups();
    } catch (err) {
      setSaveStatus('error');
      throw err instanceof Error ? err : new Error('Không thể đặt lại dữ liệu gốc.');
    }
  }, [fetchBackups, localOnly]);

  return {
    data,
    localOnly, hasDraft,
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
    fetchBackups,
  };
}
