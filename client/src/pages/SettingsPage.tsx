import {CumulativeGoal} from '../components/GradeReports';
import React, { useRef, useState } from 'react';
import {
  Edit3,
  RotateCcw,
  Download,
  Upload,
  History,
  Check,
  ShieldCheck,
} from 'lucide-react';
import {
  AppSettings,
  Course,
  RetakePolicy,
  RoundingMode,
  Semester,
} from '../types';
import {
  DEFAULT_CLASSIFICATIONS,
  DEFAULT_CONVERSION_TABLE,
} from '../lib/defaults';
import { BackupMetaItem } from '../hooks/useAppData';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface SettingsPageProps {
  semesters: Semester[];
  courses: Course[];
  settings: AppSettings;
  backups: BackupMetaItem[];
  onUpdateSettings: (patch: Partial<AppSettings>, immediate?: boolean) => void;
  onCreateBackup: (label?: string) => Promise<unknown>;
  onRestoreBackup: (filename: string) => Promise<unknown>;
  onExportJson: () => void;
  onImportJson: (payload: unknown) => Promise<unknown>;
  onResetDefault: () => Promise<void>;
}

type SettingsTab = 'general' | 'conversion' | 'data';

export const SettingsPage: React.FC<SettingsPageProps> = ({
  semesters,
  courses,
  settings,
  backups,
  onUpdateSettings,
  onCreateBackup,
  onRestoreBackup,
  onExportJson,
  onImportJson,
  onResetDefault,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [isEditingTable, setIsEditingTable] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [restoreFilename, setRestoreFilename] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3200);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await onImportJson(parsed);
      showToast('Đã nhập và khôi phục dữ liệu từ file JSON thành công!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'File JSON không hợp lệ');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
<h1>Cài đặt</h1>
        {statusMessage && (
          <div className="px-4 py-2 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-700 text-xs font-semibold">
            {statusMessage}
          </div>
        )}
      </div>


<div className="prefs">
 {([['general','Chung'],['conversion','Quy đổi điểm'],['data','Dữ liệu']] as const).map(([id,label])=>
 <button key={id} className="soft" aria-pressed={activeTab===id} onClick={()=>setActiveTab(id)}>{label}</button>)}
</div>
{activeTab==='general' && (<>
<CumulativeGoal {...{courses,settings,semesters,onUpdateSettings}}/>
              <div className="bg-[#FFFFFF] border border-[#C8DED0] rounded-xl p-5 space-y-4">
                <h2 className="text-base font-bold text-[#0F291E]">
                  Quy tắc tính điểm
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#3F5C4F] mb-1">
                      Thang tổng trọng số mặc định
                    </label>
                    <select
                      value={settings.defaultWeightScale}
                      onChange={(e) =>
                        onUpdateSettings({ defaultWeightScale: Number(e.target.value) }, true)
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-xs sm:text-sm text-[#0F291E]"
                    >
                      <option value={10}>Thang 10 (Rút gọn: 2-2-6, 1-3-6)</option>
                      <option value={100}>Thang 100 (Phần trăm: 20-20-60)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#3F5C4F] mb-1">
                      Làm tròn điểm hệ 10 trước khi quy đổi
                    </label>
                    <select
                      value={settings.roundingBeforeConversion}
                      onChange={(e) =>
                        onUpdateSettings(
                          { roundingBeforeConversion: e.target.value as RoundingMode },
                          true
                        )
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-xs sm:text-sm text-[#0F291E]"
                    >
                      <option value="none">Không làm tròn sớm (Giữ nguyên chính xác)</option>
                      <option value="1_decimal">Làm tròn 1 chữ số thập phân (VD: 7.95 → 8.0)</option>
                      <option value="2_decimals">Làm tròn 2 chữ số thập phân</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#3F5C4F] mb-1">
                      Quy tắc xử lý môn học lại / cải thiện
                    </label>
                    <select
                      value={settings.retakePolicy}
                      onChange={(e) =>
                        onUpdateSettings({ retakePolicy: e.target.value as RetakePolicy }, true)
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#F6FBF8] border border-[#C8DED0] text-xs sm:text-sm text-[#0F291E]"
                    >
                      <option value="highest">Lấy điểm cao nhất giữa các lần học</option>
                      <option value="latest">Lấy điểm ở lần học mới nhất</option>
                      <option value="average">Tính trung bình các lần học</option>
                    </select>
                  </div>
                </div>
              </div>
            </>
          )}
{activeTab==='conversion' && (
              <div className="bg-[#FFFFFF] border border-[#C8DED0] rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-[#0F291E]">
                      Quy đổi điểm hệ 10 → hệ 4 (UIT)
                    </h2>
                    <p className="text-xs text-[#3F5C4F] mt-0.5">
                      Bảng cấu hình tham khảo mặc định. Bạn có thể chỉnh sửa theo quy chế đào tạo cụ thể của khóa mình.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditingTable((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E3F4EC] hover:bg-[#F6FBF8] border border-[#C8DED0] text-xs font-medium text-[#0F291E] transition-colors"
                    >
                      {isEditingTable ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                          Xong
                        </>
                      ) : (
                        <>
                          <Edit3 className="w-3.5 h-3.5 text-[#1A7C58]" />
                          Chỉnh sửa
                        </>
                      )}
                    </button>

                    {isEditingTable && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateSettings(
                            {
                              conversionTable: DEFAULT_CONVERSION_TABLE,
                              classifications: DEFAULT_CLASSIFICATIONS,
                            },
                            true
                          );
                          showToast('Đã khôi phục bảng quy đổi mặc định!');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F6FBF8] hover:bg-[#D1EBDE] text-xs text-[#3F5C4F] hover:text-[#136345] border border-[#C8DED0]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Mặc định
                      </button>
                    )}
                  </div>
                </div>

                {/* Bảng ngang gọn giống Mockup */}
                {!isEditingTable ? (
                  <div className="overflow-x-auto rounded-lg border border-[#C8DED0]">
                    <table className="w-full text-center text-xs sm:text-sm border-collapse">
                      <thead>
                        <tr className="bg-[#E3F4EC] text-[#3F5C4F] border-b border-[#C8DED0]">
                          <th className="px-3 py-2.5 text-left font-medium">Khoảng điểm (Hệ 10)</th>
                          {settings.conversionTable.map((rule) => (
                            <th key={rule.id} className="px-2.5 py-2.5 font-medium whitespace-nowrap">
                              {rule.minScore10 === 0
                                ? `< ${
                                    settings.conversionTable.find((r) => r.grade4 === 1.0)
                                      ?.minScore10 ?? 3.0
                                  }`
                                : `${rule.minScore10.toFixed(1)} – ${Math.min(
                                    10,
                                    Math.floor(rule.maxScore10 * 10) / 10
                                  ).toFixed(1)}`}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="bg-[#FFFFFF] text-[#0F291E] border-b border-[#C8DED0]/60">
                          <td className="px-3 py-2.5 text-left text-[#3F5C4F] font-medium">
                            Điểm hệ 4
                          </td>
                          {settings.conversionTable.map((rule) => (
                            <td key={rule.id} className="px-2.5 py-2.5 font-bold text-[#1A7C58]">
                              {rule.grade4.toFixed(2)}
                            </td>
                          ))}
                        </tr>
                        <tr className="bg-[#E3F4EC]/60 text-[#3F5C4F]">
                          <td className="px-3 py-2 text-left font-medium">Điểm chữ</td>
                          {settings.conversionTable.map((rule) => (
                            <td key={rule.id} className="px-2.5 py-2 font-semibold text-[#0F291E]">
                              {rule.letterGrade}
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {settings.conversionTable.map((rule, idx) => (
                      <div
                        key={rule.id}
                        className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-2.5 rounded-lg bg-[#E3F4EC] border border-[#C8DED0] items-center text-xs"
                      >
                        <div>
                          <label className="text-[10px] text-[#3F5C4F] block">Từ (Hệ 10)</label>
                          <input
                            type="number"
                            min={0}
                            max={10}
                            step="0.1"
                            value={rule.minScore10}
                            onChange={(e) => {
                              const next = [...settings.conversionTable];
                              next[idx] = { ...rule, minScore10: Number(e.target.value) };
                              onUpdateSettings({ conversionTable: next });
                            }}
                            className="w-full px-2 py-1 rounded bg-[#F6FBF8] border border-[#C8DED0] text-[#0F291E]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-[#3F5C4F] block">Đến (Hệ 10)</label>
                          <input
                            type="number"
                            min={0}
                            max={10}
                            step="0.1"
                            value={rule.maxScore10}
                            onChange={(e) => {
                              const next = [...settings.conversionTable];
                              next[idx] = { ...rule, maxScore10: Number(e.target.value) };
                              onUpdateSettings({ conversionTable: next });
                            }}
                            className="w-full px-2 py-1 rounded bg-[#F6FBF8] border border-[#C8DED0] text-[#0F291E]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-[#3F5C4F] block">Điểm hệ 4</label>
                          <input
                            type="number"
                            min={0}
                            max={4}
                            step="0.1"
                            value={rule.grade4}
                            onChange={(e) => {
                              const next = [...settings.conversionTable];
                              next[idx] = { ...rule, grade4: Number(e.target.value) };
                              onUpdateSettings({ conversionTable: next });
                            }}
                            className="w-full px-2 py-1 rounded bg-[#F6FBF8] border border-[#C8DED0] font-bold text-[#1A7C58]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-[#3F5C4F] block">Điểm chữ</label>
                          <input
                            type="text"
                            value={rule.letterGrade}
                            onChange={(e) => {
                              const next = [...settings.conversionTable];
                              next[idx] = { ...rule, letterGrade: e.target.value };
                              onUpdateSettings({ conversionTable: next });
                            }}
                            className="w-full px-2 py-1 rounded bg-[#F6FBF8] border border-[#C8DED0] text-[#0F291E]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-[#3F5C4F] block">Xếp loại môn</label>
                          <input
                            type="text"
                            value={rule.classification}
                            onChange={(e) => {
                              const next = [...settings.conversionTable];
                              next[idx] = { ...rule, classification: e.target.value };
                              onUpdateSettings({ conversionTable: next });
                            }}
                            className="w-full px-2 py-1 rounded bg-[#F6FBF8] border border-[#C8DED0] text-[#0F291E]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
)}
          {/* TAB DỮ LIỆU & SAO LƯU */}
          {activeTab === 'data' && (
            <div className="space-y-5">
              <div className="bg-[#FFFFFF] border border-[#C8DED0] rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-[#0F291E] flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-emerald-700" />
                      Dữ liệu & sao lưu
                    </h2>
                    <p className="text-xs text-[#3F5C4F] mt-0.5">
                      Dữ liệu được đồng bộ trực tiếp lên Cloud Firestore của dự án Firebase UIT_GPA (Project ID: uit-gpa-manager-2026) và kiểm tra hợp lệ bằng Zod. Bạn có thể mở trực tiếp file index.html trên trình duyệt mà không cần chạy server trên máy.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={async () => {
                      await onCreateBackup('manual');
                      showToast('Đã tạo bản sao lưu thủ công thành công!');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1A7C58] hover:bg-[#136345] text-xs font-semibold text-white transition-colors"
                  >
                    <History className="w-4 h-4" />
                    Sao lưu thủ công ngay
                  </button>

                  <button
                    type="button"
                    onClick={onExportJson}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E3F4EC] hover:bg-[#F6FBF8] border border-[#C8DED0] text-xs font-semibold text-[#0F291E] transition-colors"
                  >
                    <Upload className="w-4 h-4 text-[#1A7C58]" />
                    Xuất file JSON
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E3F4EC] hover:bg-[#F6FBF8] border border-[#C8DED0] text-xs font-semibold text-[#0F291E] transition-colors"
                  >
                    <Download className="w-4 h-4 text-[#1A7C58]" />
                    Nhập từ file JSON
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmResetOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-xs font-semibold text-red-700 transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Khôi phục 7 môn Học kỳ 1 mặc định
                  </button>
                </div>
              </div>

              {/* Danh sách các bản sao lưu */}
              <div className="bg-[#FFFFFF] border border-[#C8DED0] rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#0F291E]">
                  Danh sách bản sao lưu ({backups.length})
                </h3>
                {backups.length === 0 ? (
                  <p className="text-xs text-[#3F5C4F]">
                    Chưa có bản sao lưu nào. Nhấn "Sao lưu thủ công ngay" để tạo bản sao lưu đầu tiên.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {backups.map((b) => (
                      <div
                        key={b.filename}
                        className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[#E3F4EC] border border-[#C8DED0] text-xs"
                      >
                        <div>
                          <div className="font-semibold text-[#0F291E]">{b.filename}</div>
                          <div className="text-[#3F5C4F] text-[11px]">
                            Thời gian: {new Date(b.createdAt).toLocaleString('vi-VN')} • Kích thước:{' '}
                            {(b.sizeBytes / 1024).toFixed(1)} KB
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setRestoreFilename(b.filename)}
                          className="px-3 py-1.5 rounded-lg bg-[#1A7C58] hover:bg-[#136345] text-white font-semibold transition-colors"
                        >
                          Khôi phục bản này
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}


      <ConfirmDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={async () => {
          await onResetDefault();
          showToast('Đã khôi phục dữ liệu Học kỳ 1 mặc định (7 môn UIT)!');
        }}
        title="Khôi phục dữ liệu mặc định?"
        description="Hệ thống sẽ tự động tạo một bản sao lưu dữ liệu hiện tại của bạn, sau đó đặt lại danh sách môn học về 7 môn mặc định của Học kỳ 1 UIT."
        confirmLabel="Đồng ý đặt lại"
      />

      <ConfirmDialog
        open={Boolean(restoreFilename)}
        onClose={() => setRestoreFilename(null)}
        onConfirm={async () => {
          if (restoreFilename) {
            await onRestoreBackup(restoreFilename);
            showToast(`Đã khôi phục dữ liệu từ ${restoreFilename}!`);
          }
        }}
        title="Khôi phục từ bản sao lưu?"
        description={`Bạn có muốn khôi phục dữ liệu từ bản sao lưu "${restoreFilename}" không? Dữ liệu hiện tại sẽ được tự động sao lưu trước khi ghi đè.`}
        confirmLabel="Khôi phục ngay"
        danger={false}
      />
    </div>
  );
};

