# ConfGuide

> *Find the Right Place for Your Research*

**ConfGuide** là nền tảng hỗ trợ khám phá, tra cứu, khuyến nghị, đối chiếu phân hạng học thuật và theo dõi hạn nộp bài của các hội nghị khoa học lĩnh vực **Công nghệ thông tin** (trong nước lẫn quốc tế). Đây là đồ án môn **Internet và Công nghệ Web (IE104)** tại **Trường Đại học Công nghệ Thông tin – ĐHQG TP.HCM (UIT)**.

Hệ thống được phát triển theo kiến trúc web thuần phía client (**HTML5, CSS3, JavaScript ES6+**) không dùng framework hay bundler, kết hợp **backend Node.js + Express** phục vụ xác thực Google Sign-In, tra cứu hồ sơ nghiên cứu công khai (SerpApi Google Scholar / ORCID / Semantic Scholar), đồng bộ lĩnh vực nghiên cứu theo email và Trợ lý AI (Google Gemini) — đồng thời vẫn có cơ chế fallback `localStorage` để chạy tĩnh độc lập.

---

## Mục lục

- [1. Thông tin đồ án](#1-thông-tin-đồ-án)
- [2. Đặt vấn đề và mục tiêu](#2-đặt-vấn-đề-và-mục-tiêu)
- [3. Sitemap và kiến trúc hệ thống](#3-sitemap-và-kiến-trúc-hệ-thống)
- [4. Tính năng chính](#4-tính-năng-chính)
- [5. Công nghệ sử dụng và dữ liệu](#5-công-nghệ-sử-dụng-và-dữ-liệu)
- [6. Cấu trúc thư mục và quy ước](#6-cấu-trúc-thư-mục-và-quy-ước)
- [7. Hướng dẫn cài đặt và chạy](#7-hướng-dẫn-cài-đặt-và-chạy)
- [8. Tài liệu API Backend và Trợ lý AI](#8-tài-liệu-api-backend-và-trợ-lý-ai)
- [9. Định hướng phát triển](#9-định-hướng-phát-triển)
- [10. Lời cảm ơn và nguồn dữ liệu](#10-lời-cảm-ơn-và-nguồn-dữ-liệu)

---

## 1. Thông tin đồ án

- **Đề tài:** Xây dựng website tra cứu hội nghị khoa học Công nghệ thông tin tại Việt Nam *(mở rộng dữ liệu thêm các hội nghị quốc tế uy tín)*
- **Môn học:** IE104 – Internet và Công nghệ Web
- **Đơn vị đào tạo:** Trường Đại học Công nghệ Thông tin – ĐHQG TP.HCM (UIT)
- **Giảng viên hướng dẫn:** ThS. Võ Tấn Khoa (Khoa Khoa học và Kỹ thuật Thông tin)
- **Nhóm thực hiện:** Nhóm 8

### Thành viên nhóm

| STT | Họ và tên | MSSV | Vai trò |
|---:|---|---|---|
| 1 | Nguyễn Tài | `24521549` | Thành viên phát triển |
| 2 | Lê Hữu Thắng | `24521602` | Thành viên phát triển |
| 3 | Dương Nhất Tâm | `24521566` | Thành viên phát triển |
| 4 | Nguyễn Chí Nhân | `24521232` | Thành viên phát triển |
| 5 | Nguyễn Nhã Quân | `24521445` | Thành viên phát triển |

### Liên kết dự án

| Hạng mục | Liên kết |
|---|---|
| GitHub Repository | https://github.com/TaiUITK19/confeguide |
| Thiết kế Wireframe (Figma) | https://www.figma.com/design/a2ZLyVXPvP5sXTakX8wpsz/PH%C3%81C-TH%E1%BA%A2O-WEBSITE--WIREFRAME-?node-id=0-1&p=f&t=dSkuelfiHBfnbRG9-0 |
| Thiết kế Mockup (Figma) | https://www.figma.com/design/xlKRpfoX2h1dAG6VTCYkUG/CHI-TI%E1%BA%BET-WEBSITE--MOCKUP-?node-id=0-1&p=f&t=bGOGpP2EWcuceVl5-0 |

---

## 2. Đặt vấn đề và mục tiêu

### Bài toán thực tế

Sinh viên, học viên cao học, giảng viên và người làm nghiên cứu CNTT thường gặp ba khó khăn chính khi tìm kiếm diễn đàn công bố công trình khoa học:

- **Thông tin phân tán:** Thông báo mời nộp bài (*Call for Papers*) của các hội nghị trong nước và quốc tế nằm rải rác trên nhiều website ban tổ chức và diễn đàn khác nhau, tốn thời gian tổng hợp và đối chiếu.
- **Khó đối chiếu phân hạng:** Các thước đo chất lượng học thuật như CORE (`A*`, `A`, `B`, `C`), CCF hay Scopus chưa được quy tụ và hiển thị thống nhất theo từng tiểu ngành CNTT.
- **Nhầm lẫn múi giờ hạn nộp:** Hạn nộp bài thường công bố theo chuẩn quốc tế *Anywhere on Earth* (`AoE`, `UTC-12`) hoặc giờ địa phương, dễ gây sai lệch khi tính sang giờ Việt Nam (`UTC+7`).

### Mục tiêu và đối tượng sử dụng

- **Mục tiêu:** Tập trung, chuẩn hóa thông tin học thuật và tự động quy đổi mốc hạn nộp bài từ `AoE` sang `UTC+7` trên một nền tảng thống nhất; hỗ trợ tìm kiếm nhanh, lọc đa tiêu chí, so sánh trực quan, lưu theo dõi tiến độ và gợi ý hội nghị phù hợp bằng AI.
- **Đối tượng sử dụng:** Sinh viên, học viên cao học, nghiên cứu sinh, giảng viên và các nhóm nghiên cứu thuộc lĩnh vực Công nghệ thông tin.

---

## 3. Sitemap và kiến trúc hệ thống

### Sơ đồ điều hướng (Sitemap)

```mermaid
flowchart TD
    NAV["Header & Drawer dùng chung (layout.js)"] --> INDEX["Trang chủ (index.html)"]
    NAV --> SEARCH["Tra cứu & Lọc (search.html)"]
    NAV --> TRACKER["Theo dõi hội nghị (tracker.html)"]
    NAV --> ABOUT["Về chúng tôi (about.html)"]
    NAV -. "Chưa đăng nhập" .-> LOGIN["Đăng nhập (login.html)"]
    NAV -. "Chưa đăng nhập" .-> REGISTER["Đăng ký (register.html)"]
    NAV -. "Đã đăng nhập (Auth Guard)" .-> PROFILE["Hồ sơ & Lịch UTC+7 (profile.html)"]

    INDEX -- "Tìm kiếm ?q=..." --> SEARCH
    INDEX -- "Xem chi tiết ?id=..." --> DETAIL["Chi tiết hội nghị (detail.html)"]
    SEARCH -- "Chọn hội nghị ?id=..." --> DETAIL
    TRACKER -- "Mở chi tiết / Tìm thêm" --> DETAIL
    TRACKER --> SEARCH
    PROFILE -- "Xem chi tiết từ danh sách / lịch" --> DETAIL

    LOGIN <--> REGISTER
    LOGIN -- "?redirect=..." --> PROFILE

    FOOTER["Footer 4 cột dùng chung (layout.js)"] --> INDEX
    FOOTER --> SEARCH
    FOOTER --> TRACKER
    FOOTER --> PROFILE
    FOOTER --> ABOUT
    FOOTER --> CONTACT["Liên hệ & Đóng góp (contact.html)"]
    FOOTER -. "Liên kết ngoài / trang lỗi" .-> NOTFOUND["Trang báo lỗi (404.html)"]
```

### Danh sách các trang của website

| STT | Trang | Tệp HTML | CSS / JS chính | Mục đích |
|---:|---|---|---|---|
| 1 | Trang chủ | [`frontend/index.html`](frontend/index.html) | `pages/index.*`, `search-core.js`, `compare.js` | Giới thiệu nền tảng, tìm kiếm nhanh, Hero Slider 3 slide, hội nghị sắp diễn ra theo phân hạng |
| 2 | Tra cứu & Lọc | [`frontend/search.html`](frontend/search.html) | `pages/search.*`, `search-core.js`, `intent-parser.js`, `compare.js` | Tìm kiếm tức thì, lọc 6 nhóm tiêu chí, sắp xếp, phân trang, đồng bộ URL và Trợ lý AI |
| 3 | Chi tiết hội nghị | [`frontend/detail.html`](frontend/detail.html) | `pages/detail.*`, `compare.js` | Timeline Call for Papers (`AoE → UTC+7`), đếm ngược thời gian thực, xuất Google Calendar |
| 4 | Theo dõi hội nghị | [`frontend/tracker.html`](frontend/tracker.html) | `pages/tracker.*`, `compare.js` | Quản lý danh sách hội nghị đã lưu, hiển thị hạn nộp gần nhất và mở bảng so sánh |
| 5 | Hồ sơ nghiên cứu | [`frontend/profile.html`](frontend/profile.html) | `pages/profile.*`, `calendar.js`, `compare.js` | Quản lý thông tin học thuật, chọn 25 lĩnh vực, ảnh đại diện, lịch tháng và hội nghị đã lưu |
| 6 | Về chúng tôi | [`frontend/about.html`](frontend/about.html) | `pages/about.*` | Sứ mệnh, giá trị cốt lõi, nguồn dữ liệu, thành viên, lộ trình và modal đề xuất hội nghị |
| 7 | Liên hệ | [`frontend/contact.html`](frontend/contact.html) | `base.css`, `layout.js` | Biểu mẫu gửi phản hồi/đóng góp hội nghị và thông tin văn phòng đồ án |
| 8 | Đăng nhập | [`frontend/login.html`](frontend/login.html) | `pages/auth.*`, `services/google-auth.js` | Đăng nhập tài khoản nội bộ (SHA-256) hoặc Google Sign-In |
| 9 | Đăng ký | [`frontend/register.html`](frontend/register.html) | `pages/auth.*`, `services/google-auth.js` | Tạo tài khoản mới kèm kiểm tra độ mạnh mật khẩu thời gian thực hoặc Google Sign-In |
| 10 | Báo lỗi 404 | [`frontend/404.html`](frontend/404.html) | `pages/404.css`, `layout.js` | Thông báo trang không tồn tại, tự neo `<base>` trên URL nhiều cấp và quay về trang chủ |

### Kiến trúc tổng thể

- **Chế độ đầy đủ (Full-stack nhẹ):** Frontend giao tiếp với Backend Express ([`backend/server.js`](backend/server.js) hoặc hàm serverless [`api/index.js`](api/index.js) trên Vercel) qua các API `/auth/*` và `/api/*` để xác thực Google ID token, tra cứu hồ sơ học thuật, lưu lĩnh vực theo email và gọi Trợ lý AI Google Gemini.
- **Chế độ tĩnh độc lập (Fallback):** Khi mở trực tiếp frontend không có backend, hệ thống tự fallback sang `localStorage` / `sessionStorage`, dữ liệu JSON tĩnh và bộ phân tích từ khóa phía client ([`frontend/assets/js/components/intent-parser.js`](frontend/assets/js/components/intent-parser.js)).

---

## 4. Tính năng chính

- **Trang chủ & Gợi ý cá nhân hóa ([`frontend/index.html`](frontend/index.html)):**
  - Thanh tìm kiếm nhanh chuyển hướng sang `search.html?q=...` kết hợp hiệu ứng chuyển trang View Transitions.
  - Hero Slider 3 slide (*Cá nhân hóa theo trạng thái đăng nhập & lĩnh vực quan tâm*, *Hội nghị nổi bật*, *Sắp hết hạn UTC+7*) hỗ trợ tự chuyển slide, tạm dừng khi tương tác, điều hướng bàn phím và thao tác vuốt cảm ứng.
  - Trình bày các hàng hội nghị nổi bật theo phân hạng CORE (`A*`, `A`, `B`, `C`) kèm nút lưu theo dõi và chọn so sánh.
- **Tra cứu & Lọc đa tiêu chí ([`frontend/search.html`](frontend/search.html)):**
  - Tìm kiếm tức thì không dấu tiếng Việt, tô sáng từ khóa trùng khớp và gợi ý sửa chính tả bằng khoảng cách **Damerau-Levenshtein**.
  - **6 nhóm bộ lọc accordion:** *Hạn nộp bài* (trạng thái + khoảng ngày từ/đến), *Lĩnh vực nghiên cứu*, *Phạm vi* (*Việt Nam* / *Quốc tế*), *Thời gian diễn ra*, *Hình thức tổ chức* (*Trực tiếp*, *Trực tuyến*, *Kết hợp*, *Chưa rõ*) và *Phân hạng (CORE Rank)*.
  - **10 kiểu sắp xếp** (theo hạn nộp, ngày diễn ra, lệ phí, phân hạng CORE, tên hội nghị), phân trang (`9` hội nghị/trang), ngăn kéo bộ lọc trên thiết bị di động và đồng bộ hai chiều với URL Query Parameters.
- **Chi tiết hội nghị & Quy đổi múi giờ ([`frontend/detail.html`](frontend/detail.html)):**
  - Timeline trượt ngang toàn bộ các mốc Call for Papers tự động quy đổi từ `23:59 AoE (UTC-12)` sang `18:59 ngày D+1 (UTC+7)`, tự động căn giữa mốc kế tiếp.
  - Đồng hồ đếm ngược thời gian thực tới mốc gần nhất, thông tin học thuật (phân hạng CORE/CCF, lĩnh vực, ngày xác minh), thêm mốc hạn nộp vào **Google Calendar** và gợi ý tối đa 3 hội nghị liên quan.
- **Theo dõi & So sánh hội nghị ([`frontend/tracker.html`](frontend/tracker.html)):**
  - Lưu/bỏ lưu hội nghị gắn theo tài khoản đang đăng nhập, hiển thị hạn nộp gần nhất và cảnh báo trạng thái khẩn cấp (`<= 14 ngày`).
  - Thanh nổi chọn tối đa **3** hội nghị lưu qua `sessionStorage` để mở bảng so sánh đối chiếu cạnh nhau ngay trong modal.
- **Hồ sơ nghiên cứu, Ánh xạ học thuật & Lịch cá nhân ([`frontend/profile.html`](frontend/profile.html)):**
  - Trang được bảo vệ bởi **Auth Guard** (chuyển hướng đăng nhập nếu chưa có phiên).
  - Chỉnh sửa thông tin học thuật, cắt vuông & nén ảnh đại diện `200×200px` JPEG bằng Canvas 2D, quản lý **25 lĩnh vực nghiên cứu chuẩn**.
  - Tích hợp modal **tự động quét và ánh xạ lĩnh vực** từ hồ sơ **Google Scholar (SerpApi) / ORCID / Semantic Scholar** hoặc từ mô tả nghiên cứu bằng lời.
  - Lịch tháng 7 cột (`T2–CN`) hợp nhất 3 nguồn sự kiện: hạn nộp `UTC+7`, ngày diễn ra hội nghị đã lưu và mốc Tracker cá nhân, kèm panel chi tiết theo ngày và 5 sự kiện sắp tới.
- **Trợ lý AI ConfGuide (Chatbox trên [`frontend/search.html`](frontend/search.html)):**
  - Hỏi đáp về thông tin hội nghị và hướng dẫn sử dụng website dựa trên dữ liệu thật của ConfGuide (Google Gemini).
  - Tự động áp bộ lọc tìm kiếm lên danh sách bên trái theo yêu cầu tự nhiên; nhận diện văn bản dài (abstract bài báo `>= 180 ký tự` hoặc `>= 25 từ`) để gợi ý tối đa **5** hội nghị phù hợp kèm % phù hợp, lý do và từ khóa.
  - Tự động chuyển về bộ phân tích từ khóa phía client ([`intent-parser.js`](frontend/assets/js/components/intent-parser.js)) khi backend chưa chạy hoặc AI không khả dụng.
- **Tài khoản & Trải nghiệm người dùng:**
  - Đăng ký/đăng nhập cục bộ (băm mật khẩu **SHA-256** bằng Web Crypto API) và **Google Sign-In** (xác thực ID token ở backend); luồng onboarding chọn lĩnh vực cho người dùng mới.
  - **Light / Dark Mode** dùng Design Tokens **OKLCH** tỷ lệ `60:30:10` kèm script chống FOUC; giao diện responsive; hiệu ứng chuyển trang hai nhánh (Cross-Document View Transitions cho `index ↔ search` và WAAPI/CSS cho các trang còn lại); các modal Cài đặt, Trợ giúp FAQ, Báo cáo sự cố, Đề xuất hội nghị và góp ý chân trang.

---

## 5. Công nghệ sử dụng và dữ liệu

| Thành phần | Công nghệ / Thư viện | Vai trò trong dự án |
|---|---|---|
| **Frontend cốt lõi** | HTML5 ngữ nghĩa, CSS3 (`Custom Properties`, `OKLCH`, `Flexbox`, `Grid`, `BEM`), JavaScript ES6+ | Giao diện đa trang **Zero-build** (không dùng framework hay bundler) |
| **Web APIs phía Client** | Web Crypto (`SHA-256`), Canvas 2D, Fetch API, `localStorage` / `sessionStorage`, View Transitions, WAAPI | Băm mật khẩu, nén ảnh đại diện, lưu trữ cục bộ, hiệu ứng chuyển trang |
| **Backend & Serverless** | Node.js `24.x`, Express `^4.21.2`, `cors`, `dotenv`, `google-auth-library`, [`api/index.js`](api/index.js) | API xác thực Google Sign-In, tra cứu học thuật, đồng bộ lĩnh vực, proxy AI và phục vụ Vercel |
| **Tích hợp AI & Học thuật** | Google Gemini (OpenAI-compatible API qua `fetch` thuần), SerpApi, ORCID Public API v3.0, Semantic Scholar Graph API | Chatbox hỏi đáp, gợi ý theo abstract, tự động nhận diện lĩnh vực nghiên cứu |
| **Chất lượng & Bảo mật** | Semantic HTML5 + ARIA (WCAG 2.1 AA), `escapeHtml` / `textContent`, `rateLimit.js`, `jsonStore.js` (ghi nguyên tử) | Chống XSS, bảo vệ giới hạn tần suất API, giấu toàn bộ khóa bí mật ở backend |

### Dữ liệu hệ thống

- **Danh mục hội nghị ([`frontend/data/conference_data.json`](frontend/data/conference_data.json)):** Hiện có **71** hội nghị khoa học CNTT (**33** hội nghị trong nước tại Việt Nam và **38** hội nghị quốc tế), phân loại theo **15** mã chủ đề dữ liệu (`25` lĩnh vực người dùng chuẩn hóa), hình thức tổ chức, lệ phí, phân hạng **CORE** / **CCF** và danh sách các mốc hạn nộp bài.
- **Tài khoản demo:** Dùng nút **Vào chế độ Demo** trên trang Đăng nhập. Tài khoản cục bộ `user1` hoạt động cả khi frontend chạy tĩnh. [auth.js](frontend/assets/js/pages/auth.js)
- **Nội dung giới thiệu ([`frontend/data/about.json`](frontend/data/about.json)):** Cung cấp nội dung bối cảnh, giá trị cốt lõi, nguồn dữ liệu, thành viên và lộ trình cho trang `about.html`.

---

## 6. Cấu trúc thư mục và quy ước

```text
confeguide/
├── frontend/
│   ├── *.html                  # 10 trang: index, search, detail, tracker, profile,
│   │                           # about, contact, login, register, 404
│   ├── assets/
│   │   ├── css/
│   │   │   ├── base/           # base.css (Design tokens, layout chung), transition.css
│   │   │   ├── components/     # calendar.css, compare.css
│   │   │   └── pages/          # Stylesheet riêng của từng trang (index, search, detail, ...)
│   │   ├── js/
│   │   │   ├── core/           # layout.js (Header/Footer, theme, auth guard, modal), page-transition.js
│   │   │   ├── components/     # search-core.js, compare.js, calendar.js, intent-parser.js
│   │   │   ├── services/       # google-auth.js (Google Identity Services & backend)
│   │   │   └── pages/          # Logic riêng từng trang (index, search, detail, tracker, profile, auth, about)
│   │   └── images/             # logo.svg, ben-cang-nha-rong.jpg
│   └── data/                   # conference_data.json, about.json
├── api/
│   └── index.js                # Entrypoint Vercel Serverless chuyển tiếp vào backend/server.js
├── backend/
│   ├── server.js               # Khởi tạo Express app, CORS, rate limit, routes, static & listen
│   ├── config/
│   │   └── env.js              # Đọc và kiểm tra biến môi trường một lần khi khởi động
│   ├── routes/                 # auth.js, fields.js, scholar.js, chat.js, recommend.js
│   ├── services/               # scholar.js, orcid.js, semanticScholar.js, fieldMap.js, fieldsStore.js,
│   │                           # aiClient.js, conferenceCatalog.js, chatAssistant.js, conferenceRecommender.js
│   ├── utils/                  # cache.js, http.js, jsonStore.js, rateLimit.js, errorHandler.js
│   ├── data/                   # Dữ liệu runtime (fields.json, serpapi-usage.json - nằm trong .gitignore)
│   └── .env.example            # Mẫu biến môi trường cho backend
├── .editorconfig               # Quy chuẩn định dạng mã nguồn (UTF-8, 2 spaces)
├── .gitignore                  # Loại trừ node_modules, backend/.env, backend/data/
├── package.json                # Dependencies và script start / dev tại thư mục gốc
├── vercel.json                 # Cấu hình outputDirectory frontend, rewrite API, chặn thư mục nội bộ
└── README.md                   # Tài liệu tổng quan và hướng dẫn đồ án
```

### Quy ước mã nguồn

- **Frontend:** Tên tệp dùng chữ thường `kebab-case` (ngoại lệ `conference_data.json`); mỗi trang tuân theo bộ ba `frontend/<trang>.html` ↔ `frontend/assets/css/pages/<trang>.css` ↔ `frontend/assets/js/pages/<trang>.js` (`contact.html`, `404.html` không tạo tệp JS rỗng; `login.html` và `register.html` dùng chung `auth.*`); CSS đặt tên lớp theo chuẩn **BEM**.
- **Backend:** Dùng `camelCase` cho các module trong `services/` và `utils/` (`fieldMap.js`, `fieldsStore.js`, `semanticScholar.js`, `jsonStore.js`, `rateLimit.js`, `errorHandler.js`); phân lớp rõ `routes` (nhận request, validate input) → `services` (nghiệp vụ) → `utils` (hạ tầng dùng chung).
- **Chú thích:** Viết JSDoc và comment giải thích bằng tiếng Việt nhất quán trong toàn bộ mã nguồn.

---

## 7. Hướng dẫn cài đặt và chạy

### Yêu cầu môi trường

- **Chế độ đầy đủ (Frontend + Backend + AI):** [Node.js](https://nodejs.org/) phiên bản `24.x` trở lên và `npm`.
- **Chế độ tĩnh:** Trình duyệt hiện đại cùng VS Code Live Server hoặc Python 3.

### Bước 1: Tải mã nguồn

```bash
git clone https://github.com/TaiUITK19/confeguide.git
cd confeguide
```

### Bước 2: Chọn một trong hai cách chạy

#### Cách 1: Chạy đầy đủ Frontend + Backend (Khuyến nghị)

1. Cài đặt các gói phụ thuộc từ thư mục gốc:

```bash
npm install
```

2. Tạo tệp `backend/.env` từ [`backend/.env.example`](backend/.env.example) và cấu hình các biến môi trường cần thiết:

| Biến môi trường | Bắt buộc | Mặc định | Ý nghĩa |
|---|---|---|---|
| `PORT` | Không | `3000` | Cổng chạy máy chủ Express cục bộ |
| `FRONTEND_ORIGIN` | Khuyến nghị | *(xem `.env.example`)* | Danh sách origin được phép gọi API qua CORS (ngăn cách bằng dấu phẩy) |
| `GOOGLE_CLIENT_ID` | Có *(nếu bật Google Sign-In)* | *(trống)* | Google OAuth 2.0 Web Client ID (`*.apps.googleusercontent.com`) |
| `SERPAPI_API_KEY` | Không | *(trống)* | Khóa SerpApi tra cứu Google Scholar (cache 24h, giới hạn 250 lượt/tháng) |
| `SERPAPI_STOP_AT` | Không | `245` | Ngưỡng an toàn tự dừng gọi SerpApi trong tháng (`1..250`) |
| `SEMANTIC_SCHOLAR_API_KEY` | Không | *(trống)* | Khóa Semantic Scholar Graph API (mặc định dùng API công khai nếu để trống) |
| `GEMINI_API_KEY` | Có *(nếu bật Trợ lý AI)* | *(trống)* | Khóa Google Gemini lấy miễn phí tại https://aistudio.google.com/apikey |
| `GEMINI_MODEL` | Không | `gemini-3.5-flash,gemini-3.5-flash-lite` | Danh sách model Gemini thử lần lượt khi quá tải hoặc lỗi định dạng |

> **Lưu ý bảo mật:** Tệp `backend/.env` đã được khai báo trong [`.gitignore`](.gitignore). Tuyệt đối không commit hoặc dán khóa API lên mã nguồn hay báo cáo.

3. Khởi chạy máy chủ từ thư mục gốc:

```bash
# Chạy ổn định
npm start

# Hoặc chạy chế độ phát triển (tự khởi động lại khi sửa code)
npm run dev
```

4. Mở trình duyệt truy cập **`http://localhost:3000/`**.

#### Cách 2: Chạy giao diện tĩnh (Không bật backend)

Phù hợp để xem nhanh giao diện; các tính năng lưu hội nghị và hồ sơ tự động fallback sang `localStorage`, còn chatbox chỉ sử dụng bộ lọc từ khóa cục bộ:

- **VS Code Live Server:** Chuột phải vào [`frontend/index.html`](frontend/index.html) → **Open with Live Server** (nên mở thư mục `frontend/` làm workspace gốc để đường dẫn tương đối hoạt động chuẩn xác).
- **Python HTTP Server:**

```bash
python -m http.server 8000 --directory frontend
```

Sau đó mở trình duyệt tại **`http://localhost:8000/`**.

### Triển khai (Deployment)

- **Vercel (Đầy đủ Frontend + Serverless API):** Tệp [`vercel.json`](vercel.json) cấu hình sẵn `outputDirectory: "frontend"`, rewrite `/auth/*`, `/api/*`, `/health` vào [`api/index.js`](api/index.js) (`maxDuration: 60s`) và chặn truy cập thư mục nội bộ. Khi triển khai, thêm các biến môi trường (như `GOOGLE_CLIENT_ID`, `GEMINI_API_KEY`, `SERPAPI_API_KEY`) trong *Project → Settings → Environment Variables* rồi **Redeploy**.
- **Lưu trữ trên Vercel:** Các tệp JSON lưu lĩnh vực và đếm lượt SerpApi nằm trong thư mục tạm của từng phiên bản function. Dữ liệu có thể mất khi phiên bản đó bị tái tạo và không chia sẻ giữa nhiều phiên bản chạy song song. Đồng bộ lâu dài và đếm quota trên toàn bộ triển khai cần kho lưu trữ dùng chung.
- **GitHub Pages / Netlify (Chế độ tĩnh):** Thiết lập thư mục xuất bản (`Publish directory`) là `frontend`.

---

## 8. Tài liệu API Backend và Trợ lý AI

### Tổng quan các Endpoint Backend

> Lưu ý: Các route `/api/*` giới hạn `60 lượt/phút/IP`, `/auth/*` giới hạn `30 lượt/phút/IP` (riêng `/api/chat` và `/api/recommend` có giới hạn chặt hơn để bảo vệ hạn mức AI).

| Nhóm | Method & Endpoint | Mô tả ngắn | Giới hạn |
|---|---|---|---|
| **Hệ thống** | `GET /health` | Kiểm tra trạng thái hoạt động của backend và danh sách CORS origin | 60 lượt/phút |
| **Xác thực** | `GET /api/auth/config` | Trả về `GOOGLE_CLIENT_ID` công khai đã cấu hình | 60 lượt/phút |
| **Xác thực** | `POST /auth/google` | Xác thực Google ID token (`{ credential }`) và trả về `{ name, email, picture }` | 30 lượt/phút |
| **Hồ sơ học thuật** | `GET /api/scholar/status` | Kiểm tra trạng thái SerpApi, ORCID, Semantic Scholar và quota tháng hiện tại | 60 lượt/phút |
| **Hồ sơ học thuật** | `GET /api/scholar/candidates` | Tìm tối đa 5 ứng viên tác giả theo `name`, `email`, `orcid` | 60 lượt/phút |
| **Hồ sơ học thuật** | `GET /api/scholar/profile` | Lấy chi tiết hồ sơ tác giả theo `id` (Google Scholar ID / URL hoặc ORCID) | 60 lượt/phút |
| **Hồ sơ học thuật** | `GET /api/scholar/orcid` | Tra cứu trực tiếp hồ sơ công khai theo `id` ORCID | 60 lượt/phút |
| **Hồ sơ học thuật** | `POST /api/scholar/map-keywords` | Ánh xạ từ khóa, tiểu sử, tiêu đề bài báo sang 25 lĩnh vực chuẩn | 60 lượt/phút |
| **Lĩnh vực** | `GET /api/fields/catalog` | Lấy danh mục 25 lĩnh vực chuẩn trong hệ thống | 60 lượt/phút |
| **Lĩnh vực** | `GET /api/fields?email=...` | Đọc danh sách lĩnh vực đã lưu theo email | 60 lượt/phút |
| **Lĩnh vực** | `PUT /api/fields` | Lưu hoặc cập nhật (`add` / `update` / `remove`) lĩnh vực theo email | 60 lượt/phút |
| **Trợ lý AI** | `POST /api/chat` | Hỏi đáp về hội nghị, cách dùng website và đề xuất bộ lọc tìm kiếm | 10 lượt/phút |
| **Trợ lý AI** | `POST /api/recommend` | Gợi ý tối đa 5 hội nghị phù hợp từ `abstract` (80 – 5.000 ký tự) | 5 lượt/phút |

### Chi tiết Trợ lý AI (Chatbox)

Chatbox nổi ở góc phải trang **Tra cứu** ([`frontend/search.html`](frontend/search.html)). Backend nạp toàn bộ danh mục hội nghị từ [`frontend/data/conference_data.json`](frontend/data/conference_data.json) kèm chỉ dẫn website vào prompt của Google Gemini:

| Người dùng nhập | Trợ lý phản hồi |
|---|---|
| Câu hỏi về hội nghị (hạn nộp, phân hạng, địa điểm, lệ phí, so sánh...) | Câu trả lời kèm liên kết trực tiếp tới trang chi tiết các hội nghị được nhắc tới |
| Yêu cầu tìm hội nghị (VD: *"hội nghị bảo mật quốc tế rank A trở lên"*) | Câu trả lời và **tự động áp bộ lọc** lĩnh vực / phân hạng / phạm vi / hình thức lên danh sách bên trái |
| Câu hỏi cách dùng website (lưu, theo dõi, so sánh, lịch...) | Hướng dẫn chi tiết theo các trang thực tế của ConfGuide |
| Abstract bài báo (văn bản `>= 180 ký tự` hoặc `>= 25 từ`) | Tối đa **5** hội nghị phù hợp nhất kèm % phù hợp, lý do và từ khóa của bài |
| Câu hỏi ngoài phạm vi (không liên quan nghiên cứu / hội nghị / website) | Từ chối lịch sự |

- Trợ lý giữ ngữ cảnh **10** tin nhắn gần nhất trong `sessionStorage` (mất khi đóng tab; nút xóa 🗑 trên thanh tiêu đề để làm mới).
- **Cơ chế chống bịa dữ liệu:** Mô hình chỉ được chọn hội nghị theo số thứ tự trong danh mục đánh số từ `services/conferenceCatalog.js`; backend loại bỏ mọi chỉ số không tồn tại trước khi trả về client.
- **An toàn hiển thị:** Frontend dựng DOM bằng `textContent`, không chèn HTML thô từ phản hồi AI.

```text
search.js (chatbox) ──► POST /api/chat hoặc /api/recommend
                          │  routes/chat.js, routes/recommend.js: kiểm tra input, rate limit
                          ▼
        services/chatAssistant.js / conferenceRecommender.js: dựng prompt
        (hướng dẫn website + danh mục hội nghị đánh số từ services/conferenceCatalog.js)
                          ▼
        services/aiClient.js ──► Google Gemini (JSON mode, budget 55s, tự dự phòng model)
                          ▼
        Kiểm tra JSON: chỉ giữ số thứ tự hội nghị có thật và giá trị bộ lọc hợp lệ
                          ▼
search.js: hiển thị phản hồi an toàn, liên kết chi tiết hội nghị, tự áp bộ lọc
```

#### Kiểm thử nhanh API AI bằng `curl`

```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d "{\"messages\":[{\"role\":\"user\",\"content\":\"Hội nghị nào sắp hết hạn nộp bài?\"}]}"
```

#### Mã lỗi và khắc phục sự cố thường gặp

| Thông báo / Mã lỗi | Nguyên nhân & Cách xử lý |
|---|---|
| *Không kết nối được tới máy chủ ConfGuide* | Backend chưa chạy. Mở terminal ở thư mục gốc và chạy `npm start` (nếu dùng Live Server cổng 5500, backend vẫn cần chạy ở cổng 3000). |
| `AI_NOT_CONFIGURED` (503) | Chưa cấu hình hoặc sai `GEMINI_API_KEY` trong `backend/.env` (hoặc Vercel Environment Variables), cần khởi động lại / Redeploy. |
| `AI_RATE_LIMITED` (429) / `RATE_LIMIT_EXCEEDED` (429) | Chạm hạn mức gọi API miễn phí hoặc vượt quá 10 câu hỏi/phút (5 abstract/phút); đợi ít phút rồi thử lại. |
| `AI_TIMEOUT` (504) / `AI_BAD_RESPONSE` (502) | Mô hình AI phản hồi quá 55 giây hoặc trả sai cấu trúc JSON ở mọi lần thử; gửi lại yêu cầu hoặc điều chỉnh `GEMINI_MODEL`. |

---

## 9. Định hướng phát triển

- Đồng bộ dữ liệu người dùng, danh sách theo dõi và tiến độ bài báo lên cơ sở dữ liệu phía máy chủ thay cho lưu trữ cục bộ trình duyệt.
- Mở rộng Trợ lý AI xuyên suốt các trang và cá nhân hóa gợi ý theo lĩnh vực nghiên cứu đã lưu của tài khoản.
- Đồng bộ tự động các mốc hạn nộp sang Google Calendar / Outlook Calendar và gửi thông báo nhắc hạn qua email hoặc thông báo đẩy.
- Nâng cấp giao diện theo phong cách Liquid Glass (hiệu ứng kính lỏng hiện đại).

---

## 10. Lời cảm ơn và nguồn dữ liệu

Nhóm 8 xin chân thành cảm ơn **ThS. Võ Tấn Khoa** (Khoa Khoa học và Kỹ thuật Thông tin – Trường Đại học Công nghệ Thông tin, ĐHQG-HCM) đã tận tình hướng dẫn, góp ý về chuyên môn và quy chuẩn kỹ thuật trong suốt quá trình thực hiện đồ án môn **Internet và Công nghệ Web (IE104)**.

Dữ liệu học thuật trong dự án được tham khảo và tổng hợp từ:
- **CORE Rankings** (Computing Research & Education)
- **DBLP** Computer Science Bibliography
- **WikiCFP** (Call for Papers)
- **Scopus** (Elsevier)
- Website chính thức của từng hội nghị khoa học
