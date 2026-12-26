# KPI Internal V3.1 — Kho KPI và tự chấm điểm

Bản nâng cấp đầy đủ từ KPI-Internal-V2(2).zip. React + Vite + TypeScript, lucide-react, NestJS + SQL Server; database riêng KPI_INTERNAL.

## Nâng cấp từ V3 lên V3.1

- Bảng chấm điểm gọn: mỗi nhiệm vụ một dòng, nhóm cột giao nhiệm vụ, số lượng, chất lượng, tiến độ, ghi chú; cuộn ngang khi cần, cố định tên nhiệm vụ, tổng điểm cuối bảng. Mở chi tiết/ghi chú riêng; nhập liệu tại ô, khôi phục mức đạt tối đa theo từng dòng.
- Tiêu chí chung mặc định Đạt (30/30 điểm). Chỉ cần chỉnh trường hợp ngoại lệ; giữ nguyên các mục Không đạt đã lưu. Phiếu nháp/trả về còn mở được bổ sung mặc định cho các tiêu chí chưa chấm, khi lưu/gửi mới ghi vào database. Không tự sửa phiếu đã gửi, đang duyệt, đã khóa hay kỳ đã đóng.
- Bỏ trường Mã nhiệm vụ và Căn cứ định mức khỏi giao diện thêm/sửa nhiệm vụ và đề xuất. Server tự tạo mã duy nhất nếu không truyền mã; không bắt buộc căn cứ định mức để công bố. Giữ các trường cũ trong schema và dữ liệu để tương thích. Căn cứ chấm tiến độ chậm và tỷ lệ quản lý vẫn giữ theo nghiệp vụ hiện hành.
- **Nếu đang chạy V3:** không có thay đổi schema SQL, không cần chạy lại script migration. Sao lưu DB và cấu hình server/.env; giải nén V3.1 vào thư mục mới, dùng lại .env, build client/server và khởi động lại API theo bước 4 bên dưới. Kiểm tra /api/health trả 3.1.0.

## 1. Chức năng

- **Admin → Quản lý kho đơn vị:** tên công việc, loại sản phẩm, điểm/SP, phạm vi, đối tượng; năm, từng tháng hoặc cả năm. Lưu nháp/công bố, cập nhật bằng phiên bản. Admin quản trị loại sản phẩm (Công văn, Tờ trình, Báo cáo, Kế hoạch…). Quyền quản lý giới hạn theo đơn vị từ V2 vẫn giữ; cán bộ chỉ đọc mục đã công bố phù hợp.
- **Kho KPI của tôi:** hai tab Kho KPI đơn vị (chỉ đọc) và Kho KPI cá nhân (riêng của hồ sơ cán bộ). Tìm kiếm, lọc theo tháng/năm/loại, sửa hoặc lưu trữ công việc riêng. Không chia sẻ kho cá nhân với người khác.
- **Kỳ đánh giá:** tháng, quý, năm là các kỳ độc lập, cùng tồn tại trong một năm. Admin tạo/mở kỳ. Phiếu quý/năm không tự tổng hợp hoặc cộng chồng số liệu của phiếu tháng; người dùng chủ động chọn.
- **Phiếu chấm điểm:** mở phiếu, tích chọn nhiều công việc từ hai kho. Phiếu sao chép tên, loại, điểm, mô tả, nguồn/phiên bản vào bản sao độc lập, mặc định số lượng 1 (chỉnh được) và đạt tối đa ở cả số lượng, chất lượng, tiến độ. Thay đổi kho không sửa phiếu; bỏ mục khỏi phiếu không xóa kho. Một mục kho/mã chung không chọn trùng trong cùng kỳ. Chỉ hiện mục có ít nhất một tháng hợp lệ trong kỳ.
- **Hai bộ tiêu chí chung:** CBCS 15 tiêu chí/30 điểm; lãnh đạo và chỉ huy 17 tiêu chí/30 điểm. SHA-256 hai file Word trùng chính xác với nguồn seed V2. Đạt = tối đa; không đạt = 0. Mặc định tất cả đạt; người dùng chỉnh ngoại lệ và kiểm tra lại trước khi gửi.
- **Xét duyệt:** tuyến duyệt 1 hoặc 2 cấp theo cấu hình hồ sơ, kiểm tra quyền cụ thể và cấp đang xử lý. Gửi → duyệt cấp 1 → (nếu cần) duyệt cấp 2 → khóa nội bộ. Cấp duyệt có thể chỉnh kết quả, duyệt hoặc trả về có nhận xét. Gửi lại từ đầu khi bị trả về. Lưu bản chụp tự chấm và các lần duyệt. Admin không tự có quyền duyệt nếu không được cấu hình là người duyệt trong tuyến.
- Giữ tính năng giao nhiệm vụ/đề xuất của V2 cho kỳ tháng. Không bắt buộc phải giao trước mới tự lập phiếu. Dữ liệu V2 và phân công đã công bố tiếp tục được đọc.
- Giao diện thẻ và modal nhiều tone xanh dương, xanh ngọc, tím, hổ phách; biểu tượng Lucide, responsive. In tóm tắt phiếu đã duyệt nội bộ bằng trình duyệt. Chưa xuất file Word/PDF đúng mẫu nghiệp vụ chính thức.

## 2. Điểm tham chiếu: cần duyệt quy định trước khi sử dụng làm kết quả chính thức

Hai Word xác định cấu trúc: 30 điểm chung, KPI chuyên môn trọng số 70%; tỷ lệ số lượng, chất lượng, tiến độ; lãnh đạo/chỉ huy thêm tỷ lệ quản lý. Căn cứ điểm từng sản phẩm do đơn vị nhập. Không seed định mức minh họa vào dữ liệu sản xuất.

V3 dùng chính sách **V3-INTERNAL-PREVIEW** để tự chấm và chuyển duyệt nội bộ:
- Điểm giao = điểm/SP × số lượng đăng ký/giao.
- Điểm số lượng = điểm/SP × số lượng hoàn thành (không vượt số lượng đăng ký).
- Chất lượng: đảm bảo × 1; vượt chất lượng × 1,10; chỉnh sửa một lần × 0,75 theo chú thích ví dụ Word.
- Tiến độ: đúng/vượt hạn × 1 (tạm quy ước); chậm hạn yêu cầu nhập hệ số từ 0–1 có căn cứ. Không tự chọn hệ số chậm.
- Mỗi chiều tính tổng điểm thực hiện / tổng điểm giao và giới hạn tối đa 100% (tạm quy ước). CBCS trung bình 3 tỷ lệ × 100; lãnh đạo/chỉ huy trung bình 4 tỷ lệ × 100. Chiều thứ tư là số tập thể/cá nhân hoàn thành nhiệm vụ trở lên chia số được đánh giá, nhập thủ công kèm căn cứ; không mặc định 100%.
- Điểm tham chiếu = điểm chung + KPI chuyên môn × 0,7. Không suy ra mức xếp loại.
- Ví dụ Word có sai khác số học: báo cáo điểm 15, 2 đạt và 1 vượt 110% cho 46,5; tổng chất lượng theo những dòng ghi chú là 314,0, không phải 314,5 như mẫu. V3 không hard-code kết quả minh họa. Cần đơn vị xác nhận hệ số, trần, cách làm tròn và quy tắc tổng hợp trước khi dùng để xếp loại chính thức.
- Phiếu tháng/quý/năm duyệt nội bộ độc lập; không tự tổng hợp theo năm (đặc biệt năm 2026, xem chú thích Word và docs/01).

## 3. Nâng cấp từ V2 lên V3.1 (thử trên môi trường test trước)

1. Sao lưu database KPI_INTERNAL, thử khôi phục backup, dừng API V2. Giữ ZIP V2 và file server/.env riêng.
2. DBA dùng SSMS mở database KPI_INTERNAL, chạy **server/sql/04-upgrade-v3.sql**. Nếu đang ở V1, chạy 03 trước 04. Không chạy script trên database dự án khác. Script thêm bảng KpiPersonalCatalog, KpiSelfTasks, KpiReviewHistory; thêm cột kind, quản lý, hệ số chậm; đổi unique kỳ từ (year, month) sang (year, month, kind). Kỳ V2 được gắn MONTH mặc định. Không xóa hoặc viết lại điểm, phiếu, kho hay phân công cũ. Script có transaction, điều kiện idempotent và grants tài khoản runtime.
3. Giải nén V3.1 vào thư mục mới, sao chép server/.env từ V2. Không đổi password SQL, tên DB, tài khoản; không tạo lại Admin.
4. Từ thư mục gốc:

    cd client
    npm ci
    npm run build
    cd ../server
    npm ci
    npm run build
    npm start

   Server có thể phục vụ client/dist cùng API. Nếu đang dùng Vite riêng: cd client && npm run dev (APP_ORIGIN thường là http://localhost:5173). Nếu chạy tích hợp: APP_ORIGIN=http://localhost:3000 cho thử nghiệm tại máy chủ, nếu dùng LAN/HTTPS phải cấu hình URL thực tế và cookie phù hợp.
5. Kiểm tra GET /api/health trả version 3.1.0. Đăng nhập Admin kiểm tra kho/đợt giao/phiếu cũ. Dùng các hồ sơ test không chứa dữ liệu thật để kiểm thử luồng V3.

### Cài mới

SQL Server, Node.js 20+, npm. DBA chạy 00, 01; tạo SQL Login riêng kpi_internal_app, mật khẩu mạnh bằng SSMS, không dùng sa/db_owner; chạy 02, 03, 04 theo thứ tự. Copy server/.env.example sang server/.env; điền đúng DB_HOST, DB_NAME=KPI_INTERNAL, DB_USER, DB_PASSWORD, APP_ORIGIN, BOOTSTRAP_ADMIN_PASSWORD. Xem hướng dẫn kết nối và triển khai LAN trong docs/README-V2-HISTORICAL.md (phần cấu hình vẫn dùng được; quy trình nghiệp vụ và version đã được thay thế bởi tài liệu này). Không đóng gói .env hoặc dữ liệu thật.

## 4. Luồng thao tác

1. Admin cấu hình hồ sơ, đơn vị, tài khoản và tuyến duyệt (người duyệt phải có tài khoản hoạt động). Phân loại nghiệp vụ CBCS/CHI_HUY/LANH_DAO độc lập quyền ADMIN/MANAGER/MEMBER.
2. Admin vào Quản lý kho đơn vị → Loại sản phẩm → Thêm nhiệm vụ → chọn năm/tháng/cả năm và đối tượng → lưu & công bố.
3. Admin vào Kỳ đánh giá → Tạo kỳ (tháng/quý/năm) → Mở kỳ.
4. Người dùng vào Kho KPI của tôi → Kho KPI cá nhân → Thêm công việc cá nhân, hoặc xem kho chung.
5. Vào Phiếu chấm điểm → Tạo phiếu → Chọn từ kho KPI → tích từ cả hai tab → nhập số lượng nếu cần → Đưa vào phiếu. Điểm mặc định tối đa.
6. Điều chỉnh số lượng/chất lượng/tiến độ thực tế; điều chỉnh tiêu chí chung nếu có ngoại lệ; lãnh đạo/chỉ huy nhập tỷ lệ quản lý; lưu nháp → gửi duyệt.
7. Cấp trên vào Xét duyệt → xem hồ sơ → chấm lại hoặc yêu cầu sửa → Duyệt. Cấp 2 nếu cấu hình nhận phiếu sau cấp 1. Phiếu đã duyệt cuối không sửa được.
8. Cá nhân xem trạng thái/lịch sử, có thể in phiếu nội bộ.

## 5. Kiểm thử

cd server && npm ci && npm test (MemoryStore + Nest HTTP thật). cd client && npm ci && npm test && npm run build. Xem docs/TEST-RESULTS.txt. SQL Server thật, chứng chỉ TLS, phân quyền và backup restore cần DBA kiểm thử tại môi trường đơn vị. Chưa thẩm định an toàn thông tin. Không đưa dữ liệu mật/nhạy cảm lên môi trường thử nghiệm ngoài đơn vị.

Test trình duyệt tùy chọn: server/test/ui-smoke.cjs dùng dữ liệu giả lập, yêu cầu Playwright và Chromium đã cài, build client/server trước. Chạy CHROMIUM_PATH=/path/to/chrome node test/ui-smoke.cjs từ server. Không chạy trên dữ liệu sản xuất.

## 6. Tài liệu

- docs/04-v3-nghiep-vu-va-api.md: thiết kế V3, dữ liệu, API, phân quyền, kiểm thử chấp nhận.
- docs/README-V2-HISTORICAL.md và docs/01–03: tài liệu V2 để đối chiếu tương thích, không dùng làm mô tả hiện hành khi khác V3.
