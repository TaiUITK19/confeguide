/** Dữ liệu và tiện ích dùng chung giữa trình duyệt và Node.js. */
(function () {
  'use strict';

  const RESEARCH_TOPICS = [
    { key: 'tri-tue-nhan-tao', label: 'Trí tuệ nhân tạo', primary: true },
    { key: 'hoc-may', label: 'Học máy', primary: true },
    { key: 'khoa-hoc-du-lieu', label: 'Khoa học dữ liệu', primary: true },
    { key: 'du-lieu-lon', label: 'Dữ liệu lớn', primary: true },
    { key: 'mang-may-tinh', label: 'Mạng máy tính', primary: true },
    { key: 'iot', label: 'IoT', primary: true },
    { key: 'an-toan-thong-tin', label: 'An toàn thông tin', primary: true },
    { key: 'thi-giac-may-tinh', label: 'Thị giác máy tính', primary: true },
    { key: 'cong-nghe-phan-mem', label: 'Công nghệ phần mềm', primary: true },
    { key: 'xu-ly-ngon-ngu-tu-nhien', label: 'Xử lý ngôn ngữ tự nhiên', primary: true },
    { key: 'truyen-thong', label: 'Truyền thông', primary: false },
    { key: 'da-phuong-tien', label: 'Đa phương tiện', primary: false },
    { key: 'dien-tu', label: 'Điện tử', primary: false },
    { key: 'vien-thong', label: 'Viễn thông', primary: false },
    { key: 'xu-ly-tin-hieu', label: 'Xử lý tín hiệu', primary: false },
    { key: 'cntt-tong-hop', label: 'CNTT tổng hợp', primary: false },
    { key: 'robot', label: 'Robot', primary: false },
    { key: 'tu-dong-hoa', label: 'Tự động hóa', primary: false },
    { key: 'dieu-khien', label: 'Điều khiển', primary: false },
    { key: 'he-thong-thong-tin', label: 'Hệ thống thông tin', primary: false },
    { key: 'chuyen-doi-so', label: 'Chuyển đổi số', primary: false },
    { key: 'tuong-tac-nguoi-may', label: 'Tương tác người-máy', primary: false },
    { key: 'cong-nghe-giao-duc', label: 'Công nghệ giáo dục', primary: false },
    { key: 'dien-toan-dam-may', label: 'Điện toán đám mây', primary: false },
    { key: 'he-thong-phan-tan', label: 'Hệ thống phân tán', primary: false }
  ];

  function stripDiacritics(raw) {
    return String(raw ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function normalizeLookupText(raw) {
    return stripDiacritics(raw || '').toLowerCase().replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim();
  }

  const VN_UTC_OFFSET_MS = 7 * 3600000;

  function getTodayVnIso(nowMs = Date.now()) {
    return new Date(nowMs + VN_UTC_OFFSET_MS).toISOString().slice(0, 10);
  }

  const shared = { RESEARCH_TOPICS, VN_UTC_OFFSET_MS, stripDiacritics, normalizeLookupText, getTodayVnIso };
  if (typeof module === 'object' && module.exports) module.exports = shared;
  else window.ConfGuideShared = shared;
})();
