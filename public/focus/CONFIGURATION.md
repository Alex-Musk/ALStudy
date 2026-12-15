# Cấu hình các phần mới

Giao diện, Spotify Embed và nhiệm vụ giữ theo bản ban đầu. Pomodoro được bổ sung cấu hình nhiều phiên học. Thanh dọc chỉ được chuyển thành dock ngang ẩn ở cạnh dưới. Các tính năng khác không được viết lại.

## Không gian

Đã khôi phục Không gian về bản gốc: nhập link YouTube, bốn cảnh gợi ý Shanghai/Beijing/Beach/London và video nền YouTube tự phát tắt tiếng, lặp lại. Không còn dùng thư mục media cho chức năng này.

## Lịch

Nút Lịch mở tab mới tại https://calendar.google.com/calendar/u/3/r/week, đúng liên kết người dùng cung cấp. Đã bỏ lịch nội bộ, Google Calendar API và OAuth; không cần Client ID. Tài khoản được mở phụ thuộc phiên đăng nhập Google trên trình duyệt (đường dẫn `/u/3/` là vị trí tài khoản, không phải danh tính cố định).

## Pomodoro

- Chọn 1–12 phiên. Mỗi phiên có thời gian học riêng (1–180 phút), nghỉ sau phiên đó (0–120 phút). Không có nghỉ sau phiên cuối; nghỉ 0 phút sẽ chuyển thẳng sang phiên học tiếp theo.
- Tự chuyển học → nghỉ → phiên học tiếp. Có báo trạng thái và âm báo ba lượt khi kết thúc mỗi giai đoạn và khi hoàn thành toàn bộ.
- Nút loa thử âm báo. Bắt đầu kích hoạt âm thanh sau thao tác người dùng. Nút tạm dừng/tiếp tục giữ thời gian còn lại; đặt lại trở về phiên đầu. Khi chạy hoặc tạm dừng, phần thiết lập phiên được ẩn. Bấm đặt lại hoặc hoàn thành toàn bộ để hiện lại và chỉnh kế hoạch.
- Chỉ lưu cấu hình các phiên trong trình duyệt. Tải lại web sẽ trở về trạng thái sẵn sàng, không khôi phục lượt đang chạy.
- Dùng mốc thời gian tuyệt đối để tránh đếm chậm khi tab nền bị giảm tần suất chạy. Nếu máy ngủ, khi trở lại sẽ cập nhật đúng giai đoạn và báo một lượt, không phát chồng các chuông đã bỏ lỡ. Tab/web phải còn mở; không có báo thức khi đã đóng trang.

## Âm thanh

Sáu bản ghi mưa, quán cà phê, sóng biển, gió, lửa trại và chim hót được lưu trực tiếp trong `assets/audio`, không hotlink nguồn ngoài. Ghi công/giấy phép ở [CREDITS](assets/audio/CREDITS.md). Hai màu nhiễu hồng/nâu tạo bằng Web Audio; chuông nhiệm vụ và báo hết giờ cũng được tạo trên máy.

Đã bỏ Nhiễu trắng và thanh âm lượng Nhạc khỏi bảng Âm thanh. Widget nhạc Spotify/YouTube riêng vẫn được giữ nguyên.

## Xác minh

Kiểm tra cú pháp JS và UI trong trình duyệt: link Lịch chính xác, cấu hình nhiều phiên, chuyển học/nghỉ, hết toàn bộ, tạm dừng/tiếp tục/đặt lại, bỏ qua nghỉ 0 phút, lưu cấu hình và cập nhật sau khi chạy nền. Giữ nguyên màu kính, bo góc, đồng hồ HH:mm trong suốt và các chức năng khác.
