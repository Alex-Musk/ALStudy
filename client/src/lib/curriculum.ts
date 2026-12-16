import type { AppData, Category, Course, Major, Semester } from '../types';
import { createDefaultComponents } from './defaults';

export const categories: Record<Category, string> = {
  general: 'Đại cương',
  foundation: 'Cơ sở ngành',
  major: 'Chuyên ngành',
  elective: 'Tự chọn',
  graduation: 'Tốt nghiệp',
};
export const pool = 'unassigned';
export const program: [number, string, string, number, Category, string?][] = [
  [1, 'CE006', 'Giới thiệu ngành Thiết kế vi mạch', 1, 'general'],
  [1, 'ENG01', 'Anh văn 1', 4, 'general'],
  [1, 'IT001', 'Nhập môn lập trình', 4, 'general'],
  [1, 'MA003', 'Đại số tuyến tính', 3, 'general'],
  [1, 'MA006', 'Giải tích', 4, 'general'],
  [1, 'ME001', 'Giáo dục quốc phòng', 0, 'general'],
  [1, 'SS006', 'Pháp luật đại cương', 2, 'general'],
  [2, 'CE126', 'Vật lý bán dẫn và ứng dụng', 4, 'foundation'],
  [2, 'ENG02', 'Anh văn 2', 4, 'general'],
  [2, 'IT003', 'Cấu trúc dữ liệu và giải thuật', 4, 'general'],
  [2, 'MA004', 'Cấu trúc rời rạc', 4, 'general'],
  [2, 'PH002', 'Nhập môn mạch số', 4, 'general'],
  [3, 'CE118', 'Thiết kế luận lý số', 4, 'foundation'],
  [3, 'CE119', 'Thực hành kiến trúc máy tính', 1, 'foundation'],
  [3, 'CE125', 'Kỹ thuật phân tích mạch', 4, 'foundation'],
  [3, 'ENG03', 'Anh văn 3', 4, 'general'],
  [3, 'IT006', 'Kiến trúc máy tính', 3, 'foundation'],
  [3, 'MA005', 'Xác suất thống kê', 3, 'general'],
  [4, 'CE103', 'Vi xử lý-vi điều khiển', 4, 'foundation'],
  [4, 'CE124', 'Các thiết bị và mạch điện tử', 4, 'foundation'],
  [4, 'CE213', 'Thiết kế hệ thống số với HDL', 4, 'foundation'],
  [4, 'IT007', 'Hệ điều hành', 4, 'foundation'],
  [4, 'SS008', 'Kinh tế chính trị Mác – Lênin', 2, 'general'],
  [4, 'SS010', 'Lịch sử Đảng Cộng sản Việt Nam', 2, 'general'],
  [5, 'CE226', 'Thiết kế VLSI', 4, 'foundation'],
  [5, 'CE433', 'Thiết kế hệ thống SoC', 4, 'foundation'],
  [5, 'CE436', 'Xử lý tín hiệu số và ứng dụng', 4, 'foundation'],
  [5, 'PE231', 'Giáo dục thể chất 1', 0, 'general'],
  [5, 'SS003', 'Tư tưởng Hồ Chí Minh', 2, 'general'],
  [5, 'SS004', 'Kỹ năng nghề nghiệp', 2, 'general'],
  [5, 'SS009', 'Chủ nghĩa xã hội khoa học', 2, 'general'],
  [6, 'CE207', 'Đồ án thiết kế vi mạch 1', 2, 'major'],
  [6, 'CE409', 'Kỹ thuật thiết kế kiểm tra', 4, 'foundation'],
  [6, 'PE232', 'Giáo dục thể chất 2', 0, 'general'],
  [6, 'SS007', 'Triết học Mác – Lênin', 3, 'general'],
  [7, 'CE208', 'Đồ án thiết kế vi mạch 2', 2, 'major'],
  [7, 'CE332', 'Thiết kế vi mạch hỗn hợp', 4, 'major', 'cmos'],
  [7, 'CE334', 'Thiết kế vi mạch tương tự', 4, 'major', 'cmos'],
  [7, 'CE336', 'Tự động hóa thiết kế vi mạch', 4, 'elective'],
  [7, 'CE337', 'Tối ưu hóa dựa trên FPGA', 4, 'major', 'soc'],
  [7, 'CE349', 'Hệ thống nhúng trên SoC', 4, 'major', 'soc'],
  [7, 'CE350', 'Xử lý ảnh hướng ASIC', 4, 'elective'],
  [7, 'CE351', 'Thiết kế bộ tăng tốc phần cứng', 4, 'major', 'soc'],
  [7, 'CE352', 'Xử lý tín hiệu số trên FPGA', 4, 'elective'],
  [7, 'CE353', 'Thiết kế vật lý vi mạch', 4, 'major', 'cmos'],
  [7, 'CE434', 'Chuyên đề thiết kế hệ vi mạch 1', 4, 'elective'],
  [7, 'CE435', 'Chuyên đề thiết kế hệ vi mạch 2', 4, 'elective'],
  [7, 'CE502', 'Thực tập doanh nghiệp', 2, 'major'],
  [8, 'CE505', 'Khóa luận tốt nghiệp', 10, 'graduation'],
  [8, 'CE507', 'Đồ án tốt nghiệp tại doanh nghiệp', 10, 'graduation'],
  [8, 'CE508', 'Đồ án tốt nghiệp', 6, 'graduation'],
  [8, 'CE512', 'Chuyên đề tốt nghiệp định hướng thiết kế vi mạch', 4, 'graduation'],
];

export const credits = (courses: Course[]) => courses.reduce((sum, c) => sum + c.credits, 0);
export const isLocked = (s: Semester) => s.stage === 'studying';
export const inGradebook = (s: Semester) => s.stage === 'ready' || isLocked(s);
export const majorsOf = (data: AppData) => data.semesters[0]?.majors ?? [];
export const hasMarks = (c: Course) =>
  c.components.some((p) => p.score != null || p.subComponents?.some((s) => s.score != null));
export const activeCourses = (data: AppData) => {
  const ids = new Set(data.semesters.filter(isLocked).map((s) => s.id));
  return data.courses.filter((c) => ids.has(c.semesterId));
};
export function subject(code: string, name: string, credits: number, category: Category): Course {
  const id = 'catalog-' + code.toLowerCase();
  return {
    id,
    code,
    name,
    credits,
    category,
    semesterId: pool,
    weightScale: 10,
    components: createDefaultComponents(id),
    includeInGpa: credits > 0,
    elective: category === 'elective' || category === 'graduation',
  };
}

// Only a real grade starts a semester. Once started, clearing a mark cannot unlock it.
export function syncGradedTerms(data: AppData): AppData {
  const graded = new Set(data.courses.filter(hasMarks).map((c) => c.semesterId));
  const legacy = data.schemaVersion < 2;
  let changed = legacy;
  const semesters = data.semesters.map((s) => {
    if (graded.has(s.id) && !isLocked(s)) {
      changed = true;
      return { ...s, stage: 'studying' as const };
    }
    if (legacy && isLocked(s) && !graded.has(s.id)) return { ...s, stage: 'ready' as const };
    return s;
  });
  return changed ? { ...data, schemaVersion: Math.max(2, data.schemaVersion), semesters } : data;
}

// Run once on pre-planner data. Never replace existing marks, weights or IDs.
export function withProgram(data: AppData): AppData {
  if (data.semesters[0]?.majors) return syncGradedTerms(data);
  const semesters: Semester[] = data.semesters.map((s, i) => ({
    ...s,
    stage: data.courses.some((c) => c.semesterId === s.id && hasMarks(c))
      ? 'studying'
      : i === 0
        ? 'ready'
        : 'planned',
  }));
  const start = Number(semesters[0]?.academicYear.match(/\d{4}/)?.[0] || 2026);
  while (semesters.length < 8) {
    const n = semesters.length + 1,
      year = start + Math.floor((n - 1) / 2);
    semesters.push({
      id: 'program-' + n,
      name: 'Học kỳ ' + n,
      academicYear: year + ' - ' + (year + 1),
      order: n,
      stage: n === 1 ? 'ready' : 'planned',
      targetSemesterGpa: data.settings.targetSemesterGpa,
    });
  }
  semesters[0].majors = [
    { id: 'soc', name: 'SoC Design' },
    { id: 'cmos', name: 'CMOS Design' },
  ];
  const courses = data.courses.map((c) => ({ ...c }));
  for (const [term, code, name, tc, category, majorId] of program) {
    const existing = courses.find((c) => c.code.trim().toUpperCase() === code);
    const course = existing ?? subject(code, name, tc, category);
    const elective = !!majorId || category === 'elective' || category === 'graduation';
    Object.assign(course, { recommendedTerm: term, category, elective });
    if (majorId) course.majorId = majorId;
    const deferred = (code === 'ENG01' || code === 'ME001') && !hasMarks(course);
    if (!existing) {
      if (!deferred && !elective && (term === 1 || !isLocked(semesters[term - 1])))
        course.semesterId = semesters[term - 1].id;
      courses.push(course);
    } else if (deferred && course.semesterId === semesters[0].id) course.semesterId = pool;
  }
  return syncGradedTerms({ ...data, semesters, courses });
}

export type Item = { kind: 'course' | 'major'; id: string };
export type Destination = { kind: 'term' | 'major' | 'pool'; id: string };
export function changeMajors(data: AppData, majors: Major[]): AppData {
  return { ...data, semesters: data.semesters.map((s, i) => (i ? s : { ...s, majors })) };
}

export function validatePlan(data: AppData) {
  const groups = majorsOf(data);
  const ids = new Set(data.semesters.map((s) => s.id));
  const names = new Set(groups.map((g) => g.name.trim().toLocaleLowerCase('vi')));
  if (names.size !== groups.length || names.has('')) throw Error('Tên chuyên ngành trống hoặc trùng.');
  const placed = new Set<string>();
  for (const c of data.courses) {
    if (c.semesterId !== pool && !ids.has(c.semesterId))
      throw Error('Không tìm thấy học kỳ của ' + c.code);
    if (c.majorId && !groups.some((m) => m.id === c.majorId))
      throw Error('Không tìm thấy chuyên ngành của ' + c.code);
    if (c.majorId && c.semesterId !== pool) placed.add(c.majorId);
  }
  if (placed.size > 1)
    throw Error('Chỉ được chọn một chuyên ngành. Hãy trả tổ hợp đang chọn về kho trước.');
  for (const g of groups) {
    const terms = new Set(data.courses.filter((c) => c.majorId === g.id).map((c) => c.semesterId));
    if (terms.size > 1) throw Error('Cần xếp cả tổ hợp ' + g.name + ' vào cùng một học kỳ.');
  }
}

export function moveItem(data: AppData, item: Item, dest: Destination): AppData {
  const selected = data.courses.find((c) => c.id === item.id);
  const groupId = item.kind === 'major' ? item.id : selected?.majorId;
  const members = data.courses.filter((c) => (groupId ? c.majorId === groupId : c.id === item.id));
  if (!members.length) throw Error('Chưa có môn trong tổ hợp này.');
  const locked = new Set(data.semesters.filter(isLocked).map((s) => s.id));
  if (members.some((c) => locked.has(c.semesterId)) || (dest.kind === 'term' && locked.has(dest.id)))
    throw Error('Không thể thay đổi môn của kỳ đang học.');
  let courses: Course[];
  if (dest.kind === 'major') {
    if (item.kind !== 'course' || !selected) throw Error('Chỉ kéo từng môn vào chuyên ngành.');
    if (
      data.courses.some((c) => c.majorId === dest.id && c.semesterId !== pool) ||
      (groupId && selected.semesterId !== pool)
    )
      throw Error('Hãy trả tổ hợp đã xếp về kho trước khi sửa nhóm.');
    courses = data.courses.map((c) =>
      c.id === item.id ? { ...c, semesterId: pool, majorId: dest.id, category: 'major' as const } : c,
    );
  } else {
    const semesterId = dest.kind === 'pool' ? pool : dest.id;
    if (groupId && item.kind === 'course' && dest.kind === 'pool' && selected?.semesterId === pool) {
      courses = data.courses.map((c) => (c.id === item.id ? { ...c, majorId: undefined } : c));
    } else {
      courses = data.courses.map((c) => (members.includes(c) ? { ...c, semesterId } : c));
    }
  }
  const next = { ...data, courses };
  validatePlan(next);
  return next;
}

export function setGradebookVisibility(data: AppData, id: string, visible: boolean): AppData {
  const term = data.semesters.find((s) => s.id === id);
  if (!term || isLocked(term) || data.courses.some((c) => c.semesterId === id && hasMarks(c)))
    throw Error('Học kỳ đã có điểm nên không thể chuyển về kế hoạch.');
  const stage: Semester['stage'] = visible ? 'ready' : 'planned';
  return { ...data, semesters: data.semesters.map((s) => (s.id === id ? { ...s, stage } : s)) };
}
