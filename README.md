# Hunia Cube — Alpha 0.1.0

Ứng dụng desktop Windows học và luyện Rubik 3×3, chạy ngoại tuyến. Dự án độc lập với Hunia UI.

## Cài môi trường lần đầu (Windows 10/11)

- Node.js 22 LTS trở lên (kèm npm).
- Git.
- Rust stable với toolchain **MSVC**: cài từ https://rustup.rs/.
- Visual Studio 2022 Build Tools: workload **Desktop development with C++**, Windows SDK và MSVC.
- Microsoft Edge WebView2 Runtime.

Kiểm tra PowerShell:

```powershell
node --version
npm --version
git --version
rustc --version
cargo --version
```

## Chạy dự án

Trong thư mục dự án:

```powershell
npm run dev
```

Lệnh tự kiểm tra package-lock và chạy `npm ci` nếu chưa cài hoặc dependency thay đổi, rồi gọi Tauri.
Tauri tự khởi động Vite, biên dịch Rust và mở cửa sổ desktop.
Lần chạy đầu có thể tốn vài phút để tải/biên dịch dependencies.

### Cập nhật từ GitHub

Sau khi repository và nhánh `dev` được đưa lên GitHub, clone:

```powershell
git clone -b dev https://github.com/huunghia160699/Hunia-Cube.git
cd Hunia-Cube
npm run dev
```

Các lần sau:

```powershell
git pull
npm run dev
```

Nếu đang chạy dev, thay đổi frontend được cập nhật qua Vite HMR và Rust được Tauri biên dịch lại.
Nếu package-lock/Cargo.toml thay đổi, nên dừng dev (Ctrl+C) rồi chạy lại.
Không phải cơ chế tự cập nhật EXE đã cài.

### Xem giao diện web (không cần Rust)

```powershell
npm ci
npm run web:dev
```

Mở http://127.0.0.1:1420 (chỉ nhằm phát triển/kiểm thử). Bản desktop thực hiện xoay khối bằng engine Rust; bản web dùng engine TypeScript tương đương.

## Alpha 0.1

- Khối 3×3 3D có 26 cubie và 54 ô màu, mô hình tọa độ nguyên.
- Xoay góc nhìn bằng kéo nền/chuột phải/Shift + kéo, thu phóng cuộn chuột.
- Kéo ô màu để xoay lớp ngoài hoặc lớp giữa; R L U D F B M E S, xoay 90°, −90°, 180°. M theo L, E theo D, S theo F.
- Điều chỉnh tốc độ, lịch sử, Undo/Redo/Reset, xáo trộn 10/20/25 lượt.
- Nhập công thức như `R U R' U'`, chạy theo thứ tự. Giới hạn 200 lượt/lần.
- Năm bài học ký hiệu tương tác + minh họa công thức.
- Bộ đếm lượt, thời gian thực hành, tỷ lệ ô đúng màu; giao diện tiếng Việt sáng/tối.
- Lưu theme và tốc độ trên thiết bị. Chưa lưu trạng thái khối/lịch sử khi đóng ứng dụng.

### Ký hiệu theo góc nhìn

- Kéo nền hoặc kéo chuột phải để xoay góc nhìn tự do, có thể lật qua mặt trên/dưới.
- R, L, U, D, F, B tương ứng với phải, trái, trên, dưới, trước, sau của hướng nhìn gần nhất. Ô màu ký hiệu tự đổi theo mặt tâm thực tế.
- Phím tắt, các nút, công thức và minh họa áp dụng cùng hệ quy chiếu. Công thức được chuyển sang các mặt thực ngay khi bắt đầu chạy.
- Lịch sử và chuỗi xáo trộn hiển thị ký hiệu theo góc nhìn hiện tại; hoàn tác/làm lại luôn dùng mặt thực ban đầu.
- Nút đặt lại góc nhìn trả về hướng chuẩn.

### Phím tắt

| Phím | Tác dụng |
|---|---|
| R / L / U / D / F / B / M / E / S | Xoay mặt 90° theo ký hiệu chuẩn |
| Shift + phím mặt | Xoay ngược chiều |
| Ctrl+Z | Undo |
| Ctrl+Y hoặc Ctrl+Shift+Z | Redo |
| ? | Trợ giúp |

Xáo trộn khởi tạo một khối mới và là mốc bắt đầu lịch sử; Undo không quay qua mốc xáo trộn.
Công thức chạy tuần tự, các thao tác thay đổi khối được khóa trong lúc animation để ngăn trạng thái không đồng bộ.

## Kiểm tra và đóng gói

```powershell
npm test
npm run check
npm run build
cd src-tauri
cargo test -p hunia-cube-core --locked
cargo check --locked
cd ..
npm run build:desktop
```

Bộ cài Windows được tạo tại `src-tauri/target/release/bundle/` (NSIS EXE và MSI).
GitHub Actions: Fast Check (logic), Frontend Check (TypeScript/build), Backend Check (Rust Windows), Build Installer (thủ công).
Bản Alpha chưa ký số bộ cài.

## Kiến trúc

- React + TypeScript + Three.js (hình học thật, vật liệu 3D) + CSS.
- Tauri 2 + Rust; `hunia-cube-core` là engine Rust có thể kiểm thử độc lập Tauri GUI.
- Engine tạo trạng thái ở hệ tọa độ nguyên với vector pháp tuyến sticker, animation quaternion/rotation tách biệt logic.
- Browser preview dùng engine TypeScript, cùng quy ước mặt/hướng như Rust.
- Các tài nguyên hình học được tạo trong ứng dụng, không tải ảnh hay mô hình ngoài.

## CFOP — Giai đoạn 1: Cross

1. Xáo trộn hoặc xoay khối tùy ý.
2. Chọn **CFOP** trên thanh công cụ.
3. Bấm **Giải Cross**. Ứng dụng sẽ xoay tuần tự, hiển thị công thức theo góc nhìn hiện tại và dừng khi cả 4 cạnh trắng khớp với tâm màu bên cạnh.

Chọn **Hướng dẫn từng bước** để xem trước từng lượt, làm nổi bật lớp cần xoay
và chỉ chiều bằng mũi tên trên khối 3D. Bấm **Nhìn mặt cần xoay** nếu mặt mục
tiêu bị khuất. Dùng **Bước tiếp** / **Quay lại** hoặc tự xoay đúng ký hiệu;
hướng dẫn sẽ dừng sau mỗi lượt. Nút thoát hướng dẫn giữ nguyên trạng thái hiện tại.

Bộ giải Rust dựa trên trạng thái các sticker hiện tại, không đảo lịch sử xoay.
Reverse BFS bao phủ 190.080 trạng thái của bốn cạnh trắng; lời giải tối ưu
theo số lượt xoay mặt (180° tính một lượt), tối đa 8 lượt. Các tâm có thể
di chuyển do M/E/S; bộ giải chuyển hệ quy chiếu theo tâm thực tế. Khối không
bị đặt lại, các lượt giải được lưu vào lịch sử và hỗ trợ Undo/Redo.
Bản web preview dùng cùng thuật toán TypeScript, còn desktop gọi Rust qua Tauri.

## CFOP — Giai đoạn 2: F2L

Sau khi Cross đã hoàn thành, chọn **F2L** rồi **Giải F2L** hoặc **Hướng dẫn từng bước**.
Bộ giải tìm đường ghép từng cặp góc trắng – cạnh bên trong tập công thức mở/đóng slot
và xoay tầng cuối, bỏ qua các cặp đã đúng. Cross và các slot đã hoàn thành được bảo toàn
sau mỗi công thức (có thể tạm thời xê dịch trong lượt xoay trung gian).
Công thức được chia theo từng cặp, dấu tím nhận diện hai viên cần ghép trên mô hình 3D.
Không tuyên bố tối ưu toàn bộ F2L; tìm đường ngắn trong tập trigger và chọn cặp có đường ngắn nhất ở mỗi bước.
Hỗ trợ tâm đã thay đổi bởi M/E/S và dùng cùng hệ thống hướng dẫn của Cross.

## CFOP — Giai đoạn 3: Full OLL

Sau Cross và F2L, chọn **Tiếp tục OLL**. Nhận dạng 57 trường hợp OLL từ hướng các
sticker vàng, kể cả góc/cạnh đã hoán vị và các tâm bị thay đổi bởi M/E/S.
Sơ đồ hiển thị ô vàng và hướng sticker nằm ở mặt bên; nhìn mặt vàng với xanh lá
ở phía trên, đỏ bên phải để đối chiếu. Chọn **Giải OLL** hoặc **Hướng dẫn từng bước**.
Công thức giữ nguyên Cross và F2L khi hoàn thành, không nhất thiết giữ nguyên
chúng trong các lượt trung gian. OLL kết thúc ở 9/9 ô vàng; PLL là bước tiếp theo.
Bảng chung Rust/TypeScript bao phủ đủ 215 định hướng chưa giải (57 lớp tương đương
khi xoay tầng cuối). Đối chiếu cách đánh số với [bảng OLL tiêu chuẩn](https://speedcubeshop.com/a/blog/what-is-oll-orientation-of-last-layer). Công thức chuyển về lượt xoay mặt ngoài để phù hợp hệ điều
khiển hiện tại, không tối ưu số lượt toàn cục.

## CFOP — Giai đoạn 4: Full PLL và Solve All

- PLL nhận diện đủ 21 trường hợp hoán vị tầng cuối, cộng các trạng thái chỉ cần AUF. Sơ đồ 12 ô bên được chiếu theo tâm hiện tại.
- Sau OLL, chọn **Tiếp tục PLL**, sau đó chọn công thức, **Giải PLL** hoặc **Hướng dẫn từng bước**.
- Thư viện gồm 206 biến thể OLL / 82 biến thể PLL. Bộ giải so khớp cả bốn góc căn chỉnh, kiểm tra AUF cuối và sắp xếp theo tổng số lượt xoay mặt ngoài thực tế (HTM). Lựa chọn tự động là ngắn nhất trong thư viện, không tuyên bố tối ưu toàn cục.
- Có thể chọn biến thể và lưu yêu thích từng trường hợp trên máy. Công thức gốc dùng quy ước vàng trên, xanh dương trước, đỏ phải sau căn chỉnh; công thức chạy hiển thị theo camera hiện tại, chuyển đổi về mặt ngoài để dễ học và giữ tâm.
- Ô nhập công thức nhận cả chữ thường r/l/u/d/f/b, Rw/Lw/Uw/Dw/Fw/Bw, M/E/S và x/y/z. Wide move và rotation được tách thành 2 hoặc 3 lượt lớp đồng trục; trạng thái cuối tương đương, hoạt ảnh/lịch sử tính từng lớp.
- **Giải toàn bộ CFOP** tự lập kế hoạch từ trạng thái hiện tại, lần lượt Cross → F2L → OLL → PLL, hiển thị số lượt từng giai đoạn và dừng khi khối hoàn chỉnh. Không đảo lịch sử.
- Các mẫu và công thức được kiểm chứng bằng engine, bao phủ 215 hướng OLL chưa giải và 288 hoán vị PLL (gồm 4 AUF). Tham khảo cách đánh số và thuật toán chuẩn: [PLL](https://speedcubingworld.com/algorithms/pll), [OLL](https://speedcubingworld.com/algorithms/oll), [CubeDojang](https://cubedojang.com/pdf/en/pll.pdf).

## Smart Focus và căn chỉnh AUF

Trong chế độ CFOP, mở Smart Focus để bật/tắt, chỉnh mức giảm sáng và hiệu ứng
hoàn thành cặp. F2L nhận diện đúng hai viên theo ID và vị trí đích theo tâm hiện
tại, kể cả khi giải toàn bộ CFOP. Cross, OLL và PLL làm nổi bật các viên chưa
đúng theo mục tiêu của giai đoạn. Chuyển đổi độ sáng nhẹ 200 ms; không tự xoay camera.

Ở OLL/PLL, công thức thực thi được tách thành AUF đầu, công thức chính và AUF cuối.
Mỗi lượt có màu tâm, ký hiệu thay đổi theo góc nhìn. U2 là xoay mặt trên 180°;
nếu chỉ xoay góc nhìn quanh trục vàng thì ký hiệu U2 không đổi. Nút **Đặt vàng lên
trên** đưa góc nhìn về vàng trên, xanh dương trước, đỏ phải, không thay đổi khối.

## Chưa thuộc phạm vi Alpha 0.1

Chương trình giải 3×3 đầy đủ theo Beginner Method, nhập màu Rubik thật, thuật toán tự giải (Kociemba), cơ sở dữ liệu thống kê, Rubik 2×2/4×4 và cập nhật tự động EXE.

### Kiểm tra UI tùy chọn

Với Chromium hoặc Chrome có hỗ trợ WebGL và Vite đang chạy, cài tạm `playwright-core` (không cần sửa lockfile):

```powershell
npm install --no-save --package-lock=false playwright-core
$env:CHROME_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"
node tests/ui-smoke.mjs
node tests/cross-smoke.mjs
```

Script kiểm tra thao tác thực tế trên bản web preview; không thay thế việc kiểm tra WebView2/Tauri trên Windows.
