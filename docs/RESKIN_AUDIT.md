# Tiến độ chỉnh giao diện LocalBuddy

Phạm vi: trình bày, icon, nội dung hiển thị và dữ liệu seed dạng văn bản. Giữ nguyên route, hàm/props nghiệp vụ, truy vấn, schema, đặt lịch, thanh toán, KYC và ví. Lượt đầu chỉ sửa local; lượt tiếp theo người dùng yêu cầu đưa thay đổi lên GitHub để cập nhật bản online.

## Bước 1

Đã đọc yêu cầu và kiểm kê repo. Không có AGENTS.md trong kết quả tìm kiếm. Repo sạch khi bắt đầu. Ứng dụng tại `localbuddy-web`, React/Vite/Tailwind 4; đã có lucide-react và node_modules.

Trình duyệt tích hợp bị chặn bởi lỗi network policy; không đo được computed style. Dùng bảng ước lượng, ghi rõ trong UI_TOKENS.md. Không sao chép ảnh hoặc logo từ web mẫu.

## Các bước tiếp theo

2. Chuẩn hóa màu và build.
3. Chuẩn hóa thang chữ và font tiếng Việt.
4. Layout toàn màn hình, responsive và build.
5. Quét emoji lần đầu, thay icon, tích hợp prebuild.
6. Hoàn thiện các nhóm trang, loại số liệu quảng bá không có nguồn CSDL và build.
7. Lint, quét, kiểm tra tương phản, kiểm tra nghiệp vụ hiện có và báo cáo giới hạn xác minh.

## Kết quả bước 2

Đã chuyển các component và trang sang màu semantic, xóa palette cũ trong Tailwind config, ánh xạ theme Tailwind 4, đổi favicon theo biểu tượng LocalBuddy hiện có và theme-color. Build TypeScript/Vite đã qua (cần chạy ngoài sandbox vì spawn EPERM). Có cảnh báo đường dẫn font cũ; xử lý ở bước 3.

Quét emoji ban đầu: 104 tệp, 246 ký tự cần xử lý. Nhật ký chi tiết tại `docs/emoji-initial.log`; ký tự được lưu bằng mã Unicode để tài liệu không chứa lại emoji.

## Kết quả bước 3–5

Đã dùng font Inter cục bộ với subset latin/vietnamese, weight 400–800. Thay các lớp chữ px, text-xs/text-sm bằng token chữ. Bố cục dùng chiều cao viewport động; form tài khoản căn giữa, dashboard sidebar có vùng cuộn và nội dung tự cuộn. Build sau bước 4 đã qua.

Đã thay icon chức năng bằng lucide-react, sao đánh giá bằng SVG Star, xóa emoji trang trí và dọn văn bản thông báo/seed/tài liệu. Quét sau lần dọn đầu: 105 tệp, không còn ký tự bị cấm. Không thay đổi schema hoặc truy vấn.

## Kết quả bước 6

Đã áp dụng token và chữ cho toàn bộ nhóm công khai, Tourist, Guide, Admin, tài khoản, 403/404 và các component modal/toast/loading/empty/error. Header sticky, menu pill, nút ngôn ngữ VI, badge thông báo lấy số hiện hữu, tài khoản và đăng xuất. Các nhãn hiển thị dùng HDV / Hướng dẫn viên. Không đổi route hoặc tên hàm/props nghiệp vụ.

Hero có tiêu đề hồng, form trắng chia ba trường và nút vàng, bốn ảnh so le, gradient và pill khu vực. Bộ lọc dùng nguyên handleSearch và URL query hiện có. Đã bỏ Trustpilot, số HDV/tour ghi cứng, avatar minh họa giả số lượng và dải cam kết quảng bá không có dữ liệu. Không còn điểm mặc định 5.0 khi chưa có đánh giá. Dữ liệu danh sách, lịch, đơn, thanh toán, KYC và ví vẫn do tầng dữ liệu hiện hữu cung cấp.

Ảnh mới và ảnh tái sử dụng có trong ANH_NGUON.md. Đã kiểm tra trực tiếp các tệp ảnh. Đã thay URL ảnh Cầu Rồng trả về sai nội dung và ảnh nhà hàng dùng thay Hội An. Các ảnh hero được đóng gói cục bộ; nguồn tải trả HTTP 200. Font Inter đã được đóng gói thành tệp woff/woff2 với tên hash; build cuối không còn cảnh báo thiếu font.

## Kết quả bước 7 và giới hạn

| Kiểm tra | Kết quả |
| --- | --- |
| Build sau bước 2 | Qua |
| Build sau bước 4 | Qua |
| Build sau bước 6 | Qua; prebuild có check:emoji và check:ui |
| npm run lint | Mã thoát 0, không có lỗi; còn 5 cảnh báo sẵn có về context/Fast Refresh/React Compiler trong ReportsPage |
| npm run check:emoji | Không còn ký tự bị cấm |
| npm run check:ui | Không còn màu cứng ngoài tokens.css trong src/docs/supabase, lớp màu mặc định, lớp chữ px cũ hoặc khung artboard thuộc mẫu bị cấm |
| npm run check:contrast | 15 cặp token chính đạt ngưỡng; chữ thường tối thiểu 4.5:1, chữ hero hồng trên kem 4.06:1 đạt ngưỡng chữ lớn |
| npm test | 2 tệp, 11 kiểm thử hiện có đều qua |
| Diff schema/truy vấn/cổng thanh toán/tính phí | Không thay đổi nội dung; seed chỉ đổi thuật ngữ hiển thị; context chỉ đổi chuỗi thông báo |

Các kiểm tra tĩnh và tương phản token không thay thế việc đo giao diện thực tế trên trình duyệt. Không kết luận rằng mọi cặp màu của ảnh/gradient hoặc mọi trạng thái tương tác đã đạt WCAG AA.

| Nhóm trang cần chụp | 430px | 1440px | 1920px |
| --- | --- | --- | --- |
| Công khai / tìm HDV / hồ sơ | Chưa chụp | Chưa chụp | Chưa chụp |
| Đăng nhập / đăng ký / quên mật khẩu | Chưa chụp | Chưa chụp | Chưa chụp |
| Tourist / đặt lịch / thanh toán | Chưa chụp | Chưa chụp | Chưa chụp |
| Guide / lịch / ví / KYC | Chưa chụp | Chưa chụp | Chưa chụp |
| Admin / bảng / modal / 403 / 404 | Chưa chụp | Chưa chụp | Chưa chụp |

Lý do: iab không khả dụng; Chrome đang mở tab mẫu nhưng công cụ từ chối gắn tab do network policy. Không dùng ảnh dựng giả thay ảnh chụp và không đánh dấu phần này hoàn thành. Cần kết nối trình duyệt hoạt động để tiếp tục QA thị giác.

Khác ảnh mẫu có chủ ý: dùng logo dự án; dùng ảnh có nguồn riêng; thuật ngữ HDV; bỏ lời khẳng định và thống kê thiếu nguồn; cỡ chữ/điều khiển lớn hơn để đạt mức tối thiểu người dùng yêu cầu. Font, bóng, khoảng cách và màu hiện dùng bảng dự phòng, chưa đối chiếu computed style.

Ứng dụng hiện vẫn có mockData, seed và localStorage. Cờ isCloudConnected chỉ thể hiện trạng thái kết nối của ứng dụng, không chứng minh từng số liệu đã được kiểm toán từ CSDL thật. Chưa thể xác nhận điều kiện “mọi số hiển thị đều từ CSDL thật”. Đã hỏi người dùng về ranh giới này; không tự sửa tầng dữ liệu hoặc luồng nghiệp vụ. Các con số quy định trong chính sách và điều khiển (giờ thuê, mức chấm sao, tỷ lệ cọc) là nội dung nghiệp vụ hiện có, được giữ nguyên.

Điểm tiếp tục: kiểm tra thị giác khi trình duyệt khả dụng và xử lý nguồn số liệu nếu người dùng cho phép mở rộng phạm vi. Ở lượt chỉnh sửa đầu tiên, thay đổi chỉ được lưu trong máy, chưa commit hoặc triển khai hosting.

## Đưa thay đổi lên GitHub

Người dùng yêu cầu kiểm tra bản online và đưa thay đổi lên GitHub. Repo đích: `HuuKhanh06/LOCAL-BUDDY`, nhánh `main`. Workflow `.github/workflows/deploy.yml` tự build và triển khai GitHub Pages sau khi push. Giữ nguyên cấu hình hosting và tầng dữ liệu; kiểm tra build với subpath `/LOCAL-BUDDY/` trước khi đẩy.

## Nhóm tệp thay đổi

- `src/styles/tokens.css`, `globals.css`, `tailwind.config.ts`: màu, chữ, bóng, kích thước, layout responsive.
- `src/components/`, `src/layouts/`, toàn bộ `src/pages/`, phần giao diện trong `src/routes/index.tsx`: trình bày và SVG icon.
- `src/main.tsx`, `package.json`, lockfile: font Inter và lệnh kiểm tra trước build.
- `index.html`, `public/manifest.json`, `favicon.svg`, `public/destinations/`: metadata và ảnh.
- `src/i18n/index.ts`, chuỗi hiển thị trong context/mockData/seed: thuật ngữ tiếng Việt và bỏ ký hiệu hình.
- `scripts/check-emoji.mjs`, `check-ui.mjs`, `check-contrast.mjs` và các tài liệu kiểm toán.
