## Kiểm thử v3 trên GitHub Pages (2026-12-07)

- Trang đăng nhập chính dẫn đến bản thử nghiệm tại `/LOCAL-BUDDY/kiem-thu/`. Bản thử nghiệm dùng Supabase staging riêng.
- Đã áp dụng 17 migration trên staging và Docker local. Bộ lọc tìm hướng dẫn viên kiểm tra đủ số giờ trống liên tiếp. Thông báo được tải theo người nhận. Admin có thể khóa và mở tài khoản, cập nhật phí và xem báo cáo 30 ngày.
- 30 kiểm thử tự động đạt. TypeScript, kiểm tra giao diện, bản dịch và hai bản build GitHub Pages đã hoàn tất. Đã kiểm tra quyền Du khách, Hướng dẫn viên và Admin trên staging bằng dữ liệu tạm trong giao dịch tự hoàn tác.
- Đăng ký, xác nhận thư và đăng nhập cả ba vai trò đã chạy với Mailpit local. Cần đưa tài khoản và đơn lịch sử sang hệ thống mới, kiểm tra thư gửi thực tế và chọn cách thu cọc trước khi vận hành với khách thật.
