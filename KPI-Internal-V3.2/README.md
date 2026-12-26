# KPI Internal V3.2 — Tự đánh giá, tỷ lệ chất lượng và tiến độ linh hoạt

Nâng cấp từ đúng bản KPI-Internal-V3.1(1).zip. React/Vite + NestJS + SQL Server riêng KPI_INTERNAL.

## 1. Luồng hiện hành
- Admin/Quản lý trong phạm vi được cấp: thêm công việc, loại sản phẩm, định mức, đối tượng, năm và các tháng áp dụng vào Kho KPI đơn vị, công bố phiên bản. Không còn màn hình Kỳ đánh giá, Giao nhiệm vụ, hoặc xét đề xuất nhiệm vụ kiểu V2.
- Cán bộ (kể cả Admin/Manager có hồ sơ cán bộ liên kết): vào Phiếu chấm điểm, chọn tháng/quý/năm và năm tương ứng, tạo hoặc mở lại phiếu cá nhân. Server tự tạo bản ghi kỳ nội bộ nếu chưa có, dùng chung định danh kỳ giữa các cán bộ; mỗi người chỉ có một phiếu/kỳ. Kỳ PLANNING cũ sẽ được mở khi cá nhân tự chọn, kỳ CLOSED cũ không được mở lại hoặc sinh phiếu mới; phiếu đã có vẫn xem được.
- Chọn công việc từ kho đơn vị đã công bố đúng thời gian/phạm vi/đối tượng và kho cá nhân riêng. Bản sao độc lập, chống trùng như V3.1.
- Chấm điểm số lượng, chất lượng, tiến độ, tiêu chí chung; lãnh đạo/chỉ huy nhập tỷ lệ quản lý; lưu nháp, gửi xét duyệt theo tuyến 1/2 cấp. Phiếu hoàn tất vẫn khóa, giữ lịch sử gửi/duyệt.
- Giao nhiệm vụ và đề xuất cũ chỉ tồn tại dưới dạng dữ liệu lịch sử; nhiệm vụ đã giao vẫn hiển thị và số lượng giao cũ vẫn không sửa được. Đề xuất cũ xem được trong phiếu, không còn tạo/phê duyệt, không chặn gửi phiếu. Các API thao tác kỳ, giao nhiệm vụ, đề xuất V2 đã gỡ khỏi controller. Các hàm nghiệp vụ V2 nội bộ được giữ để đối chiếu và chạy hồi quy; không có route public gọi chúng.

## 2. Chấm điểm động theo mẫu Word
Bảng nhiệm vụ có 2 nhóm chất lượng: Đảm bảo/vượt mức và thiếu sót/chỉnh sửa; 2 nhóm tiến độ: Đảm bảo/vượt tiến độ và chậm tiến độ/nhắc nhở. Bấm ô tương ứng để mở modal của chiều cần chấm. Thêm, sửa, bỏ từng mức; mỗi mức gồm số sản phẩm, tỷ lệ % và diễn giải tùy chọn.
- Mặc định mỗi chiều = toàn bộ số sản phẩm hoàn thành × 100%.
- Có thể nhập 0%, 65%, 75%, 90%, 100%, 110%, 115%, 130%... hoặc giá trị thập phân. Giới hạn kỹ thuật 100 mức/chiều, tối đa 10.000%/mức, tối đa 4 chữ số thập phân; không quy định cứng danh sách tỷ lệ. Cần áp dụng tỷ lệ đúng quy định đơn vị.
- Ví dụ định mức 15 điểm/SP, hoàn thành 3.
  - Chất lượng: 2 SP × 100%, 1 SP × 120% = 48 điểm.
  - Tiến độ: 2 SP × 100%, 1 SP × 80% = 42 điểm.
- Công thức từng chiều = tổng (điểm/SP × số SP × tỷ lệ/100). Mỗi chiều phải phân loại đúng tổng số SP hoàn thành, không được tính trùng; cho phép lưu nháp khi chưa phân loại đủ nhưng không gửi duyệt.
- Tổng điểm giao/đăng ký = điểm/SP × số lượng đăng ký. Số lượng hoàn thành không vượt số lượng đăng ký (giữ quy tắc V3.1).
- Tỷ lệ tổng hợp mỗi chiều vẫn giới hạn 100%, trung bình 3 chiều đối với CBCS hoặc 4 chiều với lãnh đạo/chỉ huy, điểm tham chiếu = điểm chung + KPI chuyên môn × 70%. **Chưa thay đổi quy tắc trần KPI của V3.1.** Điểm của từng nhiệm vụ có thể vượt điểm đăng ký, nhưng tỷ lệ tổng hợp vẫn bị chặn ở 100%.
- 15/17 tiêu chí chung mặc định đạt 30 điểm; giữ FAIL đã nhập. Không tự suy ra xếp loại chính thức.
- Các cột cũ 110%, 75%, hệ số chậm được chuyển thành các mức động khi đọc hàng cũ; không ghi DB khi đọc. Phiếu cũ đã khóa và lịch sử vẫn được bảo toàn. Khi lưu phiếu nháp hoặc duyệt, lưu cấu trúc mới vào JSON, các cột cố định cũ đặt NULL trên đúng hàng được cập nhật. Không chạy job chuyển đổi toàn bộ.
- In nội bộ hiển thị phân loại và tỷ lệ từng mức. Chưa cung cấp file Word/PDF theo biểu mẫu chính thức.

## 3. Nâng cấp V3.1 lên V3.2
1. Sao lưu đầy đủ SQL Server KPI_INTERNAL và thử khôi phục; sao lưu cấu hình server/.env và mã nguồn cũ. Dừng API.
2. DBA chạy **server/sql/05-upgrade-v3.2.sql** trên đúng DB KPI_INTERNAL (SQL Server 2016+ hỗ trợ ISJSON). Script thêm hai cột scoreBreakdown NVARCHAR(MAX) NULL và CHECK JSON vào KpiSelfTasks, KpiTaskDrafts; không xóa hoặc tạo lại bảng, không ghi lại hàng dữ liệu cũ. Chạy lặp an toàn. Bản V3.2 sẽ kiểm tra schema khi khởi động.
3. Giải nén V3.2 vào thư mục mới và sao chép file server/.env cũ (không đổi tài khoản/mật khẩu DB).
4. Build và khởi động:

    cd client
    npm ci
    npm run build
    cd ../server
    npm ci
    npm run build
    npm start

5. GET /api/health trả 3.2.0. Kiểm tra với tài khoản thử nghiệm: Admin không có 2 menu cũ; cán bộ chọn kỳ mới, chọn kho, nhập nhiều mức %, lưu/tải lại, gửi và duyệt.
6. Nếu cần rollback sau khi đã phát sinh các bản ghi động, khôi phục bản backup trước nâng cấp. Không chạy V3.1 trực tiếp trên dữ liệu mới có JSON vì client/server cũ không hiểu cấu trúc điểm linh hoạt. Không xóa cột mới trên dữ liệu đã phát sinh.

## 4. Cài mới
Node >=20, SQL Server 2016+. DBA tạo database qua 00-create-database.sql, chạy 01-schema.sql; tạo SQL Login riêng kpi_internal_app bằng SSMS, chạy 02-runtime-permissions.sql, 03-upgrade-v2.sql, 04-upgrade-v3.sql, 05-upgrade-v3.2.sql. Copy server/.env.example sang server/.env; cấu hình DB_HOST, DB_PORT, DB_NAME=KPI_INTERNAL, DB_USER, DB_PASSWORD, APP_ORIGIN và BOOTSTRAP_ADMIN_PASSWORD. Không đóng gói .env thật. Sử dụng TLS/cookie secure khi triển khai HTTPS. Xem tài liệu lịch sử V3.1 để tham khảo cấu hình LAN nhưng không thực hiện phần luồng kỳ/giao nhiệm vụ cũ.

## 5. Kiểm thử
cd server && npm ci && npm test
cd ../client && npm ci && npm test && npm run build

Kiểm thử server dùng MemoryStore và NestJS HTTP local, không ghi SQL production. Test browser tùy chọn: server/test/ui-smoke.cjs, cần Playwright và Chromium thật. SQL Server thật/backup/restore cần DBA kiểm thử tại staging. Xem docs/TEST-RESULTS.txt.
