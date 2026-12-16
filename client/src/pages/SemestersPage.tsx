import { useEffect, useRef, useState, useMemo, type DragEvent, type MutableRefObject } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  GraduationCap,
  GripVertical,
  Layers,
  LockKeyhole,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { v4 as uuid } from 'uuid';
import type { AppData, Course, Semester, Major } from '../types';
import { calculateSemesterGpa } from '../lib/gradeCalculator';
import {
  categories,
  changeMajors,
  credits,
  hasMarks,
  isLocked,
  majorsOf,
  moveItem,
  pool,
  program,
  setGradebookVisibility,
  inGradebook,
  validatePlan,
  type Destination,
  type Item,
} from '../lib/curriculum';
import { ModalDialog } from '../components/ModalDialog';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SemesterModal } from '../components/SemesterModal';
import { CourseModal } from '../components/CourseModal';

interface Props {
  data: AppData;
  localOnly: boolean;
  onSave: (data: AppData) => Promise<void>;
  onPinned: (id: string) => void;
  onSelectCourse: (id: string) => void;
  onViewSemesterInDashboard: (id: string) => void;
  openCatalog: boolean;
  planState: MutableRefObject<'clean' | 'dirty' | 'saving'>;
}
type DragItem = Item | { kind: 'semester'; id: string; fromTop: boolean };
const toPool: Destination = { kind: 'pool', id: pool };
const labelOf = (error: unknown) => (error instanceof Error ? error.message : 'Không thể lưu kế hoạch.');
const normalize = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd');
const initialTC = Array.from({ length: 8 }, (_, i) =>
  program.reduce((n, row) => n + (row[0] === i + 1 ? row[3] : 0), 0),
);

export function SemestersPage({
  data,
  localOnly,
  onSave,
  onPinned,
  onSelectCourse,
  onViewSemesterInDashboard,
  planState,
  openCatalog,
}: Props) {
  const [draft, setDraft] = useState<AppData | null>(null);
  const plan = draft ?? data;
  const { courses, semesters, settings } = plan;
  const groups = majorsOf(plan);
  const planned = useMemo(() => semesters.filter((s) => !isLocked(s)), [semesters]);
  const current = semesters.filter(inGradebook);

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [catalog, setCatalog] = useState(openCatalog);
  const [courseEdit, setCourseEdit] = useState<Course | null>(null);
  const [semesterEdit, setSemesterEdit] = useState<Semester | null | undefined>(undefined);
  const [groupEdit, setGroupEdit] = useState<Major | null | undefined>(undefined);
  const [confirm, setConfirm] = useState<{
    title: string;
    description: string;
    action: () => void;
  } | null>(null);
  const [pick, setPick] = useState<Item | null>(null);
  const [drag, renderDrag] = useState<DragItem | null>(null);
  // Native dragover may arrive before React paints the floating drop targets.
  const dragSource = useRef<DragItem | null>(null);
  function setDrag(item: DragItem | null) {
    dragSource.current = item;
    renderDrag(item);
  }
  const draggingDown = drag?.kind === 'semester' && drag.fromTop;
  const [hover, setHover] = useState('');
  const [showReference, setShowReference] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const chosen = groups.find((g) => courses.some((c) => c.majorId === g.id && c.semesterId !== pool));
  const unplaced = courses.filter((c) => c.semesterId === pool && !c.majorId);
  const visible = unplaced.filter(
    (c) =>
      (filter === 'all' || filter === c.category) &&
      normalize(c.code + ' ' + c.name).includes(normalize(query.trim())),
  );
  const pickedCourse = pick?.kind === 'course' ? courses.find((c) => c.id === pick.id) : undefined;
  const pickedGroup = groups.find(
    (g) => g.id === (pick?.kind === 'major' ? pick.id : pickedCourse?.majorId),
  );
  const members = (g: Major) => courses.filter((c) => c.majorId === g.id);
  const roster = (s: Semester) => courses.filter((c) => c.semesterId === s.id);

  useEffect(() => {
    planState.current = saving ? 'saving' : draft ? 'dirty' : 'clean';
    const guard = (e: BeforeUnloadEvent) => {
      if (draft || saving) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener('beforeunload', guard);
    return () => {
      planState.current = 'clean';
      window.removeEventListener('beforeunload', guard);
    };
  }, [draft, saving, planState]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(id);
  }, [notice]);

  function change(next: AppData) {
    if (saving) return;
    validatePlan(next);
    setDraft(next);
    setError('');
    setNotice('');
  }
  async function save(next: AppData, afterSave?: () => void) {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      await onSave(next);
      setDraft(null);
      const pinned = next.semesters.find(
        (t) => t.stage === 'ready' && !data.semesters.some((old) => old.id === t.id && inGradebook(old)),
      );
      if (pinned) onPinned(pinned.id);
      setNotice(localOnly ? 'Đã lưu bản cục bộ' : 'Đã lưu lên Firebase');
      if (afterSave) {
        planState.current = 'clean';
        afterSave();
      }
    } catch (e) {
      setError(labelOf(e));
    } finally {
      setSaving(false);
    }
  }
  function setPinned(s: Semester, visible: boolean) {
    try {
      const next = setGradebookVisibility(plan, s.id, visible);
      if (draft) change(next);
      else void save(next);
      if (visible) top.current?.scrollIntoView({ behavior: 'smooth' });
    } catch (e) {
      setError(labelOf(e));
    }
  }
  function openGrades(action: () => void) {
    if (draft) void save(plan, action);
    else action();
  }
  function move(item: Item, dest: Destination) {
    try {
      change(moveItem(plan, item, dest));
      setPick(null);
    } catch (e) {
      setError(labelOf(e));
      setPick(null);
    }
  }
  function draggable(item: DragItem) {
    return {
      draggable: !saving,
      onDragStart: (e: DragEvent) => {
        e.stopPropagation();
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', item.id);
        setDrag(item);
        setNotice('');
        setError('');
      },
      onDragEnd: () => {
        setDrag(null);
        setHover('');
      },
    };
  }
  function zone(dest: Destination | 'pin' | 'unpin') {
    const key = typeof dest === 'string' ? dest : dest.kind + dest.id;
    const accepts = (drag: DragItem | null) =>
      drag &&
      (typeof dest === 'string'
        ? drag.kind === 'semester' && (dest === 'unpin') === drag.fromTop
        : drag.kind !== 'semester');
    return {
      'data-over': hover === key,
      onDragOver: (e: DragEvent) => {
        if (accepts(dragSource.current)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          setHover(key);
        }
      },
      onDragLeave: (e: DragEvent) => {
        if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget))
          setHover('');
      },
      onDrop: (e: DragEvent) => {
        const drag = dragSource.current;
        if (!drag || !accepts(drag)) return;
        e.preventDefault();
        e.stopPropagation();
        setDrag(null);
        setHover('');
        if (typeof dest === 'string') {
          const s = planned.find((t) => t.id === drag.id);
          if (s) setPinned(s, dest === 'pin');
        } else if (drag.kind !== 'semester') move(drag, dest);
      },
    };
  }
  function courseChip(c: Course, locked = false) {
    const item: Item = { kind: 'course', id: c.id };
    return (
      <button
        key={c.id}
        type="button"
        className="course-chip"
        data-category={c.category ?? 'general'}
        title={
          c.code +
          ' · ' +
          c.name +
          ' · ' +
          categories[c.category ?? 'general'] +
          ' · ' +
          c.credits +
          ' TC'
        }
        {...(!locked ? draggable(item) : {})}
        onClick={() => (locked ? openGrades(() => onSelectCourse(c.id)) : setPick(item))}
      >
        <span>
          <small>
            {c.code}
            {c.recommendedTerm && c.semesterId === pool ? ' · HK' + c.recommendedTerm : ''}
          </small>
          {c.name}
        </span>
        <b>{c.credits}</b>
      </button>
    );
  }
  function graduationChoices(s: Semester) {
    const choices = [['CE505'], ['CE507'], ['CE508', 'CE512']];
    const subjects = choices.map((codes) =>
      codes.map((code) => courses.find((c) => c.code === code && !c.majorId && !c.isRetake)),
    );
    return (
      <div className="term-choices">
        <b>Chọn phương án tốt nghiệp</b>
        {subjects.map((items, i) => {
          const available = items.filter((c): c is Course => !!c && c.semesterId === pool);
          if (available.length !== items.length) return null;
          return (
            <button
              key={i}
              onClick={() => {
                const next = available.reduce(
                  (d, c) => moveItem(d, { kind: 'course', id: c.id }, { kind: 'term', id: s.id }),
                  plan,
                );
                change(next);
              }}
            >
              <small>
                {available.map((c) => c.code).join(' + ')} · {credits(available)} TC
              </small>
              {available.map((c) => c.name).join(' + ')}
            </button>
          );
        })}
      </div>
    );
  }
  function termCard(s: Semester) {
    const rows = roster(s),
      locked = isLocked(s);
    const group = groups.find((g) => rows.some((c) => c.majorId === g.id));
    const groupRows = rows.filter((c) => c.majorId);
    const ref = initialTC[s.order - 1];
    return (
      <article
        key={s.id}
        className={'term-card ' + (locked ? 'fixed-term' : '')}
        {...(!locked ? zone({ kind: 'term', id: s.id }) : {})}
        data-term={s.order}
        {...(!inGradebook(s) ? draggable({ kind: 'semester', id: s.id, fromTop: false }) : {})}
      >
        <div className="term-head">
          {locked ? (
            <LockKeyhole size={15} />
          ) : inGradebook(s) ? (
            <BookOpen size={15} />
          ) : (
            <GripVertical size={17} />
          )}
          <strong>{s.name}</strong>
          <b>{credits(rows)} TC</b>
          <button aria-label={'Sửa ' + s.name} onClick={() => setSemesterEdit(s)}>
            <Pencil size={14} />
          </button>
          {!locked && (
            <button
              disabled={semesters.length === 1}
              aria-label={'Xóa ' + s.name}
              onClick={() =>
                setConfirm({
                  title: 'Xóa ' + s.name + '?',
                  description: 'Các môn trong học kỳ này sẽ trở về kho. Điểm đã nhập được giữ nguyên.',
                  action: () =>
                    change({
                      ...plan,
                      semesters: semesters
                        .filter((x) => x.id !== s.id)
                        .map((x, i) => (i === 0 ? { ...x, majors: groups } : x)),
                      courses: courses.map((c) =>
                        c.semesterId === s.id ? { ...c, semesterId: pool } : c,
                      ),
                    }),
                })
              }
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
        <div className="term-meta">
          <span>
            {locked ? 'Đã khóa' : rows.length + ' môn'} · {s.academicYear}
          </span>
          {ref != null && <span>CTĐT: {ref} TC</span>}
        </div>
        <div className="chip-stack">
          {rows.filter((c) => !c.majorId).map((c) => courseChip(c, locked))}
          {group && (
            <div className="bundle" {...(!locked ? draggable({ kind: 'major', id: group.id }) : {})}>
              <button
                className="bundle-name"
                onClick={() => !locked && setPick({ kind: 'major', id: group.id })}
              >
                {group.name} · {credits(groupRows)} TC
              </button>
              {groupRows.map((c) => courseChip(c, locked))}
            </div>
          )}
          {!locked && s.order === 7 && !chosen && (
            <div className="term-choices">
              <b>Chọn một tổ hợp</b>
              {groups
                .filter((g) => members(g).length > 0)
                .map((g) => (
                  <button
                    key={g.id}
                    onClick={() => move({ kind: 'major', id: g.id }, { kind: 'term', id: s.id })}
                  >
                    {g.name} · {credits(members(g))} TC
                    <small>
                      {members(g)
                        .map((c) => c.code)
                        .join(' · ')}
                    </small>
                  </button>
                ))}
            </div>
          )}
          {!locked &&
            s.order === 8 &&
            !courses.some((c) => c.category === 'graduation' && c.semesterId !== pool) &&
            graduationChoices(s)}
          {!locked && (
            <button
              className="drop-slot"
              onClick={() => {
                setQuery('');
                setFilter('all');
                document.getElementById('course-pool')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              {rows.length ? '＋ Thả môn vào đây' : 'Kéo môn hoặc tổ hợp vào đây'}
            </button>
          )}
        </div>
        {!locked && (
          <button className="start-term" onClick={() => setPinned(s, !inGradebook(s))}>
            {inGradebook(s) ? (
              <>
                <ArrowDown size={14} />
                Đưa về kế hoạch
              </>
            ) : (
              <>
                <ArrowUp size={14} />
                Đưa lên bảng điểm
              </>
            )}
          </button>
        )}
      </article>
    );
  }
  return (
    <div className="planner" ref={top} aria-busy={saving} inert={saving}>
      <div className="lineup">
        <div>
          <h1>Học kỳ của mình</h1>
          <p className="hint">
            Thiết kế vi mạch · {semesters.length} học kỳ · {courses.length} môn
          </p>
        </div>
        <button className="soft" onClick={() => setSemesterEdit(null)}>
          <Plus size={16} />
          Thêm học kỳ
        </button>
      </div>
      <section className="study-area" {...zone('pin')}>
        <div className="lineup">
          <h2>
            <GraduationCap /> Học kỳ trên bảng điểm
          </h2>
          <span className="hint">
            Kéo kỳ lên để nhập điểm. Danh sách môn chỉ khóa khi lưu điểm đầu tiên.
          </span>
        </div>
        {!current.length && (
          <p className="hint">Thả học kỳ vào đây hoặc chọn “Đưa lên bảng điểm” bên dưới.</p>
        )}
        <div className="study-grid">
          {current.map((s) => {
            const rows = roster(s),
              summary = calculateSemesterGpa(rows, settings);
            const done = summary.completedCourseCount === rows.length && rows.length > 0;
            return (
              <article
                className="paper study-card"
                key={s.id}
                data-gradebook={s.order}
                {...(!isLocked(s) ? draggable({ kind: 'semester', id: s.id, fromTop: true }) : {})}
                {...(!isLocked(s) ? zone({ kind: 'term', id: s.id }) : {})}
              >
                <div className="lineup">
                  <div>
                    <h2>
                      {s.name}
                      <span className="code">
                        {isLocked(s) ? <LockKeyhole size={12} /> : <GripVertical size={12} />}
                        {!isLocked(s) ? 'Chờ nhập điểm' : done ? 'Hoàn thành' : 'Đang học'}
                      </span>
                    </h2>
                    <small>{s.academicYear}</small>
                  </div>
                  <button
                    className="soft"
                    aria-label={'Đổi tên và mục tiêu ' + s.name}
                    onClick={() => setSemesterEdit(s)}
                  >
                    <Pencil size={15} />
                  </button>
                </div>
                <div className="study-stats">
                  <div>
                    GPA<b>{summary.actualGpa?.toFixed(2) ?? '—'}</b>
                    <small>
                      {summary.actualGpa10 != null
                        ? summary.actualGpa10.toFixed(2) + '/10'
                        : 'Chưa đủ điểm'}
                    </small>
                  </div>
                  <div>
                    Dự kiến<b>{summary.projectedGpa?.toFixed(2) ?? '—'}</b>
                    <small>
                      {summary.projectedGpa10 != null ? summary.projectedGpa10.toFixed(2) + '/10' : '—'}
                    </small>
                  </div>
                  <div>
                    Mục tiêu<b>{s.targetSemesterGpa?.toFixed(2) ?? '—'}</b>
                    <small>Hệ 4</small>
                  </div>
                  <div>
                    Tín chỉ<b>{credits(rows)}</b>
                    <small>Đã học: {summary.completedCredits}</small>
                  </div>
                </div>
                <div className="lineup">
                  <details className="semester-list">
                    <summary>
                      {rows.length} môn · {summary.completedCourseCount} hoàn thành
                    </summary>
                    {rows.map((c) => (
                      <button key={c.id} onClick={() => openGrades(() => onSelectCourse(c.id))}>
                        {c.code} · {c.name} ({c.credits} TC)
                      </button>
                    ))}
                  </details>
                  <button
                    className="open-grades"
                    onClick={() => openGrades(() => onViewSemesterInDashboard(s.id))}
                  >
                    {draft ? 'Lưu và mở bảng điểm' : 'Bảng điểm'} <ArrowUpRight size={15} />
                  </button>
                  {!isLocked(s) && (
                    <button className="open-grades" onClick={() => setPinned(s, false)}>
                      <ArrowDown size={14} />
                      Đưa về kế hoạch
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
      {drag?.kind === 'semester' && (
        <div
          className={'start-target ' + (draggingDown ? 'return-plan' : '')}
          {...zone(draggingDown ? 'unpin' : 'pin')}
        >
          {draggingDown ? (
            <>
              <ArrowDown size={18} />
              Thả để đưa về kế hoạch
            </>
          ) : (
            <>
              <ArrowUp size={18} />
              Thả để đưa lên bảng điểm
            </>
          )}
        </div>
      )}
      {drag && drag.kind !== 'semester' && (
        <div className="drag-targets">
          <span {...zone(toPool)}>Kho môn</span>
          {planned.map((t) => (
            <span key={t.id} {...zone({ kind: 'term', id: t.id })}>
              HK{t.order}
            </span>
          ))}
        </div>
      )}
      <section {...zone('unpin')}>
        <div className="lineup">
          <h2>
            <Layers /> Sắp xếp môn học
          </h2>
          <button
            className="ref-btn"
            onClick={() => setShowReference(!showReference)}
            aria-expanded={showReference}
          >
            Chương trình gốc <ChevronDown size={15} />
          </button>
        </div>
        {showReference && (
          <div className="paper reference">
            {initialTC.map((tc, i) => (
              <details key={i}>
                <summary>
                  Học kỳ {i + 1} · {tc} TC
                </summary>
                {program
                  .filter((p) => p[0] === i + 1)
                  .map(([, code, name, credit, category, g]) => (
                    <p key={code}>
                      {code} · {name} · {credit} TC ·{' '}
                      {g || category === 'graduation' || category === 'elective'
                        ? 'Tự chọn'
                        : 'Bắt buộc'}
                    </p>
                  ))}
              </details>
            ))}
          </div>
        )}
        <p className="hint">
          Kéo hoặc chạm vào môn để chuyển. TC trên thẻ là số đã xếp; CTĐT tính cả các phương án tự chọn.
        </p>
        <div className="key-row">
          {Object.entries(categories).map(([k, v]) => (
            <span key={k} data-category={k}>
              {v}
            </span>
          ))}
        </div>
        <div className="term-grid">{semesters.map(termCard)}</div>
      </section>
      <div className="planner-tools">
        <section className="paper" id="course-pool" {...zone(toPool)}>
          <div className="lineup">
            <h2>
              <BookOpen /> Kho môn học <small>{unplaced.length}</small>
            </h2>
            <button
              className="soft"
              onClick={() => {
                setCourseEdit(null);
                setCatalog(true);
              }}
            >
              <Plus size={15} />
              Thêm môn
            </button>
          </div>
          <p className="hint">Môn chưa xếp kỳ. Thả môn hoặc tổ hợp vào đây để gỡ khỏi kỳ.</p>
          <div className="pool-search">
            <label className="picker">
              <Search size={16} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tên, mã môn…"
                aria-label="Tìm trong kho"
              />
            </label>
            <select
              className="picker"
              aria-label="Lọc nhóm môn"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">Tất cả nhóm</option>
              {Object.entries(categories).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="pool-items">{visible.map((c) => courseChip(c))}</div>
          {!visible.length && <p className="hint">Không có môn phù hợp.</p>}
          <p className="grad-note">Tốt nghiệp: CE505 hoặc CE507 hoặc bộ đôi CE508 + CE512 (10 TC).</p>
        </section>
        <section className="paper">
          <div className="lineup">
            <h2>
              <Layers /> Chuyên ngành
            </h2>
            <button className="soft" onClick={() => setGroupEdit(null)}>
              <Plus size={15} />
              Thêm chuyên ngành
            </button>
          </div>
          <p className="hint">
            Thả môn vào nhóm, rồi kéo cả nhóm lên một kỳ.{' '}
            {chosen
              ? 'Đang chọn ' + chosen.name + '.'
              : 'Chỉ chọn một chuyên ngành cho toàn chương trình.'}
          </p>
          {groups.map((g) => {
            const list = members(g),
              assigned = semesters.find((t) => t.id === list[0]?.semesterId);
            const blocked = !!chosen && chosen.id !== g.id;
            return (
              <div
                key={g.id}
                data-group={g.id}
                className={'major-box ' + (blocked ? 'other-major' : '')}
                {...zone({ kind: 'major', id: g.id })}
              >
                <div className="lineup">
                  <button
                    className="group-handle"
                    disabled={!list.length || (!!assigned && isLocked(assigned))}
                    {...(!assigned || !isLocked(assigned) ? draggable({ kind: 'major', id: g.id }) : {})}
                    onClick={() => setPick({ kind: 'major', id: g.id })}
                  >
                    <GripVertical size={16} />
                    {g.name} · {credits(list)} TC
                  </button>
                  {!assigned && (
                    <button aria-label={'Sửa ' + g.name} onClick={() => setGroupEdit(g)}>
                      <Pencil size={15} />
                    </button>
                  )}
                </div>
                {assigned ? (
                  <span className="code">
                    {assigned.name} · {isLocked(assigned) ? 'Đã khóa' : 'Đã xếp'}
                  </span>
                ) : (
                  <div className="major-items">
                    {list.map((c) => courseChip(c))}
                    {!list.length && <p className="hint">Thả môn vào nhóm này</p>}
                  </div>
                )}
                {blocked && <small>Không thể xếp cùng {chosen?.name}.</small>}
              </div>
            );
          })}
        </section>
      </div>
      <div className="plan-actions" data-changed={!!draft && !drag}>
        <span role="status">
          {draft ? 'Có thay đổi chưa lưu' : localOnly ? 'Bản cục bộ' : 'Đã lưu lên Firebase'}
        </span>
        <button
          className="soft"
          disabled={!draft || saving}
          onClick={() => {
            setDraft(null);
            setError('');
            setNotice('');
          }}
        >
          <RotateCcw size={15} />
          Hoàn tác
        </button>
        <button className="primary" disabled={!draft || saving} onClick={() => void save(plan)}>
          <Save size={16} />
          {saving ? 'Đang lưu…' : 'Lưu kế hoạch'}
        </button>
      </div>
      {(notice || error) && (
        <div className={'plan-toast ' + (error ? 'problem' : '')} role={error ? 'alert' : 'status'}>
          {!error && <Check size={16} />}
          {error || notice}
          <button
            aria-label="Đóng thông báo"
            onClick={() => {
              setNotice('');
              setError('');
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {catalog && (
        <CourseModal
          open
          onClose={() => {
            setCatalog(false);
            setCourseEdit(null);
          }}
          semesters={planned}
          existingCourses={courses}
          defaultSemesterId={pool}
          defaultWeightScale={settings.defaultWeightScale}
          editingCourse={courseEdit}
          onSave={(payload) => {
            const course: Course = {
              ...courseEdit,
              ...payload,
              id: courseEdit?.id ?? uuid(),
              elective:
                courseEdit?.category === payload.category
                  ? courseEdit.elective
                  : payload.category === 'elective' || payload.category === 'graduation',
            };
            change({
              ...plan,
              courses: courseEdit
                ? courses.map((c) => (c.id === course.id ? course : c))
                : [...courses, course],
            });
            setQuery('');
            setFilter('all');
            setNotice('Đã cập nhật bản nháp. Nhấn Lưu kế hoạch để xác nhận.');
          }}
        />
      )}
      {semesterEdit !== undefined && (
        <SemesterModal
          open
          editingSemester={semesterEdit}
          onClose={() => setSemesterEdit(undefined)}
          onSave={(name, academicYear, targetSemesterGpa) => {
            const info = { name, academicYear, targetSemesterGpa };
            change({
              ...plan,
              semesters: semesterEdit
                ? semesters.map((s) => (s.id === semesterEdit.id ? { ...s, ...info } : s))
                : [
                    ...semesters,
                    {
                      ...info,
                      id: uuid(),
                      stage: 'planned',
                      order: Math.max(0, ...semesters.map((s) => s.order)) + 1,
                    },
                  ],
            });
          }}
        />
      )}
      {groupEdit !== undefined && (
        <ModalDialog
          open
          title={groupEdit ? 'Sửa chuyên ngành' : 'Thêm chuyên ngành'}
          onClose={() => setGroupEdit(undefined)}
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const input = e.currentTarget.elements.namedItem('major') as HTMLInputElement;
              const name = input.value.trim();
              if (
                !name ||
                groups.some((g) => g.id !== groupEdit?.id && normalize(g.name) === normalize(name))
              ) {
                input.setCustomValidity('Nhập tên chuyên ngành khác.');
                input.reportValidity();
                return;
              }
              change(
                changeMajors(
                  plan,
                  groupEdit
                    ? groups.map((g) => (g.id === groupEdit.id ? { ...g, name } : g))
                    : [...groups, { name, id: uuid() }],
                ),
              );
              setGroupEdit(undefined);
            }}
          >
            <label>
              Tên chuyên ngành
              <input
                className="picker w-full mt-2"
                name="major"
                required
                maxLength={70}
                defaultValue={groupEdit?.name}
                onChange={(e) => e.target.setCustomValidity('')}
                placeholder="VD: Thiết kế số"
              />
            </label>
            <div className="lineup">
              {groupEdit && !members(groupEdit).length && (
                <button
                  type="button"
                  className="text-red-700"
                  onClick={() => {
                    change(
                      changeMajors(
                        plan,
                        groups.filter((g) => g.id !== groupEdit.id),
                      ),
                    );
                    setGroupEdit(undefined);
                  }}
                >
                  Xóa nhóm trống
                </button>
              )}
              <button className="primary">Xác nhận</button>
            </div>
          </form>
        </ModalDialog>
      )}
      {pick && (
        <ModalDialog
          open
          title={pickedCourse?.name ?? pickedGroup?.name ?? 'Chuyển môn'}
          onClose={() => setPick(null)}
        >
          <div className="move-menu">
            <p>
              {pickedGroup
                ? 'Chuyển cả tổ hợp ' + pickedGroup.name + ' · ' + credits(members(pickedGroup)) + ' TC'
                : pickedCourse?.code + ' · ' + pickedCourse?.credits + ' TC'}
            </p>
            <div className="destinations">
              {planned.map((t) => (
                <button
                  className="soft"
                  key={t.id}
                  onClick={() => move(pick, { kind: 'term', id: t.id })}
                >
                  {t.name}
                </button>
              ))}
            </div>
            {pickedCourse && !pickedGroup && (
              <>
                <strong>Thêm vào chuyên ngành</strong>
                <div className="destinations">
                  {groups.map((g) => (
                    <button
                      key={g.id}
                      className="soft"
                      onClick={() => move(pick, { kind: 'major', id: g.id })}
                    >
                      {g.name}
                    </button>
                  ))}
                </div>
              </>
            )}
            {(pickedCourse?.semesterId !== pool || pickedGroup) && (
              <button className="soft" onClick={() => move(pick, toPool)}>
                {pickedCourse?.semesterId === pool ? 'Gỡ môn khỏi nhóm' : 'Trả về kho'}
              </button>
            )}
            {pickedCourse && !pickedGroup && (
              <div className="lineup">
                <button
                  className="soft"
                  onClick={() => {
                    setCourseEdit(pickedCourse);
                    setCatalog(true);
                    setPick(null);
                  }}
                >
                  Sửa môn
                </button>
                {!hasMarks(pickedCourse) && (
                  <button
                    className="text-red-700"
                    onClick={() => {
                      setPick(null);
                      setConfirm({
                        title: 'Xóa ' + pickedCourse.code + '?',
                        description: 'Môn này sẽ bị gỡ khỏi chương trình của bạn khi lưu.',
                        action: () =>
                          change({ ...plan, courses: courses.filter((c) => c.id !== pickedCourse.id) }),
                      });
                    }}
                  >
                    Xóa môn
                  </button>
                )}
              </div>
            )}
          </div>
        </ModalDialog>
      )}
      {confirm && (
        <ConfirmDialog
          open
          title={confirm.title}
          description={confirm.description}
          onClose={() => setConfirm(null)}
          onConfirm={confirm.action}
          confirmLabel="Xóa"
        />
      )}
    </div>
  );
}
