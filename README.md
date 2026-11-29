# ConfGuide

> *Find the Right Place for Your Research*

**ConfGuide** là nền tảng hỗ trợ khám phá, tra cứu, khuyến nghị, đối chiếu phân hạng học thuật và theo dõi hạn nộp bài của các hội nghị khoa học thuộc lĩnh vực **Công nghệ thông tin** trong nước và quốc tế. Đây là đồ án môn **Internet và Công nghệ Web (IE104)** tại **Trường Đại học Công nghệ Thông tin – ĐHQG TP.HCM (UIT)**.

Hệ thống được phát triển theo kiến trúc web thuần phía Client (**HTML5, CSS3, JavaScript ES6+**), không sử dụng framework hay bundler cho Frontend. Backend sử dụng **Node.js và Express**, phục vụ xác thực Google Sign-In, tra cứu hồ sơ nghiên cứu công khai thông qua SerpApi Google Scholar, ORCID và Semantic Scholar, đồng bộ lĩnh vực nghiên cứu theo email và tích hợp Trợ lý AI sử dụng Google Gemini. Frontend cũng có cơ chế fallback bằng `localStorage` và `sessionStorage` để hỗ trợ chạy ở chế độ tĩnh.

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

- **Đề tài:** Xây dựng website tra cứu hội nghị khoa học Công nghệ thông tin tại Việt Nam *(mở rộng dữ liệu thêm các hội nghị quốc tế uy tín)*.
- **Môn học:** IE104 – Internet và Công nghệ Web.
- **Đơn vị đào tạo:** Trường Đại học Công nghệ Thông tin – ĐHQG TP.HCM (UIT).
- **Giảng viên hướng dẫn:** ThS. Võ Tấn Khoa (Khoa Khoa học và Kỹ thuật Thông tin).
- **Nhóm thực hiện:** Nhóm 8.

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
| Website triển khai | https://confeguide.vercel.app |
| Thiết kế Wireframe (Figma) | https://www.figma.com/design/a2ZLyVXPvP5sXTakX8wpsz/PH%C3%81C-TH%E1%BA%A2O-WEBSITE--WIREFRAME-?node-id=0-1&p=f&t=dSkuelfiHBfnbRG9-0 |
| Thiết kế Mockup (Figma) | https://www.figma.com/design/xlKRpfoX2h1dAG6VTCYkUG/CHI-TI%E1%BA%BET-WEBSITE--MOCKUP-?node-id=0-1&p=f&t=bGOGpP2EWcuceVl5-0 |

---

## 2. Đặt vấn đề và mục tiêu

### Bài toán thực tế

Sinh viên, học viên cao học, giảng viên và người làm nghiên cứu trong lĩnh vực Công nghệ thông tin thường gặp ba khó khăn chính khi tìm kiếm diễn đàn công bố công trình khoa học:

- **Thông tin phân tán:** Thông báo mời nộp bài (*Call for Papers*) của các hội nghị trong nước và quốc tế nằm rải rác trên nhiều website của ban tổ chức và các diễn đàn khác nhau, gây tốn thời gian tổng hợp và đối chiếu.
- **Khó đối chiếu phân hạng:** Các thước đo chất lượng học thuật như CORE (`A*`, `A`, `B`, `C`), CCF hay Scopus chưa được quy tụ và hiển thị thống nhất theo từng tiểu ngành Công nghệ thông tin.
- **Nhầm lẫn múi giờ hạn nộp:** Hạn nộp bài thường được công bố theo chuẩn quốc tế *Anywhere on Earth* (`AoE`, `UTC-12`) hoặc giờ địa phương, dễ gây sai lệch khi tính sang giờ Việt Nam (`UTC+7`).

### Mục tiêu và đối tượng sử dụng

- **Mục tiêu:** Tập trung và chuẩn hóa thông tin học thuật, tự động quy đổi các mốc hạn nộp bài từ `AoE` sang `UTC+7` trên một nền tảng thống nhất; hỗ trợ tìm kiếm nhanh, lọc đa tiêu chí, so sánh trực quan, lưu theo dõi tiến độ và gợi ý hội nghị phù hợp bằng AI.
- **Đối tượng sử dụng:** Sinh viên, học viên cao học, nghiên cứu sinh, giảng viên và các nhóm nghiên cứu thuộc lĩnh vực Công nghệ thông tin.

---

## 3. Sitemap và kiến trúc hệ thống


### Sơ đồ điều hướng (Sitemap)

```mermaid
flowchart LR
    subgraph FE["Frontend — các trang HTML trong frontend/"]
        HEADER["Header / menu dùng chung"]
        FOOTER["Footer dùng chung"]
        HOME["Trang chủ<br/>index.html"]
        SEARCH["Tra cứu + Trợ lý AI<br/>search.html"]
        DETAIL["Chi tiết hội nghị<br/>detail.html?id=..."]
        TRACKER["Theo dõi hội nghị<br/>tracker.html"]
        PROFILE["Hồ sơ + lịch nghiên cứu<br/>profile.html"]
        ABOUT["Giới thiệu<br/>about.html"]
        CONTACT["Liên hệ / đóng góp<br/>contact.html"]
        LOGIN["Đăng nhập<br/>login.html"]
        REGISTER["Đăng ký<br/>register.html"]
        UNKNOWN["URL không khớp route"]
        NOTFOUND["Trang không tìm thấy<br/>404.html"]

        HEADER --> HOME
        HEADER --> SEARCH
        HEADER --> TRACKER
        HEADER --> ABOUT
        HEADER -. "Menu tài khoản" .-> PROFILE
        HEADER -. "Khách" .-> LOGIN
        HEADER -. "Khách" .-> REGISTER
        UNKNOWN --> NOTFOUND
        FOOTER --> CONTACT
        FOOTER --> HOME
        FOOTER --> SEARCH
        FOOTER --> TRACKER
        FOOTER --> ABOUT
        HOME -- "Tìm kiếm" --> SEARCH
        HOME -- "Chọn hội nghị" --> DETAIL
        SEARCH -- "Mở kết quả" --> DETAIL
        TRACKER -- "Mở hội nghị / tìm thêm" --> DETAIL
        TRACKER --> SEARCH
        DETAIL -- "Lưu theo dõi" --> TRACKER
        PROFILE -- "Mở hội nghị trong lịch" --> DETAIL
        LOGIN <-->|"Chuyển đổi"| REGISTER
        LOGIN -- "Đăng nhập thành công / redirect" --> PROFILE
        REGISTER --> LOGIN
        PROFILE -. "Chưa đăng nhập: Auth Guard" .-> LOGIN
    end

    subgraph API["Backend — Express routes (backend/routes/)"]
        HEALTH["GET /health"]
        HEALTHRESPONSE["Trạng thái backend"]
        AUTHAPI["/auth/google<br/>/api/auth/config"]
        SCHOLAR["/api/scholar/*<br/>status, candidates, profile, ORCID, map-keywords"]
        FIELDS["/api/fields/*<br/>catalog, đọc / cập nhật lĩnh vực"]
        CHAT["POST /api/chat"]
        RECOMMEND["POST /api/recommend"]
        SERVICES["Backend services<br/>xác thực · hồ sơ học thuật · AI"]
        HEALTH --> HEALTHRESPONSE
        AUTHAPI --> SERVICES
        SCHOLAR --> SERVICES
        FIELDS --> SERVICES
        CHAT --> SERVICES
        RECOMMEND --> SERVICES
    end

    subgraph EXT["Dịch vụ bên ngoài"]
        GOOGLE["Google Identity Services"]
        ACADEMIC["SerpApi · ORCID · Semantic Scholar"]
        GEMINI["Google Gemini"]
    end

    LOGIN --> AUTHAPI
    REGISTER --> AUTHAPI
    PROFILE --> SCHOLAR
    PROFILE --> FIELDS
    SEARCH --> CHAT
    SEARCH --> RECOMMEND
    SERVICES --> GOOGLE
    SERVICES --> ACADEMIC
    SERVICES --> GEMINI

    FALLBACK["Fallback khi API không khả dụng<br/>JSON tĩnh + localStorage / sessionStorage"]
    HOME -.-> FALLBACK
    SEARCH -.-> FALLBACK
    TRACKER -.-> FALLBACK
    PROFILE -.-> FALLBACK
```

Frontend là phần giao diện người dùng; Backend cung cấp API, không phải các trang điều hướng. Khi triển khai Vercel, `api/index.js` chuyển request API tới Express ở `backend/server.js`. Khi chạy cục bộ, có thể dùng Backend để phục vụ frontend và các API; một số chức năng vẫn có fallback dữ liệu tĩnh và lưu trữ trên trình duyệt.

### Danh sách các trang của website

| STT | Trang | Tệp HTML | CSS / JS chính | Mục đích |
|---:|---|---|---|---|
| 1 | Trang chủ | [`frontend/index.html`](frontend/index.html) | `pages/index.*`, `search-core.js`, `compare.js` | Giới thiệu nền tảng, tìm kiếm nhanh, Hero Slider và các hội nghị nổi bật. |
| 2 | Tra cứu & Lọc | [`frontend/search.html`](frontend/search.html) | `pages/search.*`, `search-core.js`, `intent-parser.js`, `intent-chat.js`, `compare.js` | Tìm kiếm hội nghị, lọc đa tiêu chí, sắp xếp, phân trang, đồng bộ URL và Trợ lý AI. |
| 3 | Chi tiết hội nghị | [`frontend/detail.html`](frontend/detail.html) | `pages/detail.*`, `compare.js` | Hiển thị thông tin hội nghị, Timeline Call for Papers, quy đổi AoE sang UTC+7 và thêm lịch Google Calendar. |
| 4 | Theo dõi hội nghị | [`frontend/tracker.html`](frontend/tracker.html) | `pages/tracker.*`, `compare.js` | Quản lý danh sách hội nghị đã lưu, hiển thị hạn nộp gần nhất và hỗ trợ so sánh. |
| 5 | Hồ sơ nghiên cứu | [`frontend/profile.html`](frontend/profile.html) | `pages/profile.*`, `calendar.js`, `compare.js` | Quản lý thông tin cá nhân, lĩnh vực nghiên cứu, ảnh đại diện, hồ sơ học thuật và lịch cá nhân. |
| 6 | Về chúng tôi | [`frontend/about.html`](frontend/about.html) | `pages/about.*` | Giới thiệu sứ mệnh, giá trị cốt lõi, nguồn dữ liệu, thành viên và lộ trình dự án. |
| 7 | Liên hệ | [`frontend/contact.html`](frontend/contact.html) | `base.css`, `layout.js` | Biểu mẫu gửi phản hồi, đóng góp thông tin hội nghị và thông tin liên hệ. |
| 8 | Đăng nhập | [`frontend/login.html`](frontend/login.html) | `pages/auth.*`, `services/google-auth.js` | Đăng nhập tài khoản cục bộ hoặc sử dụng Google Sign-In. |
| 9 | Đăng ký | [`frontend/register.html`](frontend/register.html) | `pages/auth.*`, `services/google-auth.js` | Tạo tài khoản mới, kiểm tra thông tin và độ mạnh mật khẩu hoặc sử dụng Google Sign-In. |
| 10 | Báo lỗi 404 | [`frontend/404.html`](frontend/404.html) | `pages/404.css`, `layout.js` | Thông báo khi người dùng truy cập trang không tồn tại và hỗ trợ quay về trang chủ. |

### Kiến trúc tổng thể

Hệ thống được tổ chức theo mô hình Client–Server, hỗ trợ hai chế độ hoạt động:

- **Chế độ đầy đủ (Full-stack nhẹ):** Frontend giao tiếp với Backend Express thông qua các API `/auth/*` và `/api/*`. Backend xử lý xác thực Google ID token, tra cứu hồ sơ học thuật, đồng bộ lĩnh vực nghiên cứu theo email và gọi Trợ lý AI Google Gemini. Khi triển khai trên Vercel, các yêu cầu API được chuyển tiếp qua Serverless Function tại [`api/index.js`](api/index.js).

- **Chế độ tĩnh độc lập (Fallback):** Khi chạy Frontend mà không có Backend, hệ thống sử dụng dữ liệu JSON tĩnh, `localStorage`, `sessionStorage` và bộ phân tích từ khóa phía Client tại [`intent-parser.js`](frontend/assets/js/components/intent-parser.js) để duy trì một số chức năng cơ bản. Các chức năng phụ thuộc xác thực Backend, dịch vụ học thuật hoặc AI sẽ bị giới hạn.

### Mô hình hoạt động

```text
                         NGƯỜI DÙNG
                              |
                              v
                     FRONTEND (CLIENT)
                    HTML5 / CSS3 / JS
                              |
                       Fetch API
                              |
                              v
                     BACKEND (SERVER)
                       Node.js / Express
                              |
             +----------------+----------------+
             |                |                |
             v                v                v
         Auth API         Scholar API         AI API
             |                |                |
             v                v                v
       Google Identity    SerpApi / ORCID    Google Gemini
                          Semantic Scholar
             |
             v
       Xác thực và đồng bộ
       lĩnh vực nghiên cứu
                              |
                              v
                       JSON RESPONSE
                              |
                              v
                       FRONTEND HIỂN THỊ
```

---

## 4. Tính năng chính

- **Trang chủ & Gợi ý cá nhân hóa ([`frontend/index.html`](frontend/index.html)):**
  - Cung cấp thanh tìm kiếm nhanh và chuyển hướng đến trang Tra cứu với từ khóa được truyền qua URL.
  - Hero Slider trình bày các nội dung giới thiệu, hội nghị nổi bật và hội nghị sắp đến hạn.
  - Hiển thị các nhóm hội nghị theo phân hạng CORE khi dữ liệu phân hạng có sẵn.
  - Hỗ trợ thao tác lưu theo dõi và lựa chọn hội nghị để so sánh.

- **Tra cứu & Lọc đa tiêu chí ([`frontend/search.html`](frontend/search.html)):**
  - Tìm kiếm hội nghị theo từ khóa, hỗ trợ chuẩn hóa văn bản tiếng Việt và tìm kiếm không dấu.
  - Sử dụng cơ chế khớp mờ dựa trên khoảng cách **Damerau-Levenshtein** để hỗ trợ xử lý từ khóa gần đúng.
  - Hỗ trợ các nhóm bộ lọc theo hạn nộp bài, thời gian diễn ra, lĩnh vực nghiên cứu, phạm vi, hình thức tổ chức và phân hạng CORE.
  - Hỗ trợ sắp xếp theo hạn nộp, ngày diễn ra, lệ phí, phân hạng CORE và tên hội nghị.
  - Phân trang kết quả với `9` hội nghị mỗi trang.
  - Đồng bộ trạng thái tìm kiếm và bộ lọc với URL Query Parameters.
  - Hỗ trợ ngăn kéo bộ lọc trên thiết bị di động và các thao tác tương tác trên danh sách kết quả.

- **Chi tiết hội nghị & Quy đổi múi giờ ([`frontend/detail.html`](frontend/detail.html)):**
  - Hiển thị thông tin hội nghị dựa trên dữ liệu trong `conference_data.json`.
  - Trình bày các mốc Call for Papers trên Timeline.
  - Tự động quy đổi hạn nộp theo chuẩn `23:59 AoE (UTC-12)` sang giờ Việt Nam `UTC+7`.
  - Hiển thị đồng hồ đếm ngược thời gian thực đến mốc hạn nộp tiếp theo.
  - Cung cấp thông tin học thuật như phân hạng, lĩnh vực nghiên cứu và ngày xác minh khi dữ liệu có sẵn.
  - Hỗ trợ thêm mốc thời gian vào Google Calendar.
  - Hiển thị các hội nghị liên quan để người dùng tiếp tục khám phá.

- **Theo dõi & So sánh hội nghị ([`frontend/tracker.html`](frontend/tracker.html)):**
  - Lưu và bỏ lưu hội nghị vào danh sách theo dõi cá nhân.
  - Hiển thị hạn nộp gần nhất, số ngày còn lại và trạng thái hạn nộp.
  - Đánh dấu trạng thái khẩn cấp khi hạn nộp còn không quá `14 ngày`.
  - Hỗ trợ xóa hội nghị khỏi danh sách theo dõi.
  - Cho phép chọn tối đa `3` hội nghị để so sánh.
  - Danh sách hội nghị được chọn để so sánh được lưu tạm bằng `sessionStorage`.

- **So sánh hội nghị ([`frontend/assets/js/components/compare.js`](frontend/assets/js/components/compare.js)):**
  - Cung cấp thanh nổi hiển thị các hội nghị đang được lựa chọn.
  - Hỗ trợ lựa chọn tối đa `3` hội nghị.
  - Hiển thị bảng đối chiếu trong Modal.
  - Các tiêu chí đối chiếu hiện tại gồm phân hạng CORE, lĩnh vực nghiên cứu, hạn nộp toàn văn, số ngày còn lại, ngày tổ chức, hình thức/địa điểm và lệ phí ước tính.
  - Hỗ trợ thêm, bỏ chọn và xóa các hội nghị khỏi danh sách so sánh.

- **Hồ sơ nghiên cứu, Ánh xạ học thuật & Lịch cá nhân ([`frontend/profile.html`](frontend/profile.html)):**
  - Trang được bảo vệ bởi Auth Guard, chuyển hướng đến trang Đăng nhập khi người dùng chưa có phiên.
  - Cho phép chỉnh sửa thông tin cá nhân và thông tin học thuật.
  - Hỗ trợ xử lý ảnh đại diện bằng Canvas 2D.
  - Quản lý danh sách lĩnh vực nghiên cứu chuẩn của hệ thống.
  - Tích hợp tra cứu hồ sơ Google Scholar thông qua SerpApi, ORCID và Semantic Scholar.
  - Hỗ trợ ánh xạ từ khóa, tiểu sử, thông tin nghiên cứu và tiêu đề bài báo sang các lĩnh vực chuẩn.
  - Cung cấp lịch cá nhân để theo dõi các mốc hạn nộp và thông tin hội nghị.

- **Trợ lý AI ConfGuide (Chatbox trên [`frontend/search.html`](frontend/search.html)):**
  - Hỗ trợ hỏi đáp về thông tin hội nghị và cách sử dụng website.
  - Tiếp nhận yêu cầu tìm kiếm bằng ngôn ngữ tự nhiên.
  - Hỗ trợ đề xuất hội nghị dựa trên nội dung abstract bài báo.
  - Kết hợp dữ liệu hội nghị của ConfGuide với Google Gemini để xử lý yêu cầu.
  - Hỗ trợ áp dụng các bộ lọc tìm kiếm theo yêu cầu tự nhiên khi Backend và AI khả dụng.
  - Tự động chuyển sang bộ phân tích từ khóa phía Client (`intent-parser.js`) khi Backend hoặc dịch vụ AI không khả dụng.

- **Tài khoản & Trải nghiệm người dùng:**
  - Hỗ trợ đăng ký và đăng nhập tài khoản cục bộ.
  - Mật khẩu cục bộ được xử lý bằng Web Crypto API với thuật toán SHA-256 khi môi trường hỗ trợ.
  - Tích hợp Google Sign-In và xác thực Google ID token tại Backend.
  - Hỗ trợ quy trình onboarding để người dùng mới lựa chọn lĩnh vực nghiên cứu.
  - Cung cấp Light Mode và Dark Mode.
  - Giao diện responsive cho nhiều kích thước màn hình.
  - Hỗ trợ hiệu ứng chuyển trang, modal Cài đặt, Trợ giúp, Báo cáo sự cố và các thành phần giao diện dùng chung.

---

## 5. Công nghệ sử dụng và dữ liệu

| Thành phần | Công nghệ / Thư viện | Vai trò trong dự án |
|---|---|---|
| **Frontend cốt lõi** | HTML5, CSS3 (`Custom Properties`, `OKLCH`, `Flexbox`, `Grid`, `BEM`), JavaScript ES6+ | Xây dựng giao diện đa trang theo mô hình Zero-build, không sử dụng framework hay bundler. |
| **Web APIs phía Client** | Web Crypto API, Canvas 2D, Fetch API, `localStorage`, `sessionStorage`, View Transitions, WAAPI | Xử lý mật khẩu cục bộ, ảnh đại diện, giao tiếp API, lưu trạng thái trình duyệt và hiệu ứng chuyển trang. |
| **Backend & Serverless** | Node.js `24.x`, Express `^4.21.2`, `cors`, `dotenv`, `google-auth-library` | Xây dựng REST API, xử lý xác thực Google, tra cứu học thuật, đồng bộ lĩnh vực và tích hợp AI. |
| **Tích hợp xác thực** | Google Identity Services, Google OAuth 2.0, `google-auth-library` | Cung cấp chức năng đăng nhập Google và xác minh Google ID token ở phía máy chủ. |
| **Tích hợp AI & Học thuật** | Google Gemini, SerpApi, ORCID Public API, Semantic Scholar Graph API | Hỗ trợ hỏi đáp, đề xuất hội nghị, tra cứu hồ sơ tác giả và ánh xạ lĩnh vực nghiên cứu. |
| **Lưu trữ dữ liệu** | JSON, `localStorage`, `sessionStorage` | Lưu trữ danh mục hội nghị, cấu hình và một số dữ liệu trạng thái phía trình duyệt. |
| **Triển khai** | Vercel Serverless Functions | Phục vụ Frontend tĩnh và Backend API trên môi trường Vercel. |
| **Chất lượng & Bảo mật** | `escapeHtml`, `textContent`, `rateLimit.js`, `jsonStore.js`, session token | Hạn chế rủi ro chèn nội dung không an toàn, giới hạn tần suất API và bảo vệ chức năng đồng bộ lĩnh vực theo email. |

### Dữ liệu hệ thống

- **Danh mục hội nghị ([`frontend/data/conference_data.json`](frontend/data/conference_data.json)):** Hiện có **71** hội nghị khoa học CNTT, gồm **33** hội nghị tại Việt Nam và **38** hội nghị quốc tế. Dữ liệu gồm tên, website chính thức, địa điểm, thời gian, chủ đề, hình thức tổ chức, lệ phí, phân hạng **CORE** / **CCF** và các mốc hạn nộp bài; 15 mã chủ đề dữ liệu được ánh xạ sang 25 lĩnh vực nghiên cứu chuẩn.
- **Nội dung giới thiệu ([`frontend/data/about.json`](frontend/data/about.json)):** Cung cấp nội dung bối cảnh, giá trị cốt lõi, nguồn dữ liệu, thành viên và lộ trình cho trang `about.html`.

- **Dữ liệu lĩnh vực nghiên cứu:** Danh mục lĩnh vực chuẩn được định nghĩa và quản lý ở Backend, phục vụ chức năng lựa chọn, tra cứu và ánh xạ lĩnh vực nghiên cứu.

- **Dữ liệu runtime Backend:** Một số thông tin đồng bộ lĩnh vực và thống kê sử dụng dịch vụ được lưu trong `backend/data/`. Các dữ liệu runtime này không được xem là cơ sở dữ liệu bền vững khi triển khai Serverless.

- **Dữ liệu bên ngoài:** Hồ sơ học thuật được truy xuất từ SerpApi Google Scholar, ORCID Public API và Semantic Scholar Graph API tùy theo khả năng truy cập của từng dịch vụ.

---

## 6. Cấu trúc thư mục và quy ước

```text
confeguide/
├── frontend/
│   ├── index.html
│   ├── search.html
│   ├── detail.html
│   ├── tracker.html
│   ├── profile.html
│   ├── about.html
│   ├── contact.html
│   ├── login.html
│   ├── register.html
│   ├── 404.html
│   │
│   ├── assets/
│   │   ├── css/
│   │   │   ├── base/
│   │   │   │   ├── base.css
│   │   │   │   └── transition.css
│   │   │   ├── components/
│   │   │   │   ├── calendar.css
│   │   │   │   └── compare.css
│   │   │   └── pages/
│   │   │       └── Stylesheet riêng của từng trang
│   │   │
│   │   ├── js/
│   │   │   ├── core/
│   │   │   │   ├── shared.js
│   │   │   │   ├── layout.js
│   │   │   │   ├── page-transition.js
│   │   │   │   └── conference-fallback.js
│   │   │   ├── components/
│   │   │   │   ├── search-core.js
│   │   │   │   ├── compare.js
│   │   │   │   ├── calendar.js
│   │   │   │   ├── intent-parser.js
│   │   │   │   └── intent-chat.js
│   │   │   ├── services/
│   │   │   │   └── google-auth.js
│   │   │   └── pages/
│   │   │       └── Logic riêng từng trang
│   │   │
│   │   └── images/
│   │       ├── logo.svg
│   │       └── Các hình ảnh giao diện
│   │
│   └── data/
│       ├── conference_data.json
│       └── about.json
│
├── api/
│   └── index.js
│
├── backend/
│   ├── server.js
│   ├── config/
│   │   └── env.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── fields.js
│   │   ├── scholar.js
│   │   ├── chat.js
│   │   └── recommend.js
│   ├── services/
│   │   ├── scholar.js
│   │   ├── orcid.js
│   │   ├── semanticScholar.js
│   │   ├── fieldMap.js
│   │   ├── fieldsStore.js
│   │   ├── aiClient.js
│   │   ├── conferenceCatalog.js
│   │   ├── chatAssistant.js
│   │   └── conferenceRecommender.js
│   ├── utils/
│   │   ├── cache.js
│   │   ├── http.js
│   │   ├── jsonStore.js
│   │   ├── rateLimit.js
│   │   ├── errorHandler.js
│   │   └── sessionToken.js
│   ├── data/
│   │   └── Dữ liệu runtime (được loại trừ khỏi Git)
│   └── .env.example
│
├── .editorconfig
├── .gitignore
├── package.json
├── package-lock.json
├── vercel.json
└── README.md
```

### Quy ước mã nguồn

- **Frontend:** Tên tệp sử dụng chữ thường `kebab-case` (ngoại lệ `conference_data.json`). Các trang được tổ chức theo cấu trúc `frontend/<trang>.html`, stylesheet trong `frontend/assets/css/pages/` và JavaScript trong `frontend/assets/js/pages/`. Những trang dùng chung logic sẽ tái sử dụng module tương ứng; `login.html` và `register.html` sử dụng chung `auth.*`. CSS đặt tên lớp theo quy ước **BEM**.

- **Backend:** Sử dụng `camelCase` cho các module trong `services/` và `utils/` như `fieldMap.js`, `fieldsStore.js`, `semanticScholar.js`, `jsonStore.js`, `rateLimit.js` và `errorHandler.js`. Phân lớp rõ ràng: `routes` tiếp nhận request và kiểm tra dữ liệu đầu vào → `services` xử lý nghiệp vụ → `utils` cung cấp các tiện ích hạ tầng dùng chung.

- **Cấu hình:** Các biến môi trường được quản lý tập trung trong `backend/config/env.js`. Khóa API và thông tin bí mật không được ghi trực tiếp vào mã nguồn.

- **Chú thích:** Sử dụng JSDoc và comment tiếng Việt để giải thích các hàm, module và logic nghiệp vụ quan trọng.

---

## 7. Hướng dẫn cài đặt và chạy

### Yêu cầu môi trường

- **Chế độ đầy đủ (Frontend + Backend + AI):** [Node.js](https://nodejs.org/) phiên bản `24.x` và `npm`.
- **Chế độ tĩnh:** Trình duyệt hiện đại, VS Code Live Server hoặc Python 3.
- **Quản lý mã nguồn:** Git.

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
| `PORT` | Không | `3000` | Cổng chạy máy chủ Express cục bộ. |
| `FRONTEND_ORIGIN` | Khuyến nghị | *(xem `.env.example`)* | Danh sách origin được phép gọi API qua CORS, phân cách bằng dấu phẩy. |
| `GOOGLE_CLIENT_ID` | Có nếu bật Google Sign-In | *(trống)* | Google OAuth 2.0 Web Client ID (`*.apps.googleusercontent.com`). |
| `AUTH_SESSION_SECRET` | Không | *(trống)* | Khóa bí mật dùng để ký và xác minh token phiên phục vụ đồng bộ lĩnh vực theo email. |
| `SERPAPI_API_KEY` | Không | *(trống)* | Khóa SerpApi để tra cứu Google Scholar. |
| `SERPAPI_STOP_AT` | Không | `245` | Ngưỡng an toàn để dừng gọi SerpApi trong tháng (`1..250`). |
| `SEMANTIC_SCHOLAR_API_KEY` | Không | *(trống)* | Khóa Semantic Scholar Graph API; có thể sử dụng luồng API công khai khi không cấu hình. |
| `GEMINI_API_KEY` | Có nếu bật Trợ lý AI | *(trống)* | Khóa Google Gemini, lấy tại https://aistudio.google.com/apikey. |
| `GEMINI_MODEL` | Không | `gemini-3.5-flash,gemini-3.5-flash-lite` | Danh sách model Gemini được thử lần lượt khi model trước quá tải hoặc gặp lỗi. |

> **Lưu ý:** `AUTH_SESSION_SECRET` là biến tùy chọn được Backend đọc trong cấu hình. Nếu không cấu hình, chức năng đồng bộ lĩnh vực theo email sẽ bị tắt. Biến này cần được thiết lập bằng một chuỗi bí mật đủ mạnh nếu muốn bật chức năng đó.

> **Lưu ý bảo mật:** Tệp `backend/.env` cần được giữ riêng trên máy cá nhân và không được commit lên GitHub. Không chia sẻ API Key hoặc khóa bí mật trong mã nguồn, ảnh chụp màn hình hay báo cáo công khai.

3. Khởi chạy máy chủ từ thư mục gốc:

```bash
# Chạy ổn định
npm start

# Hoặc chạy chế độ phát triển
# Tự động khởi động lại khi có thay đổi mã nguồn
npm run dev
```

4. Mở trình duyệt và truy cập:

```text
http://localhost:3000/
```

Backend Express sẽ phục vụ các trang Frontend tĩnh và xử lý các API tương ứng.

#### Cách 2: Chạy giao diện tĩnh (Không bật Backend)

Phù hợp để xem nhanh giao diện. Một số chức năng có thể sử dụng dữ liệu JSON và cơ chế lưu trữ cục bộ; những chức năng cần xác thực Backend, tra cứu học thuật hoặc Google Gemini sẽ bị giới hạn.

- **VS Code Live Server:** Mở thư mục `frontend/`, sau đó chuột phải vào [`frontend/index.html`](frontend/index.html) → **Open with Live Server**.

- **Python HTTP Server:**

```bash
python -m http.server 8000 --directory frontend
```

Sau đó mở trình duyệt tại:

```text
http://localhost:8000/
```

### Triển khai (Deployment)

- **Vercel (Frontend + Serverless API):** Tệp [`vercel.json`](vercel.json) đã cấu hình `outputDirectory: "frontend"`, Serverless Function tại `api/index.js`, các rewrite cho `/auth/*`, `/api/*` và `/health`, cùng thời gian thực thi tối đa `60` giây.

- **Cấu hình môi trường trên Vercel:** Truy cập *Project → Settings → Environment Variables* để thêm các biến cần thiết như `GOOGLE_CLIENT_ID`, `GEMINI_API_KEY`, `SERPAPI_API_KEY`, `SEMANTIC_SCHOLAR_API_KEY`, `AUTH_SESSION_SECRET` và `FRONTEND_ORIGIN`. Sau khi cập nhật biến môi trường, cần Redeploy để áp dụng.

- **Lưu trữ trên Vercel:** Các tệp JSON runtime trong `backend/data/` được ghi vào môi trường thực thi của Serverless Function. Dữ liệu có thể không được duy trì lâu dài và không tự động đồng bộ giữa các phiên bản function chạy song song. Vì vậy, không nên xem JSON runtime là cơ sở dữ liệu bền vững cho hệ thống vận hành thực tế.

- **Các nền tảng lưu trữ tĩnh:** Có thể triển khai riêng thư mục `frontend/` trên các dịch vụ như GitHub Pages hoặc Netlify để xem giao diện. Những chức năng cần Backend hoặc API Key sẽ không hoạt động đầy đủ nếu không triển khai Backend tương ứng.

---

## 8. Tài liệu API Backend và Trợ lý AI

### Tổng quan các Endpoint Backend

> Các API được giới hạn tần suất theo địa chỉ IP để hạn chế việc gửi yêu cầu quá mức. Giới hạn được áp dụng theo từng middleware và có thể khác nhau giữa các nhóm API.

| Nhóm | Method & Endpoint | Mô tả ngắn | Giới hạn |
|---|---|---|---|
| **Hệ thống** | `GET /health` | Kiểm tra trạng thái hoạt động của Backend. | Không áp dụng giới hạn `/api` |
| **Xác thực** | `GET /api/auth/config` | Trả về Google Client ID công khai đã cấu hình. | 60 lượt/phút |
| **Xác thực** | `POST /auth/google` | Xác thực Google ID token (`{ credential }`) và trả về thông tin người dùng. | 30 lượt/phút |
| **Hồ sơ học thuật** | `GET /api/scholar/status` | Kiểm tra trạng thái SerpApi, ORCID, Semantic Scholar và thông tin sử dụng SerpApi. | 60 lượt/phút |
| **Hồ sơ học thuật** | `GET /api/scholar/candidates` | Tìm ứng viên hồ sơ tác giả theo `name`, `email` hoặc `orcid`. | 60 lượt/phút |
| **Hồ sơ học thuật** | `GET /api/scholar/profile` | Truy xuất chi tiết hồ sơ tác giả theo `id`. | 60 lượt/phút |
| **Hồ sơ học thuật** | `GET /api/scholar/orcid` | Tra cứu hồ sơ ORCID công khai theo `id`. | 60 lượt/phút |
| **Hồ sơ học thuật** | `POST /api/scholar/map-keywords` | Ánh xạ từ khóa và thông tin nghiên cứu sang lĩnh vực chuẩn. | 60 lượt/phút |
| **Lĩnh vực** | `GET /api/fields/catalog` | Lấy danh mục lĩnh vực nghiên cứu chuẩn. | 60 lượt/phút |
| **Lĩnh vực** | `GET /api/fields?email=...` | Đọc danh sách lĩnh vực đã lưu theo email. Yêu cầu token phiên hợp lệ. | 60 lượt/phút |
| **Lĩnh vực** | `PUT /api/fields` | Thêm, cập nhật hoặc xóa lĩnh vực theo email. Yêu cầu token phiên hợp lệ. | 60 lượt/phút |
| **Trợ lý AI** | `POST /api/chat` | Hỏi đáp về hội nghị, cách sử dụng website và đề xuất bộ lọc. | 10 lượt/phút |
| **Trợ lý AI** | `POST /api/recommend` | Gợi ý hội nghị phù hợp dựa trên nội dung abstract. | 5 lượt/phút |

**Lưu ý về xác thực API lĩnh vực:**

- Backend sử dụng `AUTH_SESSION_SECRET` để ký và xác minh token phiên.
- Request đọc hoặc cập nhật lĩnh vực theo email cần gửi token trong Header `Authorization: Bearer <token>`.
- Token phải khớp với email được truyền trong request.
- Nếu chưa cấu hình `AUTH_SESSION_SECRET`, chức năng đồng bộ lĩnh vực theo email sẽ bị tắt.

### Chi tiết Trợ lý AI (Chatbox)

Chatbox được tích hợp trên trang **Tra cứu** ([`frontend/search.html`](frontend/search.html)). Trợ lý AI sử dụng Google Gemini để xử lý câu hỏi, hỗ trợ tìm kiếm và đề xuất hội nghị dựa trên danh mục dữ liệu của ConfGuide.

| Người dùng nhập | Trợ lý phản hồi |
|---|---|
| Câu hỏi về hội nghị (hạn nộp, phân hạng, địa điểm, thông tin tổ chức...) | Câu trả lời dựa trên dữ liệu hội nghị hiện có và liên kết đến trang chi tiết khi phù hợp. |
| Yêu cầu tìm hội nghị (VD: *"Hội nghị bảo mật quốc tế rank A trở lên"*) | Phân tích yêu cầu và hỗ trợ áp dụng các bộ lọc tìm kiếm tương ứng. |
| Câu hỏi về cách sử dụng website | Hướng dẫn các chức năng của ConfGuide. |
| Abstract bài báo | Phân tích nội dung và đề xuất các hội nghị có mức độ liên quan phù hợp. |
| Câu hỏi ngoài phạm vi nghiên cứu, hội nghị hoặc website | Từ chối hoặc thông báo rằng yêu cầu nằm ngoài phạm vi hỗ trợ. |

**Thông tin xử lý:**

- Backend tiếp nhận lịch sử hội thoại và giữ tối đa `10` tin nhắn gần nhất trong mỗi request.
- Mỗi tin nhắn có giới hạn độ dài để tránh request vượt quá dung lượng cho phép.
- API `/api/recommend` nhận abstract có độ dài từ `80` đến `5.000` ký tự.
- Chatbox có giới hạn tần suất riêng nhằm bảo vệ hạn mức sử dụng dịch vụ AI.
- Khi Backend hoặc Google Gemini không khả dụng, Frontend có thể chuyển sang bộ phân tích từ khóa phía Client để hỗ trợ một số yêu cầu tìm kiếm cơ bản.

### Luồng xử lý Trợ lý AI

```text
search.js (Chatbox)
        |
        v
POST /api/chat hoặc POST /api/recommend
        |
        v
routes/chat.js / routes/recommend.js
        |
        v
Kiểm tra dữ liệu đầu vào và Rate Limit
        |
        v
services/chatAssistant.js
hoặc services/conferenceRecommender.js
        |
        v
services/aiClient.js
        |
        v
Google Gemini
        |
        v
Backend xử lý kết quả
        |
        v
Frontend nhận phản hồi
        |
        v
Hiển thị câu trả lời / đề xuất hội nghị
```

### Kiểm thử nhanh API bằng `curl`

Kiểm tra trạng thái Backend:

```bash
curl http://localhost:3000/health
```

Kiểm tra cấu hình Google Sign-In:

```bash
curl http://localhost:3000/api/auth/config
```

Gửi câu hỏi đến Trợ lý AI:

```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d "{\"messages\":[{\"role\":\"user\",\"content\":\"Hội nghị nào sắp hết hạn nộp bài?\"}]}"
```

Gửi abstract để đề xuất hội nghị:

```bash
curl -X POST http://localhost:3000/api/recommend \
  -H "Content-Type: application/json" \
  -d "{\"abstract\":\"Nội dung abstract của bài báo nghiên cứu cần tìm hội nghị phù hợp...\"}"
```

### Mã lỗi và khắc phục sự cố thường gặp

| Thông báo / Mã lỗi | Nguyên nhân & Cách xử lý |
|---|---|
| Không kết nối được tới máy chủ ConfGuide | Backend chưa chạy hoặc Frontend chưa trỏ đúng địa chỉ API. Kiểm tra `PORT`, `FRONTEND_ORIGIN` và chạy lại `npm start`. |
| `GOOGLE_CLIENT_ID_MISSING` | Chưa cấu hình Google Client ID hợp lệ trong `backend/.env` hoặc Environment Variables trên Vercel. |
| `EMAIL_SYNC_DISABLED` | Chưa cấu hình `AUTH_SESSION_SECRET`; chức năng đồng bộ lĩnh vực theo email đang bị tắt. |
| `AUTH_REQUIRED` | Request đồng bộ lĩnh vực thiếu token phiên hợp lệ hoặc token không được gửi đúng định dạng. |
| `EMAIL_MISMATCH` | Email trong token phiên không khớp với email được yêu cầu. |
| `AI_NOT_CONFIGURED` | Chưa cấu hình `GEMINI_API_KEY`; cần thêm API Key và khởi động lại Backend hoặc Redeploy. |
| `RATE_LIMIT_EXCEEDED` | Đã vượt quá giới hạn request trong khoảng thời gian quy định. Đợi một khoảng thời gian rồi thử lại. |
| `ABSTRACT_TOO_SHORT` | Abstract gửi lên chưa đạt tối thiểu `80` ký tự. |
| `ABSTRACT_TOO_LONG` | Abstract vượt quá giới hạn `5.000` ký tự. |

---

## 9. Định hướng phát triển

- **Nâng cấp hệ thống dữ liệu:** Xây dựng cơ sở dữ liệu tập trung để quản lý thông tin người dùng, hồ sơ nghiên cứu và danh sách hội nghị theo dõi; hạn chế phụ thuộc vào dữ liệu lưu trữ cục bộ trên trình duyệt hoặc tệp JSON runtime.

- **Hoàn thiện chức năng theo dõi:** Cải thiện cơ chế lưu và quản lý danh sách hội nghị, bảo đảm trải nghiệm sử dụng thuận tiện và phù hợp với yêu cầu về quyền truy cập của người dùng.

- **Chuẩn hóa dữ liệu và chức năng so sánh:** Hoàn thiện cấu trúc dữ liệu hội nghị, chỉ hiển thị các trường có nguồn dữ liệu rõ ràng; thống nhất các tiêu chí so sánh với những thông tin thực sự được cung cấp trong danh mục hội nghị.

- **Cải thiện tìm kiếm:** Tiếp tục tối ưu khả năng tìm kiếm không dấu, khớp gần đúng, bộ lọc và khả năng xử lý truy vấn bằng ngôn ngữ tự nhiên.

- **Phát triển Trợ lý AI:** Mở rộng khả năng hỗ trợ người dùng trên nhiều trang, cá nhân hóa đề xuất theo lĩnh vực nghiên cứu và cải thiện khả năng giải thích lý do đề xuất hội nghị.

- **Phát triển hệ thống thông báo:** Đồng bộ các mốc hạn nộp sang Google Calendar hoặc Outlook Calendar; bổ sung thông báo nhắc hạn qua email hoặc thông báo đẩy.

- **Nâng cấp giao diện:** Tiếp tục cải thiện trải nghiệm trên thiết bị di động, khả năng tương thích trình duyệt và hiệu suất tải trang; nghiên cứu áp dụng phong cách Liquid Glass cho giao diện.

---

## 10. Lời cảm ơn và nguồn dữ liệu

Nhóm 8 xin chân thành cảm ơn **ThS. Võ Tấn Khoa** (Khoa Khoa học và Kỹ thuật Thông tin – Trường Đại học Công nghệ Thông tin, ĐHQG-HCM) đã tận tình hướng dẫn, góp ý về chuyên môn và quy chuẩn kỹ thuật trong suốt quá trình thực hiện đồ án môn **Internet và Công nghệ Web (IE104)**.

Nhóm cũng xin cảm ơn các thành viên đã phối hợp, trao đổi và đóng góp trong quá trình nghiên cứu, thiết kế và phát triển hệ thống ConfGuide.

Dữ liệu học thuật trong dự án được tham khảo và tổng hợp từ:

- **CORE Rankings** (Computing Research & Education)
- **DBLP** Computer Science Bibliography
- **WikiCFP** (Call for Papers)
- **Scopus** (Elsevier)
- **Google Scholar**
- **ORCID**
- **Semantic Scholar**
- Website chính thức của từng hội nghị khoa học.

---

<p align="center">
  <strong>ConfGuide – Find the Right Place for Your Research.</strong>
</p>
