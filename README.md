# ALStudy — GPA UIT và Focus

Mở `index.html` hoặc chạy `start.bat`. Khi triển khai, sao chép **toàn bộ thư mục dist** sau khi chạy `npm run build`.

- `client/src`: giao diện React và cách tính GPA. `client/index.html` là mẫu HTML.
- `public/focus`: mã Focus và âm thanh. Đường dẫn cũ `focus-on-study/index.html` chuyển tiếp về đây.
- `public/assets`: ảnh thương hiệu đã nén và font Playpen Sans. Ảnh gốc ở `assets/brand-originals`.
- `scripts`: đóng gói. Chạy `npm ci`, `npm run dev` để phát triển và `npm test` để kiểm tra.

Khi Firebase không phản hồi, chọn **Mở bản cục bộ**. Bản này lưu riêng trong trình duyệt, không tự ghi đè dữ liệu đám mây. Xuất JSON ở Cài đặt trước khi chuyển thiết bị. Video YouTube và một số tài nguyên Focus cần Internet.

## 1. Tính năng nổi bật

- **Chạy trực tiếp file `index.html` (Không cần server trên máy)**:
  - Toàn bộ CSS, React UI và Firebase SDK được đóng gói sẵn trong `index.html` tại thư mục gốc.
  - Chỉ cần nhấp đúp mở `index.html` (hoặc chạy `start.bat`) là sử dụng ngay và đồng bộ trực tiếp với Cloud Firestore.
- **Lưu trữ & Sao lưu trên Firebase Cloud Firestore (`UIT-GPA`)**:
  - Project ID: `uit-gpa-manager-2026` (Collection `uit_gpa_data/main` & `uit_gpa_backups`).
  - Tự động lưu có debounce khi nhập điểm hoặc chỉnh sửa, kèm bộ nhớ đệm `localStorage` dự phòng.
  - Kiểm tra dữ liệu đầu vào bằng **Zod** ở cả Frontend và **Firestore Security Rules**.
  - Hỗ trợ sao lưu thủ công lên Cloud, khôi phục bản sao lưu và Nhập/Xuất file JSON.
- **Giao diện Dark Blue hiện đại (`#19283F`)**:
  - Nền chính `#19283F`, sidebar `#223653`, card `#2B405F`, input `#344C6D`, border `#455F82`, nút tương tác chính `#1683F8` (hover `#0869D8`), focus ring `#60A5FA`.
- **Trọng số hiển thị rút gọn (`2-2-6`, `1-3-6`, `2-3-5`)**:
  - Cột trọng số trên bảng môn học hiển thị ngắn gọn như `2-2-6`, cảnh báo khi tổng trọng số khác thang chuẩn.
- **Tính toán điểm mục tiêu thông minh (3 chế độ)**:
  - **Chế độ 1 (Chia đều)**, **Chế độ 2 (Khóa điểm giả định)**, **Chế độ 3 (Mô phỏng kịch bản - Sliders)**.
- **Quy đổi điểm UIT & Tính GPA chính xác**:
  - Tùy chỉnh bảng quy đổi hệ 10 → hệ 4, quy tắc làm tròn và quy tắc xử lý môn học lại/cải thiện.

---

## 2. Cách sử dụng nhanh (Không cần chạy Server)

1. Nhấp đúp chuột trực tiếp vào file **`index.html`** (hoặc chạy **`start.bat`**) để mở ứng dụng trong trình duyệt web.
2. Mọi thay đổi (thêm học kỳ, thêm môn, nhập điểm, chỉnh trọng số, cài đặt) sẽ tự động đồng bộ lên Cloud Firestore của dự án **`UIT-GPA`**.

---

## 3. Lệnh dành cho nhà phát triển (nếu muốn chỉnh sửa mã nguồn)

```powershell
# Cài đặt dependencies
npm install

# Đẩy lại dữ liệu từ server/data/data.json lên Cloud Firestore
npx tsx scripts/push-to-firebase.ts

# Đóng gói lại file index.html độc lập (và dist/index.html)
npm run build

# Chạy bộ kiểm thử tự động (Vitest)
npm test
```

---

## 4. Cấu trúc thư mục

```text
├── index.html                   # Trang chính chạy trực tiếp trên trình duyệt (không cần server)
├── client/src/
│   ├── components/              # StudyNav, CourseTable, GradeReports, CourseModal, SemesterModal, ModalDialog, ConfirmDialog
│   ├── pages/                   # DashboardPage, CourseDetailView, SemestersPage, CoursesPage, SettingsPage
│   ├── hooks/                   # useAppData (đồng bộ Cloud Firestore & auto-save debounce)
│   ├── lib/                     # firebase.ts, gradeCalculator.ts, defaults.ts, schema.ts (Zod)
│   └── types/                   # TypeScript interfaces
├── scripts/
│   ├── build-standalone.ts      # Script đóng gói CSS + JS thành index.html chạy file://
│   └── push-to-firebase.ts      # Script đồng bộ dữ liệu từ server/data/data.json lên Firestore
├── firebase.json                # Cấu hình Firebase Firestore
├── firestore.rules              # Quy tắc bảo mật & kiểm tra schema Firestore
├── firestore.indexes.json       # Định nghĩa index Firestore
└── tests/gpa.test.ts            # Bộ unit test tính toán GPA & lưu trữ
```
