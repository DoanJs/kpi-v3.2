# 01 — Đặc tả nghiệp vụ và bộ máy tính điểm

## 1. Phạm vi và căn cứ

Hệ thống quản lý giao nhiệm vụ công tác, tự đánh giá KPI theo tháng (và tổng hợp năm sau khi chốt quy tắc), thẩm định và phê duyệt. Hai Word là mẫu **đánh giá cá nhân theo năm**, không phải biểu điểm tháng hoàn chỉnh. Cần giữ nguyên hai loại phiếu, cấu trúc bảng, nội dung tiêu chí chung, công thức và chú thích chính thức khi triển khai; lấy dữ liệu tháng làm nguồn cho báo cáo năm theo quy tắc được đơn vị phê duyệt.

KPI-CB dùng cho cán bộ không giữ chức vụ. KPI-LĐCH dùng cho lãnh đạo/chỉ huy. Quản lý tài khoản (quyền hệ thống) và phân loại đối tượng chấm điểm (nghiệp vụ) là hai chiều độc lập.

## 2. Phần A — Tiêu chí chung, 30 điểm

| Mẫu | Nhóm 1 | Nhóm 2 | Nhóm 3 | Số dòng tiêu chí | Tổng |
|---|---:|---:|---:|---:|---:|
| KPI-CB | 20 (10 x 2) | 8 (4 x 2) | 2 (1 x 2) | 15 | 30 |
| KPI-LĐCH | 18 (9 x 2) | 4 (4 x 1) | 8 (4 x 2) | 17 | 30 |

Trong mẫu CBCS: chính trị, phẩm chất đạo đức, tổ chức kỷ luật; năng lực chuyên môn/nghiệp vụ, khả năng thực thi, thái độ và đổi mới; tự phê bình, khắc phục hạn chế.
Trong mẫu LĐCH: chính trị, đạo đức, nêu gương; tư duy đổi mới, chiến lược và cống hiến; tự phê bình, tự soi, tự sửa và khắc phục hạn chế.

Quy tắc chắc chắn từ bảng A: Đảm bảo = điểm tối đa của dòng; Không đảm bảo = 0; mỗi dòng có ghi chú. Không có thang điểm trung gian trong mẫu. Chưa chấm không đồng nghĩa không đảm bảo hoặc đảm bảo; hiển thị trạng thái chưa đánh giá, không tự tick sẵn. Hai bộ tiêu chí đã được trích trực tiếp vào criteria-seed.json và kiểm tra tổng nhóm bằng 30.

Lưu tự chấm và từng lần thẩm định riêng. Không ghi đè kết quả cá nhân. Trước khi gửi/duyệt yêu cầu đầy đủ lựa chọn bắt buộc theo template phiên bản đó.

## 3. Phần B — Danh mục nhiệm vụ công tác

### 3.1. Phân biệt bốn lớp dữ liệu

1. **Loại sản phẩm công việc**: danh mục dùng chung như Công văn, Tờ trình, Báo cáo, Thông tư, Quy định, Trinh sát… Danh sách là cấu hình quản trị, không cố định trong code; các tên ngoài ví dụ nguồn là đề xuất của người dùng, chưa có điểm mặc định.
2. **Mục kho KPI**: tên/nội dung đầu việc thực tế, mã, loại sản phẩm, điểm trên một sản phẩm, nhóm áp dụng (Lãnh đạo/Chỉ huy/CBCS), tổ có thể áp dụng, nhóm nhiệm vụ then chốt nếu được xác định, căn cứ điểm, hiệu lực và phiên bản.
3. **Kế hoạch nhiệm vụ kỳ tháng**: chọn từ kho KPI, năm/tháng, nhóm/tổ hoặc cá nhân, số lượng được giao, thời hạn hoặc yêu cầu kết quả; quản lý có thể gán cho nhiều người. Bản nháp trước khi công bố.
4. **Nhiệm vụ cá nhân đã công bố**: một hàng độc lập theo người/kỳ, snapshot mã/loại/tên/điểm/số lượng/hạn/nhóm/căn cứ để lịch sử không đổi khi sửa kho. Người dùng chỉ thấy nhiệm vụ đã giao cho mình.

Ví dụ một đầu việc mẫu có loại Công văn, điểm một sản phẩm 10, số lượng 5 thì tổng giao 50. Không mặc định rằng tất cả công văn thực tế đều 10 điểm; danh mục chính thức sẽ xác định điểm, có thể khác theo loại hoặc đầu việc. Điểm nhập/đổi phải theo quyền, có lịch sử và căn cứ.

### 3.2. Giao nhiệm vụ

- Admin/Quản lý tạo hoặc sao chép kế hoạch tháng trước, lọc theo đối tượng/tổ.
- Chọn các mục kho KPI và người nhận: tất cả thành viên đủ điều kiện trong tổ, theo nhóm chức danh, hoặc chọn từng cán bộ.
- Xem trước danh sách thực tế sẽ nhận nhiệm vụ, điểm/đầu việc/số lượng, phát hiện trùng.
- Công bố: server tạo các bản giao cá nhân và phiên bản kế hoạch; không dùng truy vấn động theo tổ hiện tại để xác định việc đã giao. Đổi tổ sau đó không tự xóa hoặc thêm nhiệm vụ lịch sử.
- Nhiệm vụ phát sinh/điều chỉnh: thêm phiên bản hoặc phụ lục giao nhiệm vụ, ghi lý do và người phê duyệt; không âm thầm đổi mẫu/điểm của phiếu đã gửi/chốt. Xử lý nhiệm vụ chuyển kỳ, hủy, phối hợp nhiều người theo quy định của đơn vị; không tự tính trùng số lượng.
- Có bộ lọc năm, tháng, người, nhóm, tổ, trạng thái; hỗ trợ nhập/xuất danh mục ở giai đoạn sau theo mẫu chính thức.

Mỗi hàng giao chứa: STT, Nội dung nhiệm vụ, Sản phẩm công việc, Điểm một sản phẩm, Số lượng giao, Tổng điểm giao; đây chính là 6 cột đầu từ mẫu B.

### 3.3. Tự đánh giá nhiệm vụ đã giao

Tự đánh giá phải có ba chiều riêng:

| Chiều | Trường nhập/hiển thị |
|---|---|
| Số lượng | Số lượng hoàn thành, điểm số lượng |
| Chất lượng | Số sản phẩm đảm bảo/vượt mức; số sản phẩm thiếu sót/chỉnh sửa theo mức quy định; điểm chất lượng |
| Tiến độ | Số sản phẩm đảm bảo/vượt tiến độ; số sản phẩm chậm tiến độ/nhắc nhở theo mức quy định; điểm tiến độ |

Nên thiết kế hai cách nhập cùng mô hình: nhập nhanh số lượng theo nhóm trạng thái cho nhiệm vụ lặp lại; tùy chọn chi tiết từng sản phẩm (mã tham chiếu nội bộ, trạng thái chất lượng, tiến độ) khi cần giải trình. Cùng một sản phẩm không được tính hai lần trong cùng chiều. Số lượng phân loại trong từng chiều phải đối chiếu với số lượng hoàn thành; mức bắt buộc cho chưa hoàn thành, vượt chỉ tiêu, hủy nhiệm vụ cần lấy từ quy định chính thức. Ghi chú mỗi nhiệm vụ. Không yêu cầu lưu nội dung tài liệu nghiệp vụ nhạy cảm; chứng cứ chỉ là tham chiếu, hoặc lưu trong hệ thống hồ sơ được phép, theo chính sách IT.

## 4. Bộ máy tính điểm — phần đã xác định, phần chờ quy định

### 4.1. Điểm gốc và tỷ lệ

Ký hiệu:
- p_i: điểm một sản phẩm ở nhiệm vụ i (snapshot khi giao);
- n_i: số lượng giao;
- c_i: số lượng hoàn thành;
- D = SUM(p_i * n_i): tổng điểm giao nhiệm vụ.
- Q, C, T: tổng điểm số lượng, chất lượng, tiến độ.

Ví dụ trong mẫu: Số lượng giao bằng hoàn thành, D = 335, Q = 335, T = 335. Tổng chất lượng in cuối bảng là 314,5. Tỷ lệ Rq = Q/D; Rc = C/D; Rt = T/D; mẫu biểu diễn 1; 0,939; 1.

Cấu trúc tổng quát proposed cho mỗi chiều: điểm gốc sản phẩm nhân hệ số đã được phê duyệt; cộng theo nhiệm vụ rồi cộng toàn kỳ. Ví dụ mẫu cho thấy đảm bảo tương ứng điểm gốc, vượt chất lượng có chú thích 110%, chỉnh sửa một lần có chú thích 75%. Không suy rộng các hệ số này sang số lượng, tiến độ, số lần sửa khác, hay mặc định có/không có giới hạn 100%. Cần tài liệu danh mục và biểu điểm chính thức mà người dùng sẽ cung cấp.

Tách bảng phiên bản chính sách (rule set): trạng thái, chiều điểm, hệ số hoặc quy tắc có cấu trúc, giới hạn điểm, chế độ vượt chỉ tiêu, hiệu lực, quy tắc làm tròn. Không lưu/thi hành mã JavaScript/SQL tùy ý do người dùng nhập. Khi chưa có chính sách đã xác nhận, điểm chính thức và chức năng phê duyệt cuối phải bị chặn; chỉ cho lưu nháp.

### 4.2. Công thức CBCS

KPI_CB = (Rq + Rc + Rt) / 3 * 100.
Điểm cá nhân = điểm chung thực tế + KPI_CB * 0,7.

### 4.3. Công thức lãnh đạo, chỉ huy

KPI_LDCH = (Rq + Rc + Rt + Rld) / 4 * 100.
Điểm cá nhân = điểm chung thực tế + KPI_LDCH * 0,7.

**Chú thích số 2 trong Word lãnh đạo/chỉ huy xác định chính xác tỷ lệ thứ tư**:
Rld = số tập thể, cá nhân thuộc thẩm quyền quản lý được đánh giá hoàn thành nhiệm vụ trở lên / số tập thể, cá nhân được đánh giá; giá trị trong khoảng 0–1.

Ví dụ nguyên lý từ chú thích: 9/10 cá nhân đạt hoàn thành nhiệm vụ trở lên thì Rld = 0,9. Không lấy trung bình điểm của cấp dưới; không tự cho điểm 1 khi chưa có dữ liệu. Cần xác định phạm vi quản lý theo sơ đồ tổ chức có hiệu lực tại kỳ và xử lý trường hợp không có ai được đánh giá, dữ liệu tập thể chưa có hoặc kỳ chưa chốt. UX hiển thị tử số/mẫu số, danh sách phạm vi theo quyền, trạng thái dữ liệu chưa đủ; tính từ kết quả đã phê duyệt hoặc quy tắc ngoại lệ được đơn vị duyệt. Chốt snapshot danh sách kết quả nguồn. Không tạo phụ thuộc vòng giữa lãnh đạo và cấp dưới.

### 4.4. Đối chiếu số liệu ví dụ trong chính hai file

| Sản phẩm | Điểm giao | Chất lượng in trên dòng |
|---|---:|---:|
| Công văn | 50 | 50 |
| Tờ trình | 60 | 60 |
| Báo cáo | 45 | 45 (chú thích 2 đảm bảo, 1 vượt 110%) |
| Thông tư | 90 | 90 |
| Quy định | 90 | 67,5 (chỉnh sửa 1 lần 75%) |
| Tổng | 335 | 312,5 khi cộng các ô dòng; mẫu in 314,5 |

Nếu tính 2 báo cáo đảm bảo và 1 báo cáo 110% theo điểm 15, giá trị dòng là 46,5, tổng chất lượng là 314,0. Không khớp 314,5 in trong mẫu. Đây là sai khác cần đối chiếu văn bản gốc; tuyệt đối không hard-code 314,5/335 như một công thức.

Nếu dùng tỷ lệ 0,939 đã in (không xác nhận tổng hàng):
- CBCS: (1+0,939+1)/3*100 = 97,966666…; làm tròn 2 số = 97,97; lấy KPI đã làm tròn nhân 0,7 cộng 30 = 98,579, đúng số cuối in mẫu.
- LĐCH: (1+0,939+1+1)/4*100 = 98,475; làm tròn 2 số = 98,48; lấy KPI đã làm tròn nhân 0,7 cộng 30 = 98,936, đúng số cuối in mẫu. Tuy nhiên biểu thức in dùng 98,475, khi nhân thật cho 98,9325. Cần xác nhận thứ tự làm tròn tỷ lệ (3 chữ số?), KPI (2 chữ số?), điểm cuối (3 chữ số?), và cách làm tròn nửa.

Dùng số thập phân chính xác (SQL DECIMAL và thư viện decimal phía NestJS), không dùng phần trăm Number kiểu float làm dữ liệu chính thức. Cấu hình làm tròn và lưu cả giá trị đầu vào, giá trị chính xác, giá trị hiển thị, phiên bản thuật toán. Dashboard, export và phiếu phải dùng cùng snapshot điểm server. Tỷ lệ thiếu mẫu số (D=0) không tự biến thành 0 hoặc 1; trạng thái chưa đủ căn cứ, chỉ chốt nếu có quy tắc ngoại lệ.

### 4.5. Tháng và năm

Hai phiếu nguồn ghi năm. Chú thích số 1 của cả hai: riêng năm 2026, điểm thực hiện nhiệm vụ công tác chuyên môn được tính bằng tổng các nhiệm vụ, công tác thực hiện trong năm. Thiết kế lưu từng nhiệm vụ và kết quả trước/sau duyệt từng tháng. Khi tổng hợp năm 2026 phải tính từ tập nhiệm vụ thực hiện trong năm theo nguyên tắc chú thích, không áp dụng trung bình đơn giản của KPI 12 tháng. Đề xuất tổng hợp các điểm gốc/lượng/chất lượng/tiến độ trước khi chia tỷ lệ, sau khi xác minh quy định; tách riêng nguyên tắc phần A theo năm, phạm vi chuẩn hóa nhiệm vụ chuyển tháng và các năm khác. Không tự cho rằng mỗi tháng đều có 30 điểm chung hay đánh giá năm bằng trung bình tháng cho phần A nếu chưa được xác nhận.

### 4.6. Xếp loại và nhóm then chốt

Biểu mẫu có tự đề xuất xếp loại; cấp đơn vị và cấp phê duyệt đề xuất xếp loại; mức độ đáp ứng mục tiêu/nhiệm vụ then chốt nhóm 1, 2, 3. Hai mẫu không chứa ngưỡng xếp loại hoặc định nghĩa nhóm 1,2,3 (không đồng nhất với 5 nhóm nhiệm vụ minh họa). Thiết kế danh mục nhóm then chốt và quy tắc xếp loại có phiên bản. Không dùng mốc 90/70/50 của phần mềm cũ, không tự xếp loại dựa vào điểm nếu chưa có căn cứ. Nếu quy định xếp loại có tiêu chí loại trừ, giới hạn/tỷ lệ hoặc điều kiện then chốt, lưu và giải thích rõ ở backend.

## 5. Quy trình xét duyệt (đã chốt)

Mặc định một cấp trên duyệt cuối; có thể hai cấp theo chức danh. Cấu hình tuyến duyệt trong hệ thống theo đối tượng/chức vụ, tổ chức và ngày hiệu lực.

- Nháp: người nhận nhiệm vụ tự đánh giá; server tính preview theo chính sách.
- Gửi duyệt: kiểm tra yêu cầu, cố định snapshot dữ liệu tự chấm và tuyến duyệt; không cho tự sửa trong lúc đang chờ duyệt.
- Reviewer cấp 1: xem song song tự chấm và chấm lại; nhận xét, sửa lựa chọn từng tiêu chí/chiều điểm hoặc trường nhận xét theo thẩm quyền, lưu bản thẩm định riêng; có thể yêu cầu chỉnh sửa, nêu lý do.
- Nếu tuyến 1 cấp: reviewer được chỉ định có thẩm quyền phê duyệt cuối. Nếu tuyến 2 cấp: bước 1 hoàn thành đề nghị của đơn vị (mục II), chuyển cấp 2; cấp 2 thẩm định và phê duyệt (mục III). Không tự sao chép cùng thông tin sang hai mục để giả lập hai cấp; với tuyến một cấp cần xác nhận cách thể hiện mục II/III khi xuất.
- Phê duyệt cuối: lưu điểm server, đề xuất/kết luận xếp loại, nhận xét mức độ then chốt, người/giờ duyệt, phiên bản điểm, dữ liệu nguồn, trạng thái LOCKED. Không ai tự duyệt phiếu của mình. Admin không mặc định có quyền duyệt nghiệp vụ.
- Yêu cầu chỉnh sửa: giữ snapshot phiên bản trước; mở phiên bản nháp tiếp theo, gửi lại. Mỗi lần gửi/duyệt ghi audit.
- Sau chốt: chỉ đọc và xuất chính thức; sửa sai cần quyền mở lại, lý do, phiên bản mới; bản đã xuất cũ không mất và được đánh dấu thay thế nếu phát hành bản mới.
- Khóa kỳ toàn đơn vị là quyền quản lý kỳ riêng, sau đối chiếu tình trạng từng phiếu. Phân biệt khóa phiếu và khóa kỳ.

## 6. Hạng mục ngoài phạm vi V1 cần làm rõ

- Danh mục nhiệm vụ công tác và tài liệu xếp điểm chính thức (người dùng sẽ gửi).
- Hệ số chất lượng/tiến độ và quy tắc số lượng, vượt chỉ tiêu, chưa hoàn thành, không giao.
- Quy định làm tròn và xử lý số liệu ví dụ không nhất quán.
- Đánh giá tiêu chí chung 30 điểm mỗi tháng hay theo năm; quy tắc tổng hợp năm khác 2026.
- Cấu trúc chức danh và cấp xét duyệt thực tế; cách điền mục II/III nếu chỉ duyệt một cấp.
- Định nghĩa thế nào là tập thể/cá nhân thuộc quản lý, cách đánh giá tập thể, kết quả thiếu tại thời điểm chốt.
- Ngưỡng xếp loại, điều kiện khống chế, nhiệm vụ then chốt nhóm 1–3.
- Chính sách minh chứng, loại dữ liệu và phân loại độ nhạy được phép lưu trên máy chủ nội bộ.

