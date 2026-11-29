# Token giao diện LocalBuddy

Nguồn đối chiếu: https://flower-lantern-spa.vercel.app/ và ảnh người dùng cung cấp.

Ngày 29/11/2026: trình duyệt tích hợp không khả dụng; kết nối tab Chrome trả lỗi “Browser attachment requires a network policy. Update the Codex desktop app to the latest version and retry.” Không lấy được computed style. **Toàn bộ giá trị dưới đây là ước lượng theo ảnh và bảng dự phòng của người dùng, không phải số đo DevTools.** Khi đo được, số đo thật được ưu tiên.

Màu thực thi chỉ khai báo tại `localbuddy-web/src/styles/tokens.css`. Tài liệu dùng tên token để tránh tạo bảng màu độc lập.

| Token | Vai trò |
| --- | --- |
| bg | Nền kem đào toàn trang |
| surface / surface-soft | Bề mặt trắng / bề mặt phụ |
| primary / primary-dark | Hồng thương hiệu / hồng cho chữ nhỏ và hover |
| accent / accent-label | Vàng nút chính / vàng nhãn ảnh |
| ink / muted / line | Chữ chính / chữ phụ / viền |
| success / warning / danger | Trạng thái, kèm nền và viền riêng |

| Thành phần | Cỡ chữ / độ đậm / chiều cao dòng |
| --- | --- |
| Chữ nền | clamp(1rem, 0.95rem + 0.2vw, 1.125rem), 400, 1.6 |
| H1 hero | clamp(2.25rem, 1.6rem + 2.5vw, 4rem), 800, 1.05 |
| H2 | clamp(1.75rem, 1.4rem + 1vw, 2.5rem), 800, 1.2 |
| H3 | clamp(1.375rem, 1.2rem + 0.4vw, 1.5rem), 700, 1.3 |
| Tên HDV | 1.25rem, 700, 1.3 |
| Menu / nút / input | 1rem, 600 / 700 / 400, 1.5 |
| Nhãn nhỏ / chú thích | 0.8125rem / 0.875rem, 600 / 400, 1.5 |
| Bảng | 1rem, hàng tối thiểu 3.5rem; tiêu đề 0.875rem |

Font dự phòng: Inter, subset latin và vietnamese, các weight 400/500/600/700/800. Chưa xác minh font của web mẫu.

| Thành phần | Kích thước và hình dạng ước lượng |
| --- | --- |
| Header | Sticky, toàn chiều ngang, tối thiểu 5.5rem; padding ngang theo container |
| Container | max-width 1440px, padding clamp(16px, 5vw, 80px) |
| Form tìm kiếm hero | Trắng, bo pill desktop / 24px mobile, padding 8px; bóng nhẹ theo token search |
| Nút | Cao ít nhất 48px; CTA hero 56px; bo pill |
| Input / select | Chữ 16px, cao ít nhất 52px |
| Thẻ ảnh | Bo 24–28px, viền sáng, gradient tối ở đáy |
| Card / modal | Bo 20–24px, viền line, bóng card / modal |
| Pill | Bo 9999px, padding khoảng 8px 16px |
| Khoảng cách section | clamp(48px, 6vw, 96px) |

Tương phản: chữ nhỏ màu hồng dùng primary-dark; primary dùng cho chữ hero lớn hoặc nền hồng có chữ trắng. Nút vàng dùng ink. Badge dùng nền nhạt và chữ trạng thái đậm.
