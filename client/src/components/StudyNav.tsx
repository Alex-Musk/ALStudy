import {Home, CalendarDays, BookOpen, Settings, Timer, CheckCircle2, CloudOff, Loader} from 'lucide-react';
import {SaveStatus} from '../types';

const tabs = [
  ['dashboard','Tổng quan', Home], ['semesters','Học kỳ',CalendarDays],
  ['courses','Môn học',BookOpen],
  ['settings','Cài đặt',Settings]
] as const;
export type NavTabId = typeof tabs[number][0];
export function StudyNav({activeTab,onSelectTab,saveStatus,loading,saveError}:{
  loading:boolean;activeTab:NavTabId;onSelectTab:(tab:NavTabId)=>void;saveStatus:SaveStatus;saveError?:string|null
}) {
  const Status = saveStatus==='saved'?CheckCircle2:saveStatus==='saving'?Loader:CloudOff;
  return <>
    <header className="mast">
      <span title={saveError || undefined} role="status" className={saveStatus==='error'?'text-red-700':''}>
        <Status size={18}/>{loading?'Đang tải':saveStatus==='saved'?'Đã lưu':saveStatus==='saving'?'Đang lưu':'Chưa đồng bộ'}
      </span>
      <button onClick={()=>onSelectTab('dashboard')} className="brand">
        <img src="./public/assets/brand/logo.webp" alt=""/>
        <div>ALStudy<small>Chào ngày mới! 🌿</small></div>
      </button>
      <a className="focus-link" href={'./public/focus/index.html'+location.hash}><Timer size={18}/> Focus</a>
    </header>
    <nav className="dock" aria-label="Điều hướng chính">
      {tabs.map(([id,label,Icon])=><button key={id} aria-label={label} title={label} aria-current={activeTab===id?'page':undefined} onClick={()=>onSelectTab(id)}><Icon/></button>)}
    </nav>
  </>
}

