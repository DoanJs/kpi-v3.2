# KPI Nội bộ — V2 (Kho KPI, giao nhiệm vụ và đề xuất)

Dự án mới, độc lập với KPI-NestJS-SQLServer cũ. Client React 18 + TypeScript + Vite + lucide-react + font Be Vietnam Pro lưu tại client; API NestJS + SQL Server. Không lưu dữ liệu nghiệp vụ trong localStorage, không có demo tài khoản mặc định với mật khẩu công khai.

## 1. Phạm vi phiên bản

**Hoạt động:** đăng nhập/đăng xuất phiên máy chủ; đổi mật khẩu; phân quyền Admin / Quản lý / Cán bộ; quản lý đơn vị, tổ, hồ sơ, tài khoản; phân loại Lãnh đạo / Chỉ huy / CBCS; cấu hình người duyệt 1 cấp hoặc 2 cấp; danh mục loại sản phẩm; kho KPI theo phiên bản hiệu lực tháng/năm; mức điểm/SP có căn cứ; kỳ đánh giá; giao việc cho nhiều người theo tổ hoặc từng cá nhân; xem trước, lưu nháp, công bố; cá nhân nhìn thấy công việc đã giao và lưu nháp phiếu; 32 tiêu chí chung trích từ hai mẫu Word, lựa chọn đạt/không đạt; ghi nhận số lượng, chất lượng, tiến độ; phân quyền và lịch sử thao tác ở máy chủ.

**Chưa hoạt động chính thức:** hệ số/điểm chuyên môn, tổng điểm chính thức, xếp loại, gửi duyệt, cấp trên chấm lại, yêu cầu sửa, khóa phiếu/kỳ, xuất Word/PDF. Cần bộ quy định chính thức của đơn vị trước khi bổ sung. V2 không giả lập điểm chuyên môn, không cho gửi duyệt hay khóa sai quy định. Các nhóm chất lượng/tiến độ trên phiếu chỉ phục vụ nhập nháp, có thể cần thay đổi sau khi đối chiếu tài liệu.

## Nâng cấp từ V1 (giữ nguyên dữ liệu)
1. Sao lưu database KPI_INTERNAL; dừng server/client V1.
2. Mở SSMS bằng DBA, chạy **server/sql/03-upgrade-v2.sql** trong KPI_INTERNAL. Script bổ sung hai bảng, hai cột lịch, backfill người nhận từng đầu việc theo cơ chế V1 và cấp quyền cần thiết; không xóa dữ liệu. Chạy một lần (có thể chạy lại an toàn).
3. Giải nén V2 vào thư mục riêng; sao chép server/.env từ V1, giữ nguyên mật khẩu và database. Không tạo Login hoặc database mới.
4. Tại server chạy npm ci, npm run build, npm start. Tại client chạy npm ci, npm run dev. URL http://localhost:5173.
5. Kiểm tra server/api/health trả version 2.0.0.

## Nghiệp vụ V2
- Kho chính: tạo nhiệm vụ bất cứ lúc nào; chọn năm + từng tháng rời nhau hoặc cả năm. Có thể lưu nháp hoặc công bố ngay. Phiên bản công bố mới nhất cùng năm thay thế lịch năm đó, không đổi dữ liệu/nội dung/điểm của phân công đã công bố. Phiên bản V1 vẫn giữ hiệu lực cũ khi chưa có lịch V2 mới trong năm.
- Giao nhiệm vụ: một kỳ, nhiều đầu việc, từng nhiệm vụ có người nhận riêng; chọn đơn vị/nhóm gồm các đơn vị con, bỏ/chọn thêm cá nhân trong số người phù hợp. Số lượng áp dụng cho mỗi người ở đầu việc đó. Không nhập hạn hoàn thành; cột ngày cũ được giữ để bảo toàn lịch sử. Có thể tạo/mở kỳ ngay trong màn hình giao việc (Admin).
- Phiếu: cán bộ có thể bắt đầu phiếu cho kỳ đang mở dù chưa được giao nhiệm vụ. Đề xuất nhiệm vụ phát sinh, nhập loại sản phẩm/số lượng/mô tả. Không tự nhập định mức. Đề xuất chờ duyệt không tính điểm.
- Admin: Kho KPI > Chờ duyệt; duyệt tạo mục mới (nhập mã, căn cứ, định mức, lịch bao gồm tháng đề xuất, đối tượng và số lượng duyệt) hoặc dùng mục kho có hiệu lực; từ chối có lý do. Duyệt thành công bổ sung đúng phiếu người đề xuất và không giao tự động cho người khác. Cán bộ tải lại phiếu để nhận dữ liệu mới.
- Vẫn chưa tính điểm chuyên môn chính thức, gửi duyệt phiếu chính thức, khóa hoặc xuất biểu mẫu do chưa có quy định chuyên môn. Duyệt đề xuất KHÁC duyệt phiếu cuối kỳ.

## 2. Cài SQL Server lần đầu

Yêu cầu: SQL Server instance chạy TCP/IP (ví dụ localhost:1433), SSMS, SQL Server authentication (Mixed Mode), Node.js 20 trở lên (khuyến nghị bản LTS hỗ trợ), npm. Mở SSMS bằng tài khoản DBA.

1. Chạy file `server/sql/00-create-database.sql` (tạo database **KPI_INTERNAL**).
2. Chạy `server/sql/01-schema.sql` (tạo bảng, constraints và indexes, không xóa bảng).
3. SSMS Object Explorer → Security → Logins → New Login. Login name: `kpi_internal_app`; chọn SQL Server authentication; đặt mật khẩu mạnh riêng, giữ Enforce password policy; Default database: KPI_INTERNAL. Không chọn sysadmin, db_owner; không thêm quyền server khác. Dùng tài khoản riêng này, không dùng sa.
4. Chạy `server/sql/02-runtime-permissions.sql` để ánh xạ Login vào database và grant quyền tối thiểu theo bảng. Script không tạo mật khẩu/login.
5. Chạy `server/sql/03-upgrade-v2.sql` để bổ sung schema V2.
6. Nếu chưa bật SQL TCP/IP, bật tại SQL Server Configuration Manager, đặt đúng cổng, restart SQL Server nếu thay đổi. Firewall chỉ cho phép máy chạy API truy cập SQL Server. Với SQL và API cùng máy, không cần mở SQL ra máy người dùng.

Server không tự tạo / xóa schema khi khởi động. Chỉ seed dữ liệu tham chiếu (đơn vị gốc, Admin nếu chưa có user, hai mẫu tiêu chí, tên loại sản phẩm chưa định mức) vào các bảng đã tạo. Không sử dụng SQL của dự án cũ.

## 3. Khởi động API + Client trên Windows Git Bash

Giải nén thư mục KPI-Internal-V1. Terminal 1, đứng trong thư mục gốc dự án:

```bash
cd server
cp .env.example .env
```

Mở `server/.env` bằng VS Code, điền thực sự các mục sau:
```dotenv
PORT=3000
HOST=127.0.0.1
APP_ORIGIN=http://localhost:5173
DB_HOST=localhost
DB_PORT=1433
DB_NAME=KPI_INTERNAL
DB_USER=kpi_internal_app
DB_PASSWORD=DIEN_MAT_KHAU_SQL_RIENG
DB_ENCRYPT=true
DB_TRUST_SERVER_CERTIFICATE=true
COOKIE_SECURE=false
BOOTSTRAP_ADMIN_USERNAME=admin
BOOTSTRAP_ADMIN_PASSWORD=DIEN_MAT_KHAU_ADMIN_MANH_RIENG
UNIT_NAME=ĐƠN VỊ
```
Hai mật khẩu ở trên chỉ là ký hiệu minh họa, không dùng nguyên văn. Admin ít nhất 10 ký tự; chỉ tạo lúc bảng tài khoản trống. Sau lần tạo thành công có thể bỏ BOOTSTRAP_ADMIN_PASSWORD khỏi .env; không đặt lại mật khẩu khi restart. Tên đơn vị gốc sửa trong UI. Nếu mật khẩu chứa ký tự # hoặc khoảng trắng, dùng dấu nháy theo cú pháp dotenv. Không chia sẻ .env.

`DB_TRUST_SERVER_CERTIFICATE=true` chỉ để phát triển nội bộ cục bộ, xử lý lỗi chứng chỉ SQL self-signed. Khi vận hành chính thức phải cấu hình chứng chỉ SQL tin cậy, đặt lại false. Không dùng encrypt=false để xử lý lỗi chứng chỉ.

```bash
npm ci
npm run build
npm start
```

Kiểm tra `http://localhost:3000/api/health` có JSON status ok (API chạy sau khi kết nối SQL và seed thành công).

Terminal 2, đứng trong thư mục gốc dự án:
```bash
cd client
npm ci
npm run dev
```
Truy cập **http://localhost:5173** (đúng localhost, không đổi sang 127.0.0.1 nếu APP_ORIGIN chưa sửa). Vite proxy /api sang NestJS local:3000; không tự kết nối SQL Server. Đăng nhập `admin` với **mật khẩu BOOTSTRAP_ADMIN_PASSWORD tự đặt lần đầu**. Hai package-lock.json nằm trong server và client, không chạy npm ci tại thư mục gốc.

## 4. Hướng triển khai thử nghiệm nội bộ

- Khi client đã build (`cd client && npm ci && npm run build`), NestJS phục vụ client/dist cùng API. Không cần Vite khi chạy bản build. Set APP_ORIGIN thành URL duy nhất mà người dùng dùng thực tế. Khi mở LAN, set HOST=0.0.0.0 cho máy chủ ứng dụng (hoặc tiếp tục 127.0.0.1 khi qua reverse proxy cùng máy). Firewall chỉ mở cổng ứng dụng cho mạng nội bộ được phép. Không mở SQL ra Internet.
- Ví dụ thử trên chính máy chủ: APP_ORIGIN=http://localhost:3000, HOST=127.0.0.1, COOKIE_SECURE=false; chạy npm start trong server, mở http://localhost:3000. Khi vận hành chính thức: HTTPS nội bộ reverse proxy, APP_ORIGIN=https://tên-máy-chủ-nội-bộ, COOKIE_SECURE=true; SQL có TLS đáng tin cậy. Không sử dụng dữ liệu mật hoặc thông tin nghiệp vụ nhạy cảm khi chưa được đơn vị đánh giá, phê duyệt phương án an toàn thông tin.
- Sao lưu/khôi phục database, quản lý mật khẩu, kiểm tra log và kiểm tra quy trình phân quyền thực tế trước khi vận hành. Giới hạn đăng nhập thử hiện tại lưu trong bộ nhớ tiến trình, phù hợp một instance; cần giải pháp bền vững khi mở rộng. Chưa có MFA/SSO, chưa thẩm định ATTT.

## 5. Trình tự sử dụng Admin

1. Tạo đơn vị/tổ; tạo hồ sơ lãnh đạo/chỉ huy trước, sau đó CBCS, gán reviewer và số cấp.
2. Tạo tài khoản, gắn hồ sơ (gồm cả lãnh đạo/chỉ huy phải tự đánh giá); quyền quản lý khác đối tượng đánh giá.
3. Kho KPI → loại sản phẩm, thêm nhiệm vụ, nhập căn cứ, điểm/SP, hiệu lực, đối tượng; Chi tiết → Công bố phiên bản.
4. Kỳ đánh giá → tạo kỳ tháng/năm → Mở kỳ.
5. Giao nhiệm vụ → lập đợt → chọn phạm vi, chọn nhiệm vụ hiệu lực, số lượng và người nhận riêng từng đầu việc → Kiểm tra phân công → Lưu đợt nháp → Công bố.
6. Đăng xuất Admin; đăng nhập tài khoản người nhận → Công việc của tôi → chọn kỳ → tự đánh giá tiêu chí chung và nhập kết quả nghiệp vụ → Lưu nháp. Đăng xuất, đăng nhập lại để xác nhận dữ liệu được lưu phía server.
7. Không có điểm chính thức hoặc hồ sơ xuất trong V2.

## 6. Kiểm thử và mã nguồn

`cd server && npm ci && npm test` chạy kiểm thử service + API NestJS trên MemoryStore riêng, không kết nối SQL Server. Dữ liệu test định mức chỉ xuất hiện trong test. `cd client && npm ci && npm run build` kiểm tra TypeScript và Vite. Đã build cả hai và chín nhóm test đều đạt. Chưa có SQL Server thực tế trong môi trường phát triển, chưa kiểm thử đầy đủ trên trình duyệt do Chromium binary không có ở môi trường; cần nghiệm thu các bước mục 5 trên máy của đơn vị.

- server/src: domain, repository SQL, service, controller, bootstrap, tiêu chí nguồn.
- server/sql: schema và quyền SQL.
- server/test: kiểm thử đơn vị/tích hợp API dùng kho in-memory.
- client/src: React UI desktop/mobile, local font, lucide-react.
- docs/: hồ sơ thiết kế trước triển khai; mô tả cả phần dự kiến tương lai, **không** đồng nghĩa các tính năng đó đã được triển khai V1.
