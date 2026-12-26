# 02 — Kiến trúc, dữ liệu và API dự kiến

## 1. Kiến trúc triển khai nội bộ

Monorepo chia client/server, có thể chạy song song khi phát triển:
- client: React + TypeScript + Vite, Tailwind CSS, lucide-react, TanStack Query, React Hook Form + Zod.
- server: NestJS + TypeScript, driver mssql/TypeORM (chọn một phương án và kiểm thử migration), validation DTO, auth session server-side; không gửi database credentials về frontend.
- SQL Server: schema mới độc lập với dự án HTML cũ; schema/migration một chiều có phiên bản, DBA quản lý. DECIMAL cho điểm, DATE/DATETIME2 UTC/timezone nghiệp vụ có hiển thị Việt Nam; FK, UNIQUE, CHECK, INDEX và rowversion để kiểm soát nhất quán.
- local dev: client cổng 5173, NestJS 3000, SQL Server 1433 hoặc cổng thực tế; Vite proxy /api tới NestJS. Production nội bộ: build client, reverse proxy/serve static và API cùng origin HTTPS; không gọi CDN hoặc gửi dữ liệu ra ngoài. Tài khoản SQL runtime tối thiểu; tài khoản migration riêng.
- Backend là nguồn sự thật duy nhất. Không lưu dữ liệu nghiệp vụ hoặc token truy cập trong localStorage; dùng cookie HttpOnly/SameSite phù hợp, xác thực/phân quyền server, bảo vệ CSRF, limit login, password hash. Kiểm tra mọi API theo quyền và scope; không chỉ ẩn nút.
- Backup database theo lịch nội bộ và kiểm thử phục hồi. Audit tránh ghi mật khẩu/token hoặc nội dung tài liệu nhạy cảm. Bản xuất chỉ dành cho người có quyền; không phơi URL file ra Internet. Cân nhắc tích hợp đăng nhập nội bộ sau.

## 2. Cấu trúc thư mục

```text
kpi-internal/
  client/
    src/
      app/            router, layout, guards
      components/     UI dùng chung
      features/       dashboard, staff, catalog, plans, evaluation, reviews, reports
      api/
      styles/
  server/
    src/
      auth/
      users/
      organization/
      catalog/
      periods/
      assignments/
      criteria/
      scoring/
      evaluation/
      approvals/
      reporting/
      audit/
      database/
    migrations/
    test/
  docs/
  templates/          Word hai mẫu được phép dùng
```

## 3. Mô hình dữ liệu đề xuất (không phải migration đã chạy)

| Bảng/nhóm | Trường/chức năng chính |
|---|---|
| OrganizationUnits | id, parentId, code, name, active |
| Staff | id, code/số hiệu nếu đơn vị cần, fullName, rank, chuyên môn, active |
| StaffPlacements | staffId, unitId, position, subjectType (LANH_DAO/CHI_HUY/CBCS), effectiveFrom/To |
| Users, Roles, UserRoles, UserScopes | identity/tài khoản, passwordHash, quyền, phạm vi tổ chức |
| ReportingLines | cấp trên/người được quản lý/tập thể, khoảng hiệu lực, loại quan hệ |
| ApprovalRouteVersions, ApprovalRouteSteps | phạm vi chức danh, số cấp 1/2, cấp có thẩm quyền/phân giải reviewer |
| ProductTypes | id, code, label, active |
| TaskCatalog, TaskCatalogVersions | mã, phiên bản, tên/nội dung, loại sản phẩm, điểm đơn vị DECIMAL, căn cứ, thời hạn áp dụng, keyTaskGroup |
| CatalogApplicability | catalogVersionId, nhóm đối tượng/tổ có thể áp dụng |
| CriterionTemplates, CriterionSections, CriterionItems | hai bộ tiêu chí chung, phiên bản, nội dung, maxPoints, thứ tự, nhãn gốc |
| ScoringPolicyVersions, ScoringRules | chiều điểm, trạng thái, hệ số/quy tắc cấu trúc, điều kiện, giới hạn, làm tròn, hiệu lực |
| RankPolicyVersions, KeyTaskGroups | quy tắc xếp loại và nhóm then chốt; chờ tài liệu chính thức |
| EvaluationPeriods | year, month, loại kỳ, ngày mở/hạn, trạng thái kỳ; UNIQUE(year, month, type, tổ chức) |
| AssignmentBatches | kế hoạch giao việc, kỳ, batch version, trạng thái, người tạo/công bố |
| AssignmentBatchTargets | nhóm/tổ/cá nhân chọn khi lập kế hoạch |
| TaskAssignments | batchId, staffId, periodId, catalogVersionId, điểm đơn vị & nội dung snapshot, quantityAssigned, assignedPoints, hạn, trạng thái, previousVersion |
| TaskAssignmentAdjustments | thay đổi/hủy/phát sinh, lý do, hiệu lực, người được phép duyệt |
| Evaluations | staffId, periodId, subjectType, currentVersion, status; UNIQUE(staffId, periodId) |
| EvaluationVersions | evaluationId, version, trạng thái, templateVersion, ruleVersion, staffSnapshot, routeSnapshot, self/review snapshots; bất biến sau gửi |
| CriterionAnswers | version/stage, criterionId, assessedStatus, note, score |
| TaskEvaluations | version/stage, assignmentId, completedQty, quantityScore, qualityScore, progressScore, note |
| TaskRatingBuckets | taskEvaluationId, dimension, statusCode, count, factorSnapshot, points; tùy chọn ProductResults cho chi tiết từng sản phẩm |
| LeadershipResultSnapshots | version/stage, đối tượng nguồn (cá nhân/tập thể), kỳ, phiên bản phê duyệt, kết quả; numerator/denominator |
| ScoreSnapshots | version/stage, assignedPoints, Q/C/T, tỷ lệ, Rld, điểm chung, KPI, tổng điểm, chính sách làm tròn, cảnh báo, xếp loại |
| ApprovalActions | evaluationVersionId, step, actor, action, remarks, before/after reference, timestamp |
| ReportArtifacts | approvedVersionId, templateVersion, type, checksum, generatedBy/At, trạng thái thay thế |
| Sessions, AuditLogs | phiên, hành động, actor, target, time, changed references; không log secrets |

Điểm thiết kế: không gộp toàn bộ dữ liệu thành 1 JSON lớn như bản chuyển đổi HTML. Có thể dùng JSON cho snapshot cấu trúc bất biến/metadata không cần query; các bảng giao nhiệm vụ, phiếu, kết quả, phân quyền và trạng thái nên chuẩn hóa. Số liệu quan trọng lưu DECIMAL(19,6) hoặc precision phù hợp sau kiểm tra biên. Quantity là integer không âm nếu quy định sản phẩm đếm theo đơn vị nguyên; trường hợp phân số phải xác nhận. SQL rowversion/ETag kiểm tra cập nhật đồng thời. Mutation nhiều bảng nằm trong transaction; không khóa cứng cả hệ thống cho mỗi lần tự chấm.

## 4. Quan hệ trọng tâm

```text
ProductType 1—N TaskCatalogVersion
TaskCatalog 1—N TaskCatalogVersion
Period 1—N AssignmentBatch 1—N TaskAssignment
Staff 1—N TaskAssignment
Staff 1—N Evaluation N—1 Period
Evaluation 1—N EvaluationVersion
EvaluationVersion 1—N CriterionAnswer
EvaluationVersion 1—N TaskEvaluation N—1 TaskAssignment
TaskEvaluation 1—N TaskRatingBucket
EvaluationVersion 1—N ApprovalAction / ScoreSnapshot
ApprovalRouteVersion 1—N ApprovalRouteStep
```

TaskAssignments, templates, scoring policy và reviewer route được snapshot theo phiên bản; không tham chiếu giá trị mutable mới nhất để tính lại phiếu đã chốt. Khi cấp cuối phê duyệt, server kiểm tra version, quyền, trạng thái, nguồn lãnh đạo, số lượng, rule set, snapshot và đóng transaction. Dùng unique constraint cho số phiên bản và idempotency key cho publish/submit/approve nhằm tránh click đúp.

## 5. API đề xuất

### AUTH và danh mục nhân sự

- POST /api/auth/login, POST /api/auth/logout, GET /api/auth/me, POST /api/auth/change-password
- GET/POST/PATCH /api/staff, /api/units, /api/reporting-lines
- GET/POST /api/approval-routes, POST /:id/publish
- Các thao tác tạo tài khoản, khóa/reset mật khẩu chỉ có quyền tài khoản thích hợp; mật khẩu không thể xem lại.

### Kho nhiệm vụ và kỳ

- GET /api/product-types; POST/PATCH quản trị
- GET /api/task-catalog?year=&month=&subjectType=&unitId=&q=
- POST /api/task-catalog, POST /:id/versions, POST /:id/versions/:version/publish
- GET/POST /api/periods; POST /:id/open, POST /:id/close
- GET/POST /api/assignment-batches
- POST /api/assignment-batches/:id/preview-targets
- POST /api/assignment-batches/:id/publish (giao thực tế; giao theo nhóm/tổ hoặc từng người)
- POST /api/assignments/:id/adjustments (điều chỉnh có ghi nhận)
- GET /api/my-assignments?year=&month=

### Đánh giá và duyệt

- GET /api/evaluations/me?year=&month=
- GET /api/evaluations/:id (scope), PATCH /:id/draft (rowversion)
- POST /api/evaluations/:id/calculate (chỉ input, server tự tính, không nhận kết quả tính từ client như sự thật)
- POST /api/evaluations/:id/submit
- GET /api/reviews/inbox?periodId=&status=
- PATCH /api/reviews/:evaluationId/draft (chấm lại; stage hiện tại)
- POST /api/reviews/:evaluationId/return (lý do)
- POST /api/reviews/:evaluationId/approve (đi cấp tiếp theo hoặc lock cuối)
- POST /api/evaluations/:id/reopen (quyền riêng, lý do; tạo phiên bản mới)
- GET /api/evaluations/:id/history

### Báo cáo

- GET /api/dashboard?periodId= (theo scope; không gộp bản nháp thành kết quả chính thức)
- GET /api/reports?periodId=&scope=&status=LOCKED
- GET /api/reports/evaluations/:approvedVersionId/docx
- GET /api/reports/evaluations/:approvedVersionId/pdf
- Phát triển Excel thống kê sau khi mẫu Excel/kết cấu tổng hợp được xác nhận; xuất dữ liệu theo template phiên bản và điểm đã khóa.

Tất cả endpoint đều có DTO, validation, pagination, xác thực, scope và kiểm tra quyền nghiệp vụ. Hệ thống trả 403 nếu ngoài phạm vi, 409 khi snapshot/version đã thay đổi, 422 khi dữ liệu nghiệp vụ chưa hợp lệ. Không tin role, assignedPoints, score, reviewerId và status từ payload client.

## 6. Quyền hệ thống tách khỏi đối tượng KPI

| Nghiệp vụ | Admin kỹ thuật | Quản lý giao việc | Cá nhân | Cấp duyệt được phân công |
|---|---|---|---|---|
| Tài khoản/phân quyền | Theo quyền | Không mặc định | Đổi mật khẩu mình | Không mặc định |
| Kho KPI/cấu hình | Theo quyền | Trong scope | Đọc nhiệm vụ được giao | Đọc trong scope |
| Công bố nhiệm vụ | Theo quyền nghiệp vụ | Có trong scope | Không | Khi được cấp quyền |
| Tự chấm | Nếu có hồ sơ cá nhân | Nếu có hồ sơ cá nhân | Phiếu mình | Phiếu mình |
| Chấm/thẩm định cấp dưới | Không mặc định | Không mặc định | Không | Đúng tuyến, đúng bước |
| Phê duyệt/khóa | Không mặc định | Không mặc định | Không | Cấp cuối có thẩm quyền |
| Xuất phiếu | Theo quyền | Theo scope và trạng thái | Phiếu mình đã chốt | Phiếu thuộc scope đã chốt |

Phạm vi truy cập cần xác thực trực tiếp theo sơ đồ tổ chức có hiệu lực, không lấy tất cả hồ sơ nếu là chỉ huy. Người quản lý cũng có phiếu của mình và phải gửi cấp trên; không tự duyệt. Một người có thể vừa quản lý giao việc vừa là reviewer nếu chính sách phân quyền cho phép.

