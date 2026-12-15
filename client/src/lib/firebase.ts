import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  orderBy,
  query,
  setDoc,
  Firestore,
} from 'firebase/firestore';
import { AppData } from '../types';
import { AppDataSchema } from './schema';
import { createInitialAppData } from './defaults';

export const FIREBASE_PROJECT_ID = 'uit-gpa-manager-2026';
export const FIREBASE_PROJECT_DISPLAY_NAME = 'UIT-GPA';

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDvUh_IaWR5wfUKB-guVKGV8HJcDH3J9oc',
  authDomain: 'uit-gpa-manager-2026.firebaseapp.com',
  projectId: FIREBASE_PROJECT_ID,
  storageBucket: 'uit-gpa-manager-2026.firebasestorage.app',
  messagingSenderId: '933077736073',
  appId: '1:933077736073:web:3d4cd9f8d9457989244458',
};

const DATA_COLLECTION = 'uit_gpa_data';
const MAIN_DOC_ID = 'main';
const BACKUPS_COLLECTION = 'uit_gpa_backups';
const LOCAL_CACHE_KEY = 'uit_gpa_manager_cache_v1';

export interface FirebaseBackupMeta {
  filename: string;
  createdAt: string;
  sizeBytes: number;
  label?: string;
}

const app = getApps().length > 0 ? getApp() : initializeApp(FIREBASE_CONFIG);

// Sử dụng experimentalForceLongPolling để hoạt động ổn định cả trên giao thức file:// lẫn http://
let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(app, {
    experimentalForceLongPolling: true,
  });
} catch {
  // Trường hợp Firestore đã được khởi tạo trước đó (VD: HMR)
  firestoreInstance = getFirestore(app);
}

export const db = firestoreInstance;

/**
 * Loại bỏ các trường có giá trị undefined trước khi lưu vào Cloud Firestore.
 */
function sanitizeForFirestore(data: AppData): AppData {
  const validated = AppDataSchema.parse(data);
  return JSON.parse(JSON.stringify(validated)) as AppData;
}

function writeLocalCache(data: AppData): void {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(data));
    }
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage ở chế độ riêng tư
  }
}

export function readLocalCache(): AppData | null {
  try {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      const raw = window.localStorage.getItem(LOCAL_CACHE_KEY);
      if (!raw) return null;
      return AppDataSchema.parse(JSON.parse(raw));
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Tải dữ liệu chính từ Cloud Firestore (`uit_gpa_data/main`).
 * Nếu chưa có trên Cloud thì tự động khởi tạo dữ liệu gốc Học kỳ 1 UIT và đẩy lên Firestore.
 */
export async function loadAppDataFromFirebase(): Promise<AppData> {
  const docRef = doc(db, DATA_COLLECTION, MAIN_DOC_ID);
  const snap = await getDoc(docRef);

  if (!snap.exists()) {
    const initial = sanitizeForFirestore(createInitialAppData());
    await setDoc(docRef, initial);
    writeLocalCache(initial);
    return initial;
  }

  const parsed = AppDataSchema.parse(snap.data());
  writeLocalCache(parsed);
  return parsed;
}

/**
 * Kiểm tra hợp lệ bằng Zod và lưu toàn bộ dữ liệu lên Firestore (`uit_gpa_data/main`).
 */
export async function saveAppDataToFirebase(data: AppData): Promise<AppData> {
  const payload = sanitizeForFirestore({
    ...data,
    updatedAt: new Date().toISOString(),
  });
  const docRef = doc(db, DATA_COLLECTION, MAIN_DOC_ID);
  await setDoc(docRef, payload);
  writeLocalCache(payload);
  return payload;
}

/**
 * Tạo bản sao lưu snapshot trong collection `uit_gpa_backups`.
 */
export async function createFirebaseBackup(
  data: AppData,
  label = 'manual'
): Promise<FirebaseBackupMeta> {
  const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, '') || 'manual';
  const nowIso = new Date().toISOString();
  const safeTimestamp = nowIso.replace(/[:.]/g, '-');
  const filename = `backup-${safeTimestamp}-${safeLabel}.json`;
  const cleanData = sanitizeForFirestore(data);
  const serialized = JSON.stringify(cleanData);
  const sizeBytes = new TextEncoder().encode(serialized).length;

  const backupDocRef = doc(db, BACKUPS_COLLECTION, filename);
  await setDoc(backupDocRef, {
    filename,
    createdAt: nowIso,
    label: safeLabel,
    sizeBytes,
    data: cleanData,
  });

  return {
    filename,
    createdAt: nowIso,
    sizeBytes,
    label: safeLabel,
  };
}

/**
 * Lấy danh sách tối đa 25 bản sao lưu mới nhất từ collection `uit_gpa_backups`.
 */
export async function listFirebaseBackups(): Promise<FirebaseBackupMeta[]> {
  const q = query(
    collection(db, BACKUPS_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(25)
  );
  const querySnap = await getDocs(q);
  const results: FirebaseBackupMeta[] = [];

  querySnap.forEach((docSnap) => {
    const d = docSnap.data();
    results.push({
      filename: typeof d.filename === 'string' ? d.filename : docSnap.id,
      createdAt: typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString(),
      sizeBytes: typeof d.sizeBytes === 'number' ? d.sizeBytes : 0,
      label: typeof d.label === 'string' ? d.label : undefined,
    });
  });

  return results;
}

/**
 * Khôi phục dữ liệu từ một bản sao lưu trên Firestore (`uit_gpa_backups/{filename}`).
 */
export async function restoreFirebaseBackup(
  filename: string,
  currentData?: AppData
): Promise<AppData> {
  const backupRef = doc(db, BACKUPS_COLLECTION, filename);
  const snap = await getDoc(backupRef);
  if (!snap.exists()) {
    throw new Error('Không tìm thấy bản sao lưu trên Firebase.');
  }

  const rawBackup = snap.data();
  const validatedData = sanitizeForFirestore(rawBackup.data);

  if (currentData) {
    await createFirebaseBackup(currentData, 'before-restore').catch(() => {});
  }

  return saveAppDataToFirebase(validatedData);
}

/**
 * Khôi phục dữ liệu về 7 môn Học kỳ 1 mặc định (có tạo bản sao lưu trước khi đặt lại).
 */
export async function resetFirebaseDataToDefault(currentData?: AppData): Promise<AppData> {
  if (currentData) {
    await createFirebaseBackup(currentData, 'before-reset').catch(() => {});
  }
  const initial = createInitialAppData();
  return saveAppDataToFirebase(initial);
}
