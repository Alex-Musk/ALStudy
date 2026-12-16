import { strict as assert } from 'node:assert';
import { doc, getDoc, runTransaction } from 'firebase/firestore/lite';
import { db, createFirebaseBackup } from '../client/src/lib/firebase';
import { AppDataSchema } from '../client/src/lib/schema';
import {
  program,
  withProgram,
  validatePlan,
  credits,
  activeCourses,
} from '../client/src/lib/curriculum';

const ref = doc(db, 'uit_gpa_data', 'main');
const snapshot = await getDoc(ref);
assert(snapshot.exists(), 'No existing study record');
const source = AppDataSchema.parse(snapshot.data());
assert.deepEqual(source, snapshot.data(), 'Unrecognized source fields; do not overwrite');
const next = withProgram(source);
validatePlan(next);
assert.equal(new Set(program.map((row) => row[1])).size, 52);
for (const [, code, , tc] of program)
  assert(
    next.courses.some((c) => c.code === code && c.credits === tc),
    code,
  );
for (const course of source.courses)
  assert.deepEqual(next.courses.find((c) => c.id === course.id)?.components, course.components);
console.log(
  'Catalog:',
  next.courses.length,
  'Active:',
  activeCourses(next).map((c) => c.code),
);
console.log(
  'Curriculum credits:',
  next.semesters.map((s) => credits(next.courses.filter((c) => c.recommendedTerm === s.order))),
);
if (next !== source && process.argv.includes('--apply')) {
  const backup = await createFirebaseBackup(source, 'before-curriculum');
  console.log('Backup:', backup.filename);
  const payload = AppDataSchema.parse({ ...next, updatedAt: new Date().toISOString() });
  await runTransaction(db, async (tx) => {
    const live = await tx.get(ref);
    assert.deepEqual(live.data(), snapshot.data(), 'Data changed since backup');
    tx.set(ref, payload);
  });
  const verified = await getDoc(ref);
  assert.deepEqual(verified.data(), payload);
  console.log('Verified plan, settings and original course scores.');
}
