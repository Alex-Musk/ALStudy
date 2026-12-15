import {useState} from 'react';
import {AppSettings,Course,ScoreComponent} from '../types';
import {calculateCourseScore,convertScore10ToGrade4,resolveEffectiveComponentScore} from '../lib/gradeCalculator';

type TableProps = {
  courses: Course[];
  settings: AppSettings;
  semesterNames?: Map<string,string>;
  onSelectCourse?:(id:string)=>void;
  onSave?:(course:Course, components:ScoreComponent[])=>void;
};

function QuickScore({label,score,commit}:{label:string;score:number|null;commit:(value:number|null)=>void}) {
  const [draft,setDraft]=useState(String(score??''));
  const value=draft.trim().replace(',','.');
  const valid=!value || (/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) && Number(value)<=10);
  return <span className="score-field">
    <input inputMode="decimal" aria-label={label} placeholder="—" value={draft} aria-invalid={!valid}
      onChange={e=>setDraft(e.target.value)}
      onKeyDown={e=>{
        if(e.key==='Enter' && valid) e.currentTarget.blur();
        if(e.key==='Escape') setDraft(String(score??''));
      }}
      onBlur={()=>{
        if(!valid)return;
        const next=value===''?null:Number(value);
        setDraft(String(next??''));
        if(next!==score)commit(next);
      }}/>
    {!valid && <small role="alert">Từ 0 đến 10</small>}
  </span>;
}

function AlignedTable({courses, settings, semesterNames, onSelectCourse, onSave}: TableProps) {
  // Match equivalent assessments across courses without merging repeated quizzes.
  const columns = new Map<string, ScoreComponent>();
  const rows = courses.map(course => {
    const cells = new Map<string, ScoreComponent>();
    for (const item of course.components) {
      const base = item.type === 'custom' ? 'custom:' + item.name.trim().toLocaleLowerCase('vi') : item.type;
      let index = 1;
      while (cells.has(base + ':' + index)) index++;
      const key = base + ':' + index;
      cells.set(key, item);
      if (!columns.has(key)) columns.set(key, item);
    }
    const calc = calculateCourseScore(course.components, course.weightScale ?? settings.defaultWeightScale);
    return {course, cells, calc};
  });
  const keys = Array.from(columns.keys()).sort((a,b) =>
    Number(a.startsWith('final:')) - Number(b.startsWith('final:')));
  return <div className="quick-scroll">
    <table className="quick-table" style={{"--count":keys.length} as React.CSSProperties} aria-label={onSave?'Điểm các môn đang học':'Bảng điểm toàn bộ môn học'}>
      <thead><tr>
        <th scope="col">Môn học</th>
        {keys.map(key => {
          const item = columns.get(key)!;
          const number = key.split(':').pop();
          return <th key={key} scope="col" title={item.name}>
            {item.shortLabel || item.name}{number !== '1' ? ' ' + number : ''}
          </th>;
        })}
        <th scope="col">{onSave?'Trạng thái':'Tổng kết / Trạng thái'}</th>
      </tr></thead>
      <tbody>{rows.map(({course, cells, calc}) => {
        const grade=calc.finalScore10===null?null:convertScore10ToGrade4(calc.finalScore10,settings.conversionTable,settings.roundingBeforeConversion);
        const title=<><strong>{course.name}</strong><small>{course.code} · {course.credits} tín chỉ {semesterNames?.get(course.semesterId)}</small></>;
        return <tr key={course.id}>
        <th scope="row">{onSelectCourse?<button className="course-title" onClick={()=>onSelectCourse?.(course.id)}>{title}</button>:<div className="course-title">{title}</div>}</th>
        {keys.map(key => {
          const item = cells.get(key);
          if (!item) return <td key={key} title="Không áp dụng">—</td>;
          const label = course.code + ' · ' + item.name;
          return <td key={key} title={label}>
            {!onSave?<b className="read-score">{resolveEffectiveComponentScore(item).officialScore??'—'}</b>:item.subComponents?.length ?
              <button className="code" onClick={()=>onSelectCourse?.(course.id)}>
                {resolveEffectiveComponentScore(item).officialScore ?? 'Chi tiết'}
              </button> :
              <QuickScore key={item.id + ':' + item.score} label={label} score={item.score}
                commit={score=>onSave(course,course.components.map(c=>c.id===item.id?{...c,score}:c))}/>}
          </td>;
        })}
        <td>{grade?<b className="code">{calc.finalScore10?.toFixed(2)} · {grade.letterGrade} ({grade.grade4})</b>:
          <span className={'badge '+calc.status}>{calc.status==='in_progress'?'Đang học':'Chưa có điểm'}</span>}</td>
      </tr>})}</tbody>
    </table>
  </div>;
}

export function CourseTable({courses,settings,semesterNames,onSave,onSelectCourse}:TableProps) {
  const [sort,setSort]=useState('default');
  if (onSave && onSelectCourse) return <AlignedTable {...{courses,settings,onSave,onSelectCourse}}/>;
  const rows=courses.map(course=>({course,calc:calculateCourseScore(course.components,course.weightScale??settings.defaultWeightScale)}));
  if(sort==='name')rows.sort((a,b)=>a.course.name.localeCompare(b.course.name,'vi'));
  if(sort==='score')rows.sort((a,b)=>(b.calc.finalScore10??-1)-(a.calc.finalScore10??-1));
  return <>
    {!onSave && <div className="lineup mb-3"><h2>Bảng điểm</h2>
      <select className="picker" aria-label="Sắp xếp môn học" value={sort} onChange={e=>setSort(e.target.value)}>
        <option value="default">Thứ tự ban đầu</option><option value="name">Tên A–Z</option><option value="score">Điểm cao nhất</option>
      </select></div>}
    {!rows.length && <p>Không có môn phù hợp.</p>}
    {!!rows.length && <AlignedTable courses={rows.map(r=>r.course)} settings={settings} semesterNames={semesterNames}/>}
  </>;
}
