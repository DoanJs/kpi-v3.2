# 03 — UI/UX và kế hoạch triển khai

## 1. Phong cách giao diện

Tone xanh navy hành chính hiện đại (#142B3D), xanh teal điểm nhấn (#22786E), nền xám sáng (#F4F6F8), trắng (#FFFFFF), vàng hổ phách cho cảnh báo/chờ duyệt (#C98A2C). Không lạm dụng gradient, chữ in hoa, màu quá mạnh. Font Inter/Be Vietnam Pro tự lưu nội bộ nếu được cấp phép. Icon lucide-react: LayoutDashboard, Users, LibraryBig, ClipboardList, CalendarDays, ClipboardCheck, Inbox, FileSpreadsheet, FileText, ShieldCheck, LockKeyhole, Settings, History. Icon đi kèm nhãn chức năng, trạng thái có chữ và màu.

Desktop sidebar thu gọn, topbar chọn kỳ/năm + người dùng. Bảng dài có header và cột định danh cố định, filter theo tổ/nhóm; màn chấm điểm chia tab để không phải cuộn ngang 15 cột. Mobile ưu tiên card nhiệm vụ, nút lưu nháp/gửi duyệt và thanh tổng điểm; in/xuất biểu mẫu Word giữ bố cục gốc, không dùng CSS màn hình thay cho mẫu.

## 2. Sitemap đề xuất

- Tổng quan / Dashboard theo vai trò
- Quản lý tổ chức / cán bộ / tài khoản, phân quyền (scope)
- Kho KPI: loại sản phẩm; danh mục nhiệm vụ; phiên bản hệ số; nhóm then chốt
- Kế hoạch & giao nhiệm vụ: chọn năm/tháng, nhóm/tổ/cá nhân, phát hành, điều chỉnh
- Công việc của tôi: danh sách nhiệm vụ kỳ; lọc theo loại, trạng thái; tự chấm
- Phiếu đánh giá: phần chung 30 điểm, số lượng/chất lượng/tiến độ, tỷ lệ LĐCH (nếu áp dụng), đề xuất xếp loại
- Xét duyệt: danh sách cấp dưới đang chờ, đối chiếu và chấm lại, trả về, duyệt; lịch sử
- Thống kê & báo cáo: kết quả đã khóa theo kỳ/đối tượng, xuất Word/PDF; Excel khi xác nhận mẫu
- Cài đặt: kỳ, tiêu chí, chính sách, tuyến duyệt một/hai cấp, bảo mật

## 3. Màn hình chính

### A. Kho KPI

Thanh tìm kiếm, filter năm hiệu lực/loại sản phẩm/nhóm đối tượng/tổ/trạng thái. Bảng: Mã | Nội dung nhiệm vụ | Loại sản phẩm | Điểm/sản phẩm | Áp dụng | Hiệu lực | Trạng thái | Thao tác. Nút Thêm nhiệm vụ và Quản lý loại sản phẩm.

Drawer thêm/sửa: tên, mô tả, loại/đơn vị tính, điểm một sản phẩm theo danh mục, căn cứ, nhóm áp dụng, tổ, nhóm then chốt, hiệu lực. Lưu nháp / công bố phiên bản. Khi nhiệm vụ cũ đã giao, chỉnh sửa tạo phiên bản mới; cảnh báo không đổi phiếu lịch sử. Không đưa ví dụ công văn 10 điểm vào dữ liệu thật khi chưa có danh mục.

### B. Giao nhiệm vụ tháng

Chọn kỳ (tháng/năm), tổ/nhóm chức danh, người nhận; chọn hàng loạt mục kho; nhập số lượng/hạn/ghi chú. Preview từng cán bộ nhận nhiệm vụ và tổng điểm gốc, phát hiện trùng, có thể chỉnh theo từng người trước phát hành. Khi công bố, cá nhân mới thấy đầu việc. Sao chép kế hoạch tháng trước chỉ copy nhiệm vụ/định lượng, không copy kết quả chấm.

### C. Công việc của tôi / tự đánh giá

Header kỳ, họ tên, đơn vị, loại mẫu KPI, trạng thái, hạn nộp. Bốn khu vực: Tiêu chí chung (15/17 checkbox radio đảm bảo/không đảm bảo); Nhiệm vụ chuyên môn (card/row + drawer chi tiết); Kết quả lãnh đạo/chỉ huy (chỉ có KPI-LĐCH); Tổng hợp & đề xuất xếp loại.

Phần nhiệm vụ hiển thị Nội dung / Loại / Điểm đơn vị / SL giao / SL hoàn thành / chất lượng / tiến độ. Có panel thống nhất cho nhập nhanh theo số lượng trạng thái hoặc chi tiết sản phẩm. Ghi chú và tham chiếu minh chứng theo chính sách. Kết quả ngay lập tức: frontend preview có đánh dấu chưa chính thức; server xác nhận khi lưu/gửi/review; điểm chưa có chính sách không hiển thị như đã chốt. Các ô tiêu chí chưa đánh giá rỗng mặc định. Nút Lưu nháp, Gửi duyệt (validate), xem lịch sử. Không sửa điểm gốc/số lượng đã giao từ phiếu cá nhân.

### D. Cấp trên xét duyệt

Inbox có tên cán bộ, tổ, kỳ, điểm tự chấm (nếu đã tính), trạng thái, ngày gửi, bước duyệt. Mở chi tiết: bên trái tự chấm gốc không sửa; bên phải thẩm định của bước hiện tại (mặc định lấy bản trước làm gợi ý nhưng chưa xác nhận), highlight khác biệt ở từng dòng, điểm server và ghi chú. Reviewer có nút Lưu nháp thẩm định, Trả lại (lý do), Chuyển cấp tiếp theo nếu hai cấp, hoặc Phê duyệt & khóa. Màn hình xác nhận chốt hiển thị điểm, xếp loại, mức độ then chốt, phiên bản, người duyệt. Không duyệt hàng loạt trước khi quy định cho phép.

### E. Báo cáo và lịch sử

Danh sách tách chưa chấm/nháp/chờ duyệt/đã khóa; chỉ đủ quyền và đã khóa thì nút Xuất Word/PDF chính thức hoạt động. Báo cáo sử dụng đúng template văn bản, giữ nguyên chữ ký và mục I–III theo tuyến thực tế; cần quyết định thể hiện mục II và III khi tuyến một cấp. Chữ ký điện tử pháp lý chỉ triển khai nếu đơn vị yêu cầu và có hạ tầng phù hợp, không tự coi họ tên hoặc dấu duyệt là chữ ký số. 
Word: DOCX thật, engine template điền bảng động/ô gộp/tính tổng, không HTML đổi đuôi. PDF: sinh từ cùng phiên bản nội dung và kiểm thử khổ trang gốc, kiểu chữ, hàng tiêu đề lặp, ngắt trang, thẩm quyền. Dữ liệu xuất: điểm đã khóa, không tính lại từ danh mục đang sửa. 
Kỳ năm: tổng hợp theo quy định đã xác nhận, không lấy điểm trung bình tháng tùy ý. Nhật ký mỗi lần chốt/xuất ghi người và version; xem lại bản đã xuất trước đó.

## 4. Giai đoạn phát triển

### M0 — Nghiệp vụ và dữ liệu seed
Đã nghiên cứu hai mẫu và trích xuất tiêu chí; chờ danh mục nhiệm vụ, điểm/hệ số chính thức, nhóm then chốt, xếp loại và làm tròn.

### M1 — Nền tảng độc lập, có thể bắt đầu trước khi nhận tài liệu
Tạo monorepo React/NestJS, module auth/RBAC/scope, SQL migrations, đơn vị/tổ/chức danh và tuyến duyệt một/hai cấp; seed tiêu chí chung 2 mẫu; bộ giao diện, light theme, responsive, sidebar. Dữ liệu thử dùng giả lập riêng; không seed tài khoản/mật khẩu yếu mặc định và không dùng project HTML trước.

### M2 — Kho nhiệm vụ và giao việc
CRUD loại sản phẩm, catalog/version, quản lý kỳ, phân phối nhóm/tổ/cá nhân, xem trước và công bố luồng giao việc, danh sách Công việc của tôi, điều chỉnh có nhật ký.

### M3 — Tự chấm và engine KPI
Sau khi có tài liệu chính thức: bảng scoring policy version, số lượng/chất lượng/tiến độ, Rld, điểm chung, làm tròn/xếp loại, kiểm thử bằng bộ ví dụ đã xác nhận. Tự chấm, lưu nháp, gửi duyệt. 
### M4 — Xét duyệt, khóa, xuất
Chấm lại của cấp trên từng tiêu chí/nhiệm vụ; trả lại, 1/2 cấp, bất biến sau khóa, phiên bản chỉnh sửa, tổng hợp số liệu và xuất đúng hai DOCX, PDF. 
### M5 — Kiểm thử triển khai nội bộ
SQL Server thật, nhiều client đồng thời, backup/restore, quyền và phạm vi, performance, tình huống chuyển tổ, đổi phiên bản, đánh giá năm. IT xác nhận hạ tầng, TLS, mạng, dữ liệu được lưu, test trước vận hành chính thức.

## 5. Bộ ca kiểm thử tối thiểu

1. Tổng điểm chung KPI-CB và KPI-LĐCH bằng 30; dòng đảm bảo nhận max, dòng không đảm bảo 0; chưa chấm không tự đạt.
2. Giao nhóm/tổ và cá nhân tạo bản giao một lần; thay đổi tổ hoặc điểm catalog không đổi số liệu lịch sử; retry publish không tạo trùng.
3. Số lượng và nhóm chất lượng/tiến độ nhất quán; không tính hai lần sản phẩm; chú thích 110% và 75% được kiểm tra đúng sau khi xác nhận; không nhận score từ client.
4. Nhiệm vụ giao 0 hoặc chưa có quy tắc: không chốt, thông báo rõ; thiếu dữ liệu lãnh đạo không tự điểm 1.
5. CBCS = trung bình 3 tỷ lệ *100; LĐCH = trung bình 4 tỷ lệ *100; kiểm thử lãnh đạo có 9/10 đối tượng hoàn thành trở lên cho Rld 0,9; kiểm thử làm tròn đúng chính sách.
6. Tái tạo bảng ví dụ Word và đánh dấu sai khác 312,5/314,0/314,5; nghiệm thu lại bộ ví dụ khi có tài liệu chính thức.
7. Cá nhân chỉ thấy phiếu của mình; chỉ huy chỉ thấy phạm vi được giao; Admin không mặc định phê duyệt; không tự duyệt, không sửa trạng thái trực tiếp.
8. Gửi duyệt cố định snapshot; reviewer sửa phần thẩm định, không ghi đè phần tự chấm. Trả lại sinh lịch sử; hai cấp chuyển đúng người. Click approve đúp không tạo phiên bản/điểm trùng.
9. Phiếu đã khóa không sửa; reopen có quyền + lý do, phiên bản báo cáo cũ đọc được. Xuất trước duyệt bị server từ chối.
10. Phiếu Word/PDF và Dashboard lấy cùng score snapshot; khi đổi catalog/chính sách, phiếu đã khóa không đổi; kiểm tra ô gộp, phân trang, chữ ký.
11. Xung đột hai người cùng sửa được phát hiện theo version; không viết đè. Lưu trạng thái server xác nhận; khi mất mạng không báo đã lưu nếu chưa ACK.
12. SQL Server thật: migrate tạo DB mới, seed không lặp; xác thực, rollback transaction; backup/restore; không mở SQL Server cho client. Test dữ liệu thật chỉ sau khi được phép.

## 6. Các quyết định chưa chốt không tự suy diễn

Người dùng xác nhận cung cấp thêm danh mục nhiệm vụ và quy tắc điểm. Trong khi chờ, có thể xây M1/M2; chưa hoàn thiện M3/M4 chính thức. Không mang logic xếp loại, mặc định 100% KPI, trọng số 70, license, dữ liệu nhân sự mẫu hoặc cơ chế lưu localStorage của dự án HTML cũ vào dự án mới.
