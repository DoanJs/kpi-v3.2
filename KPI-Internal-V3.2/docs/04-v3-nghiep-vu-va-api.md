# Kiến trúc V3 — Tách kho mẫu và phiếu đánh giá

## Phân quyền

Kho chung tiếp tục sử dụng KpiCatalog, KpiCatalogVersions, KpiCatalogTargets, KpiProductTypes. Admin toàn quyền; MANAGER giữ quyền quản lý kho V2 trong phạm vi được cấp. Người dùng có hồ sơ cán bộ chỉ đọc phiên bản công bố phù hợp đơn vị/đối tượng và thời gian. Một cá nhân chỉ đọc/sửa KpiPersonalCatalog theo staffId của phiên đăng nhập; không tin staffId từ client. Kho cá nhân không trở thành kho chung. Cấp trên chỉ thấy bản sao nhiệm vụ được đưa vào phiếu khi phiếu đến đúng cấp. Kho riêng chưa đưa vào phiếu không hiển thị ở màn hình duyệt. Admin không tự động có quyền xem phiếu cá nhân hoặc duyệt; tuyến dùng staffId snapshot và trạng thái.

## Mô hình

- KpiPersonalCatalog: staffId, tên/loại/điểm, description, năm và monthMask, active, revision. Lưu trữ thay thế xóa cứng.
- KpiSelfTasks: evaluationId + nguồn SHARED/PERSONAL, sourceId/sourceRevision, catalogId nếu chung, dữ liệu nhiệm vụ snapshot (tên, điểm, loại, mô tả, căn cứ), số lượng và kết quả. Không thay đổi nguồn khi thêm/sửa/xóa trong phiếu. UQ (evaluationId,source,sourceId) và kiểm tra mã catalog để tránh lựa chọn trùng. KpiAssignments V2 được kết hợp ở API nhưng không được gỡ khỏi phiếu; số lượng giao không sửa.
- KpiPeriods: kind MONTH/QUARTER/YEAR. month là tháng bắt đầu; MONTH 1–12, QUARTER 1/4/7/10, YEAR 1. Unique (year, month, kind). Kỳ quý/năm cho tự chọn; pipeline phân công/đề xuất V2 dành riêng kỳ tháng.
- KpiReviewHistory: actor, level, decision, note, snapshot JSON nội dung và kết quả v3 preview mỗi lần gửi/duyệt/trả về. Không grant UPDATE/DELETE history. Sau khóa nội bộ không chỉnh sửa phiếu. Revision yêu cầu trên các ghi thay đổi phiếu; các ghi nhiều bảng thực hiện trong transaction.
- managementTotal, managementPassed, managementNote trên KpiEvaluations; lateFactor trên KpiTaskDrafts. Bản tự chọn có kết quả ngay trong KpiSelfTasks. Kho nguồn không lưu trạng thái đánh giá.

## API bổ sung (prefix /api)

| Method | URL | Quyền, nội dung |
|---|---|---|
| GET | /work-library | Kho riêng của staff + kho chung công bố đúng phạm vi |
| POST | /personal-catalog | tạo kho riêng: name, description, productTypeId, unitPoints, applyYear, applyMonths, active |
| PATCH | /personal-catalog/:id | data, revision; chỉ chủ sở hữu |
| GET | /my-evaluations/:id/selection | danh sách đủ hiệu lực, chưa có trong phiếu |
| POST | /my-evaluations/:id/selection | revision, items (source, id, revision, quantity); phiếu nháp hoặc trả về, kỳ mở |
| POST | /my-evaluations/:id/tasks/:taskId/remove | revision; chỉ bản sao tự chọn |
| PATCH | /my-evaluations/:id/draft | thêm quantity riêng, lateFactor, management; không đổi điểm/SP |
| POST | /my-evaluations/:id/submit | revision; kiểm tra đủ tiêu chí, phân loại, tuyến duyệt, đề xuất pending |
| GET | /reviews | chờ đúng tuyến |
| GET | /reviews/:id | phiếu đang đến lượt duyệt |
| POST | /reviews/:id/decision | revision, decision APPROVE/RETURN, note, draft tùy chọn; cập nhật điểm khi duyệt, trả về cần lý do |
| POST | /periods | thêm kind (mặc định MONTH, tương thích V2) |

Các API cũ giữ nguyên, ngoại trừ submit V2 từ blocked chuyển thành gửi duyệt nội bộ khi đủ điều kiện. officialScoreAvailable vẫn false; estimatedTotal và professionalScore là số tham chiếu. Cookie HttpOnly, SameSite strict, kiểm tra Origin JSON phía server như V2. Không mở quyền xem kho riêng cho admin.

## Trạng thái

DRAFT/RETURNED → SUBMITTED → UNIT_REVIEWED (nếu 2 cấp) → LOCKED.
SUBMITTED hoặc UNIT_REVIEWED → RETURNED (lý do bắt buộc). Khi gửi lại, chụp tuyến hiện hành và bắt đầu cấp 1. Review action bảo toàn lịch sử bản gửi trước đó kể cả khi cấp trên điều chỉnh. Cấp duyệt không được sửa kho hoặc thêm/gỡ nhiệm vụ của cá nhân; số lượng đăng ký tự chọn có thể chỉnh khi chấm lại, số lượng nhiệm vụ được giao V2 không thể thay đổi qua phiếu.

## Kiểm thử chấp nhận ở SQL Server thật

1. Sao lưu/khôi phục và chạy migration 04 hai lần, xem số bản ghi V2 trước/sau và các constraint. Thử rollback môi trường test; API V2 không hiểu kỳ quý/năm do đó không khuyến nghị chạy V2 trên DB đã phát sinh kỳ V3, cần khôi phục backup nếu rollback.
2. Tạo 3 hồ sơ nghiệp vụ có tài khoản, tuyến 1 và 2 cấp. Kiểm tra kho cá nhân của một người không đọc/sửa được từ người khác. Kho chung chỉ có đúng đối tượng/phạm vi.
3. Thêm từ hai kho, mở phiên khác sửa kho, xem lại phiếu vẫn giữ điểm cũ. Gỡ khỏi phiếu, xem kho không đổi. Thử chọn trùng hoặc gửi revision cũ.
4. Tạo tháng 1, quý 1 và năm cùng năm, tạo phiếu độc lập; mục T3 dùng được quý/năm nhưng không tháng 1.
5. Kiểm tra điểm mặc định, nhập chậm và hệ số, đủ tiêu chí chung. Gửi, chấm lại, trả về, gửi lại, duyệt cấp 1/2. Người sai tuyến nhận 403; phiếu đã khóa không sửa.
6. Kiểm tra hiển thị màn 1440px, mobile 390px, chọn modal hai tab, bảng tiêu chí dài; in qua trình duyệt. Không dùng phiếu nội bộ để xếp loại chính thức khi chưa duyệt chính sách.
