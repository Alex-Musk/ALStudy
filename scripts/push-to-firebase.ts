import {withProgram} from '../client/src/lib/curriculum';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { terminate } from 'firebase/firestore/lite';
import { createInitialAppData } from '../client/src/lib/defaults';
import { AppDataSchema } from '../client/src/lib/schema';
import {
  createFirebaseBackup,
  db,
  FIREBASE_PROJECT_DISPLAY_NAME,
  FIREBASE_PROJECT_ID,
  loadAppDataFromFirebase,
  saveAppDataToFirebase,
} from '../client/src/lib/firebase';

async function main() {
  const localDataPath = path.resolve(process.cwd(), 'server', 'data', 'data.json');
  console.log(`[Push Firebase] Đang kiểm tra dữ liệu nguồn: ${localDataPath}`);

  let sourceData;
  if (existsSync(localDataPath)) {
    const raw = await fs.readFile(localDataPath, 'utf-8');
    sourceData = AppDataSchema.parse(JSON.parse(raw));
    console.log(
      `[Push Firebase] Đọc thành công ${sourceData.semesters.length} học kỳ, ${sourceData.courses.length} môn học từ data.json.`
    );
  } else {
    sourceData = createInitialAppData();
    console.log('[Push Firebase] Không thấy data.json, sử dụng dữ liệu khởi tạo mặc định.');
  }

  console.log(
    `[Push Firebase] Đang đẩy dữ liệu lên dự án Firebase "${FIREBASE_PROJECT_DISPLAY_NAME}" (${FIREBASE_PROJECT_ID})...`
  );

  const saved = await saveAppDataToFirebase(withProgram(sourceData));
  const backupMeta = await createFirebaseBackup(saved, 'initial-migration');
  const verified = await loadAppDataFromFirebase();

  console.log('[Push Firebase] Đã đẩy và xác minh thành công trên Cloud Firestore!');
  console.log(`  - Project ID: ${FIREBASE_PROJECT_ID}`);
  console.log(`  - Document: uit_gpa_data/main (updatedAt: ${verified.updatedAt})`);
  console.log(`  - Học kỳ: ${verified.semesters.length}, Môn học: ${verified.courses.length}`);
  console.log(`  - Bản sao lưu ban đầu: uit_gpa_backups/${backupMeta.filename}`);

  await terminate(db);
  process.exit(0);
}

main().catch(async (err) => {
  console.error('[Push Firebase] Thất bại:', err);
  await terminate(db).catch(() => {});
  process.exit(1);
});
