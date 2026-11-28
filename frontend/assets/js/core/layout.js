/**
 * ConfGuide - Thành phần Bố cục & Tiện ích Dùng chung (assets/js/core/layout.js)
 * Quản lý Header/Footer dùng chung, giao diện sáng/tối, modal toàn cục,
 * thông báo toast, hộp xác nhận tùy chỉnh và tiện ích xử lý hội nghị.
 */

(function () {
  'use strict';

  /** Cấu hình múi giờ chuẩn Việt Nam (UTC+7 / Asia/Ho_Chi_Minh) và độ lệch AoE (UTC-12) */
  const VN_TIMEZONE_ID = 'Asia/Ho_Chi_Minh';
  const VN_TIMEZONE_LABEL = 'UTC+7 (giờ Việt Nam)';
  const { RESEARCH_TOPICS: PREFERENCE_TOPICS, VN_UTC_OFFSET_MS, stripDiacritics, normalizeLookupText, getTodayVnIso } = window.ConfGuideShared;
  const AOE_TO_UTC_OFFSET_MS = 12 * 3600000;
  const DEFAULT_BACKEND_API_BASE = 'http://localhost:3000';

  /**
   * Lấy URL gốc của backend ConfGuide (tự khớp cổng 3000 hoặc cùng origin khi mở trực tiếp từ backend).
   * @returns {string} URL backend.
   */
  function getBackendApiBase() {
    if (typeof window.CONFGUIDE_API_BASE === 'string' && window.CONFGUIDE_API_BASE.trim()) {
      return window.CONFGUIDE_API_BASE.trim().replace(/\/+$/, '');
    }
    if (typeof window !== 'undefined' && window.location) {
      const { protocol, hostname, port, origin } = window.location;
      const isLocalHost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
      try {
        const saved = window.localStorage.getItem('confguide_backend_url');
        if (saved && saved.trim()) {
          const cleanSaved = saved.trim().replace(/\/+$/, '');
          const savedIsLocal = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(cleanSaved);
          if (isLocalHost || !savedIsLocal) return cleanSaved;
        }
      } catch {
        // Bỏ qua lỗi Storage
      }
      if (protocol === 'http:' || protocol === 'https:') {
        // Khi chạy frontend qua Live Server / server tĩnh cục bộ (5500, 8000...), trỏ về backend cổng 3000
        const staticDevPorts = new Set(['5500', '5501', '5502', '8000', '8080', '4173', '5173']);
        if (isLocalHost && port && staticDevPorts.has(port)) {
          const apiHost = hostname === '[::1]' ? 'localhost' : hostname;
          return `http://${apiHost}:3000`;
        }
        // Khi chạy trên Vercel hoặc mở trực tiếp từ backend Express (cổng 3000 hoặc PORT tùy chỉnh), gọi API cùng origin
        return origin.replace(/\/+$/, '');
      }
    }
    try {
      const saved = window.localStorage.getItem('confguide_backend_url');
      if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');
    } catch {
      // Bỏ qua lỗi Storage
    }
    return DEFAULT_BACKEND_API_BASE;
  }

  /**
   * Kiểm tra trang hiện tại có đang chạy qua HTTP/HTTPS hay không (tránh gọi backend trên file:///).
   * @returns {boolean} True nếu là http: hoặc https:.
   */
  function isHttpOriginContext() {
    const protocol = typeof window !== 'undefined' && window.location ? window.location.protocol : '';
    return protocol === 'http:' || protocol === 'https:';
  }

  /** Các mốc thời gian chuẩn của một hội nghị khoa học */
  const MILESTONE_DEFINITIONS = [
    { key: 'abstract', name: 'Nộp bản tóm tắt (Abstract)', shortName: 'Abstract' },
    { key: 'fullPaper', name: 'Nộp toàn văn (Full Paper)', shortName: 'Full Paper' },
    { key: 'notification', name: 'Thông báo kết quả', shortName: 'Notification' },
    { key: 'cameraReady', name: 'Nộp bản hoàn chỉnh (Camera-Ready)', shortName: 'Camera-Ready' }
  ];

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  let lastFeedbackSubmitTime = 0;
  let layoutInitialized = false;

  /**
   * Mã hóa ký tự đặc biệt HTML nhằm phòng tránh lỗ hổng XSS khi chèn chuỗi vào DOM.
   * @param {*} str Chuỗi đầu vào cần làm sạch.
   * @returns {string} Chuỗi đã được escape an toàn.
   */
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  /**
   * Đọc dữ liệu JSON từ localStorage an toàn kèm giá trị mặc định.
   * @param {string} key Khóa lưu trữ trong localStorage.
   * @param {*} fallback Giá trị trả về khi không có dữ liệu hoặc lỗi parse JSON.
   * @returns {*} Dữ liệu đã parse hoặc giá trị fallback.
   */
  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  /**
   * Ghi dữ liệu JSON vào localStorage với xử lý ngoại lệ đầy đủ.
   * @param {string} key Khóa lưu trữ.
   * @param {*} value Giá trị cần tuần tự hóa thành JSON.
   * @returns {boolean} True nếu lưu thành công, false nếu trình duyệt chặn/hết dung lượng.
   */
  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  // Bộ nhớ đệm Promise theo URL trong phạm vi trang hiện tại để gộp các lần fetch JSON trùng nhau
  const jsonFetchCache = new Map();

  /**
   * Tải và giải mã tệp JSON có dùng chung Promise cache trong phạm vi trang,
   * giúp các module (trang chính, compare.js...) tái sử dụng một yêu cầu mạng duy nhất.
   * @param {string} url Đường dẫn tệp JSON cần tải.
   * @returns {Promise<*>} Dữ liệu JSON đã giải mã.
   */
  function fetchJsonCached(url) {
    if (jsonFetchCache.has(url)) {
      return jsonFetchCache.get(url);
    }
    const requestPromise = fetch(url)
      .then(response => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return response.json();
      })
      .catch(err => {
        // Xóa cache khi thất bại để thao tác thử lại (retry) vẫn gọi lại mạng
        jsonFetchCache.delete(url);
        throw err;
      });
    jsonFetchCache.set(url, requestPromise);
    return requestPromise;
  }

  /**
   * Chuyển đổi tên hội nghị thành định danh slug chuẩn URL.
   * @param {string} text Chuỗi tên hoặc nhãn bất kỳ.
   * @returns {string} Chuỗi slug chữ thường, nối bằng dấu gạch ngang.
   */
  function slugify(text) {
    return stripDiacritics(text || '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  /**
   * Lấy hoặc sinh mã định danh duy nhất cho một hội nghị.
   * @param {Object|null} conf Đối tượng hội nghị.
   * @returns {string} Mã định danh hội nghị.
   */
  function getConferenceId(conf) {
    if (!conf || typeof conf !== 'object') return '';
    if (conf.id) return String(conf.id).trim();
    return slugify(conf.name || conf.short_name || conf.fullName || conf.full_name || '');
  }

  /**
   * Kiểm tra bộ ba năm/tháng/ngày có tạo thành ngày lịch hợp lệ (không tràn tháng).
   * @param {number} year Năm dương lịch.
   * @param {number} month Tháng (1..12).
   * @param {number} day Ngày trong tháng.
   * @returns {boolean} True nếu là ngày hợp lệ.
   */
  function isValidCalendarDateParts(year, month, day) {
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
    if (year < 1970 || month < 1 || month > 12 || day < 1 || day > 31) return false;
    const probe = new Date(Date.UTC(year, month - 1, day));
    return (
      probe.getUTCFullYear() === year &&
      probe.getUTCMonth() === month - 1 &&
      probe.getUTCDate() === day
    );
  }

  /**
   * Chuẩn hóa ngày về định dạng ISO YYYY-MM-DD nếu hợp lệ.
   * @param {string} dateStr Chuỗi ngày thô.
   * @returns {string} Chuỗi YYYY-MM-DD hoặc chuỗi rỗng nếu không hợp lệ.
   */
  function normalizeDateIso(dateStr) {
    if (!dateStr || typeof dateStr !== 'string') return '';
    const trimmed = dateStr.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [y, m, d] = trimmed.split('-').map(Number);
      return isValidCalendarDateParts(y, m, d) ? trimmed : '';
    }
    const isoPrefix = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})[T\s]/);
    if (isoPrefix) {
      const y = Number(isoPrefix[1]);
      const m = Number(isoPrefix[2]);
      const d = Number(isoPrefix[3]);
      return isValidCalendarDateParts(y, m, d) ? `${isoPrefix[1]}-${isoPrefix[2]}-${isoPrefix[3]}` : '';
    }
    const match = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (match) {
      const d = Number(match[1]);
      const m = Number(match[2]);
      const y = Number(match[3]);
      return isValidCalendarDateParts(y, m, d) ? `${match[3]}-${match[2]}-${match[1]}` : '';
    }
    return '';
  }

  /**
   * Tính mốc thời gian tuyệt đối và quy đổi từ AoE (UTC-12) hoặc ISO có múi giờ sang giờ Việt Nam (UTC+7).
   * @param {number} year - Năm 4 chữ số.
   * @param {number} month - Tháng (1..12).
   * @param {number} day - Ngày (1..31).
   * @param {string} iso - Chuỗi ngày chuẩn YYYY-MM-DD.
   * @param {string} aoeDateVi - Ngày định dạng DD/MM/YYYY.
   * @param {string} trimmed - Chuỗi ngày giờ đầu vào đã trim.
   * @returns {Object} Kết quả quy đổi đầy đủ kèm displayText và targetMs.
   */
  function computeConvertedVnDate(year, month, day, iso, aoeDateVi, trimmed) {
    // Kiểm tra xem chuỗi có ghi kèm múi giờ ISO tường minh hay mặc định theo chuẩn 23:59:59 AoE (UTC-12)
    let targetMs = NaN;
    if (/[T\s]\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?\s*(Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
      targetMs = Date.parse(trimmed.replace(/\s+/, 'T'));
    }

    if (!Number.isFinite(targetMs)) {
      let hourAoE = 23;
      let minuteAoE = 59;
      let secondAoE = 59;
      const timeMatch = trimmed.match(/[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?/);
      if (timeMatch) {
        hourAoE = Number(timeMatch[1]);
        minuteAoE = Number(timeMatch[2]);
        secondAoE = timeMatch[3] ? Number(timeMatch[3]) : 0;
      }
      // Mốc thời gian tuyệt đối (UTC epoch ms): giờ AoE (UTC-12) cộng 12 giờ để về UTC+0
      targetMs = Date.UTC(year, month - 1, day, hourAoE, minuteAoE, secondAoE) + AOE_TO_UTC_OFFSET_MS;
    }

    // Quy đổi sang múi giờ cố định Asia/Ho_Chi_Minh (UTC+7): cộng 7 giờ từ UTC+0
    const vnDateObj = new Date(targetMs + VN_UTC_OFFSET_MS);
    const vnYear = vnDateObj.getUTCFullYear();
    const vnMonth = String(vnDateObj.getUTCMonth() + 1).padStart(2, '0');
    const vnDay = String(vnDateObj.getUTCDate()).padStart(2, '0');
    const vnHour = String(vnDateObj.getUTCHours()).padStart(2, '0');
    const vnMin = String(vnDateObj.getUTCMinutes()).padStart(2, '0');

    const vnIsoDate = `${vnYear}-${vnMonth}-${vnDay}`;
    const vnDateVi = `${vnDay}/${vnMonth}/${vnYear}`;
    const vnTimeVi = `${vnHour}:${vnMin}`;
    const timezoneLabel = VN_TIMEZONE_LABEL;

    return {
      rawDate: iso,
      aoeDateVi,
      vnIsoDate,
      vnDateVi,
      vnTimeVi,
      timezoneLabel,
      converted: true,
      targetMs,
      displayText: `${vnTimeVi} ${vnDateVi} — ${timezoneLabel}`
    };
  }

  /**
   * Quy đổi mốc thời hạn nộp bài từ chuẩn AoE (UTC-12) hoặc chuỗi ISO có múi giờ
   * sang giờ Việt Nam (Asia/Ho_Chi_Minh, UTC+7).
   * Công thức mặc định cho deadline chỉ có ngày: 23:59 AoE (UTC-12) + 19 giờ = 18:59 ngày D+1 theo UTC+7.
   * Khi dữ liệu không phải hạn nộp hoặc không có đủ thông tin giờ/múi giờ (`hasExplicitTime = false`),
   * giữ nguyên giá trị ngày thô.
   * @param {string} dateStr Chuỗi ngày hạn nộp (YYYY-MM-DD hoặc chuỗi có kèm giờ/múi giờ).
   * @param {Object} [options={}] Tùy chọn quy đổi ({ isDeadline: boolean, hasExplicitTime: boolean }).
   * @returns {Object|null} Thông tin mốc thời gian đã quy đổi kèm nhãn múi giờ rõ ràng hoặc null nếu không hợp lệ.
   */
  function convertDeadlineToVn(dateStr, options) {
    if (!dateStr || typeof dateStr !== 'string') return null;
    const opts = options || {};
    const isDeadline = opts.isDeadline !== false;
    const hasExplicitTime = opts.hasExplicitTime !== false;

    const trimmed = dateStr.trim();
    const iso = normalizeDateIso(trimmed);
    if (!iso) return null;

    const [yStr, mStr, dStr] = iso.split('-');
    const year = Number(yStr);
    const month = Number(mStr);
    const day = Number(dStr);
    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;

    const aoeDateVi = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;

    // Nếu không phải hạn nộp bài hoặc chỉ có ngày thuần túy thiếu giờ/múi giờ nguồn: giữ nguyên ngày thô
    if (!isDeadline || !hasExplicitTime) {
      const fallbackTargetMs = Date.UTC(year, month - 1, day, 23, 59, 59) - VN_UTC_OFFSET_MS;
      return {
        rawDate: iso,
        aoeDateVi,
        vnIsoDate: iso,
        vnDateVi: aoeDateVi,
        vnTimeVi: '',
        timezoneLabel: VN_TIMEZONE_LABEL,
        converted: false,
        targetMs: fallbackTargetMs,
        displayText: aoeDateVi
      };
    }

    return computeConvertedVnDate(year, month, day, iso, aoeDateVi, trimmed);
  }

  /**
   * Định dạng chuỗi hiển thị hạn nộp bài theo UTC+7 (giờ Việt Nam) hoặc giữ ngày thô khi thiếu thông tin quy đổi.
   * @param {string} dateStr Chuỗi ngày hạn nộp.
   * @param {Object} [options={}] Tùy chọn
   * ({ isDeadline: boolean, hasExplicitTime: boolean, includeAoEOrigin: boolean }).
   * @returns {string} Chuỗi ngày giờ kèm nhãn múi giờ minh bạch.
   */
  function formatDeadlineVi(dateStr, options) {
    const info = convertDeadlineToVn(dateStr, options);
    if (!info) return dateStr ? String(dateStr) : 'Chưa công bố';
    if (options && options.includeAoEOrigin && info.converted) {
      return `${info.displayText} (gốc 23:59 ${info.aoeDateVi} AoE)`;
    }
    return info.displayText;
  }

  /**
   * Tính thời gian còn lại tới mốc hạn nộp bài (so sánh trên cùng timestamp tuyệt đối).
   * @param {string} dateStr Ngày hạn nộp định dạng YYYY-MM-DD.
   * @returns {Object|null} Đối tượng { totalMs, days, hours, minutes, seconds, isPassed } hoặc null.
   */
  function getAoETimeRemaining(dateStr) {
    const info = convertDeadlineToVn(dateStr, { isDeadline: true });
    if (!info || !Number.isFinite(info.targetMs)) return null;

    const diffMs = info.targetMs - Date.now();
    const isPassed = diffMs <= 0;
    const absMs = Math.abs(diffMs);

    return {
      totalMs: diffMs,
      days: Math.floor(absMs / 86400000),
      hours: Math.floor((absMs % 86400000) / 3600000),
      minutes: Math.floor((absMs % 3600000) / 60000),
      seconds: Math.floor((absMs % 60000) / 1000),
      isPassed
    };
  }

  /**
   * Tính số ngày nguyên còn lại đến hạn nộp bài (âm nếu đã quá hạn).
   * @param {string} dateStr Ngày hạn nộp định dạng YYYY-MM-DD.
   * @returns {number|null} Số ngày còn lại hoặc null nếu ngày không hợp lệ.
   */
  function daysLeft(dateStr) {
    const info = convertDeadlineToVn(dateStr, { isDeadline: true });
    if (!info || !Number.isFinite(info.targetMs)) return null;
    return Math.floor((info.targetMs - Date.now()) / 86400000);
  }

  /**
   * Xác định khóa giai đoạn chuẩn từ tên mốc thời gian tiếng Anh hoặc tiếng Việt.
   * @param {string} name Tên mốc thời gian gốc.
   * @returns {{ key: string, shortName: string }} Khóa chuẩn hóa và nhãn ngắn.
   */
  function classifyMilestoneName(name) {
    const text = String(name || '').trim();
    const lower = text.toLowerCase();

    if (/abstract|tóm tắt/.test(lower)) {
      return { key: 'abstract', shortName: 'Abstract' };
    }
    if (/camera|final version|final paper|hoàn chỉnh/.test(lower)) {
      return { key: 'cameraReady', shortName: 'Camera-Ready' };
    }
    if (/notification|decision|acceptance|thông báo/.test(lower)) {
      return { key: 'notification', shortName: 'Notification' };
    }
    if (/full[- ]?paper|paper submission|submission deadline|regular paper|toàn văn/.test(lower)) {
      return { key: 'fullPaper', shortName: 'Full Paper' };
    }
    if (/registration|đăng ký/.test(lower)) {
      return { key: 'registration', shortName: 'Registration' };
    }

    const fallbackShort = text.length > 26 ? `${text.slice(0, 24)}...` : (text || 'Deadline');
    return { key: slugify(text) || 'milestone', shortName: fallbackShort };
  }

  /**
   * Tạo bản ghi mốc deadline chuẩn hóa dùng chung cho cả dữ liệu mảng và object.
   * @param {{
   *   rawIndex: number,
   *   key: string,
   *   name: string,
   *   shortName: string,
   *   type: string,
   *   note: string,
   *   rawDate: string
   * }} fields - Thông tin mốc thô cần quy đổi sang UTC+7.
   * @returns {Object} Mốc deadline đã chuẩn hóa (có cờ `hasValidDate`).
   */
  function buildNormalizedDeadlineItem({ rawIndex, key, name, shortName, type, note, rawDate }) {
    const converted = rawDate ? convertDeadlineToVn(rawDate, { isDeadline: true }) : null;
    if (converted && Number.isFinite(converted.targetMs)) {
      return {
        rawIndex,
        hasValidDate: true,
        key,
        name,
        shortName,
        type,
        note,
        rawDate,
        date: converted.rawDate,
        vnDate: converted.vnIsoDate,
        vnDateVi: converted.vnDateVi,
        vnTimeVi: converted.vnTimeVi,
        displayDate: converted.displayText,
        timezoneLabel: converted.timezoneLabel,
        targetMs: converted.targetMs,
        daysLeft: daysLeft(rawDate),
        isPassed: converted.targetMs <= Date.now()
      };
    }

    return {
      rawIndex,
      hasValidDate: false,
      key,
      name,
      shortName,
      type,
      note,
      rawDate,
      date: '',
      vnDate: '',
      vnDateVi: '',
      vnTimeVi: '',
      displayDate: rawDate || 'Chưa xác định ngày',
      timezoneLabel: '',
      targetMs: null,
      daysLeft: null,
      isPassed: false
    };
  }

  /**
   * Phân tích thuộc tính deadlines (hỗ trợ cả dạng Array và Object) thành toàn bộ danh sách đồng nhất
   * kèm thông tin quy đổi sang múi giờ UTC+7 (giờ Việt Nam). Giữ nguyên mọi mốc thời gian trong dữ liệu gốc,
   * kể cả các mốc không phân tích được ngày (không tự tạo ngày thay thế).
   * @param {Array|Object|null} deadlines Dữ liệu hạn nộp thô của hội nghị.
   * @returns {Array<Object>} Danh sách toàn bộ các mốc: mốc hợp lệ xếp tăng dần trước,
   * mốc chưa rõ ngày giữ ở sau theo thứ tự gốc.
   */
  function parseDeadlinesList(deadlines) {
    if (!deadlines) return [];
    const items = [];

    if (Array.isArray(deadlines)) {
      deadlines.forEach((entry, rawIndex) => {
        if (!entry || typeof entry !== 'object') return;
        const rawDate = entry.date !== undefined && entry.date !== null ? String(entry.date).trim() : '';
        const rawType = entry.type !== undefined && entry.type !== null ? String(entry.type).trim() : '';
        const rawNote = String(entry.description || entry.note || '').trim();
        const rawName = String(entry.name || '').trim();
        const classified = classifyMilestoneName(rawName);
        items.push(buildNormalizedDeadlineItem({
          rawIndex,
          key: classified.key,
          name: rawName || classified.shortName,
          shortName: classified.shortName,
          type: rawType,
          note: rawNote,
          rawDate
        }));
      });
    } else if (typeof deadlines === 'object') {
      MILESTONE_DEFINITIONS.forEach((def, rawIndex) => {
        const rawVal = deadlines[def.key];
        const rawDate = rawVal !== undefined && rawVal !== null ? String(rawVal).trim() : '';
        if (!rawDate) return;
        items.push(buildNormalizedDeadlineItem({
          rawIndex,
          key: def.key,
          name: def.name,
          shortName: def.shortName,
          type: '',
          note: '',
          rawDate
        }));
      });
    }

    items.sort((a, b) => {
      if (a.hasValidDate !== b.hasValidDate) return a.hasValidDate ? -1 : 1;
      if (a.hasValidDate && b.hasValidDate && a.targetMs !== b.targetMs) {
        return a.targetMs - b.targetMs;
      }
      return a.rawIndex - b.rawIndex;
    });
    return items;
  }

  /**
   * Trích xuất toàn bộ các mốc thời gian đã chuẩn hóa của hội nghị để hiển thị trên trang chi tiết.
   * @param {Object} conf Đối tượng hội nghị.
   * @returns {Array<Object>} Toàn bộ danh sách các mốc thời gian thực có trong dữ liệu.
   */
  function getCoreMilestones(conf) {
    return parseDeadlinesList(conf ? conf.deadlines : null);
  }

  /**
   * Tìm mốc hạn nộp có ngày hợp lệ tiếp theo gần nhất (hoặc mốc hợp lệ cuối cùng nếu toàn bộ đã qua).
   * @param {Object} conf Đối tượng hội nghị.
   * @returns {Object|null} Đối tượng mốc thời gian hoặc null nếu chưa có dữ liệu hợp lệ.
   */
  function getNextDeadline(conf) {
    const items = parseDeadlinesList(conf ? conf.deadlines : null)
      .filter(m => m && m.hasValidDate && Number.isFinite(m.targetMs));
    if (!items.length) return null;

    const upcoming = items.find(m => !m.isPassed);
    if (upcoming) return upcoming;

    return items[items.length - 1];
  }

  /**
   * Xác định trạng thái nhận bài và nhãn hiển thị cho hội nghị.
   * @param {Object} conf Đối tượng hội nghị.
   * @returns {{ code: string, label: string, badgeClass: string }} Thông tin trạng thái.
   */
  function getStatus(conf) {
    const next = getNextDeadline(conf);
    const endDate = conf ? normalizeDateIso(conf.endDate || conf.end_date) : '';
    const endLeft = endDate ? daysLeft(endDate) : null;

    if (endLeft !== null && endLeft < 0) {
      return { code: 'ended', label: 'Đã kết thúc', badgeClass: 'status-ended' };
    }
    if (!next) {
      return { code: 'open', label: 'Đang cập nhật', badgeClass: 'status-open' };
    }
    if (next.isPassed) {
      return { code: 'closed', label: 'Đã hết hạn nộp', badgeClass: 'status-closed' };
    }
    if (next.daysLeft !== null && next.daysLeft <= 14) {
      return { code: 'urgent', label: 'Sắp hết hạn', badgeClass: 'status-urgent' };
    }
    return { code: 'open', label: 'Đang nhận bài', badgeClass: 'status-open' };
  }

  /**
   * Định dạng ngày ISO YYYY-MM-DD sang DD/MM/YYYY theo thói quen Việt Nam.
   * @param {string} dateStr Chuỗi ngày ISO.
   * @returns {string} Ngày đã định dạng hoặc "Chưa cập nhật".
   */
  function formatDateVi(dateStr) {
    const iso = normalizeDateIso(dateStr);
    if (!iso) return dateStr ? String(dateStr) : 'Chưa cập nhật';
    const parts = iso.split('-');
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  /**
   * Định dạng khoảng thời gian diễn ra hội nghị sang tiếng Việt ngắn gọn.
   * @param {string} startDate Ngày bắt đầu ISO.
   * @param {string} endDate Ngày kết thúc ISO.
   * @returns {string} Chuỗi khoảng ngày đã định dạng hoặc chuỗi rỗng.
   */
  function formatRangeVi(startDate, endDate) {
    const startIso = normalizeDateIso(startDate);
    const endIso = normalizeDateIso(endDate);
    if (!startIso && !endIso) return '';
    if (startIso && (!endIso || startIso === endIso)) {
      return formatDateVi(startIso);
    }
    if (!startIso) return formatDateVi(endIso);

    const [sy, sm, sd] = startIso.split('-');
    const [ey, em, ed] = endIso.split('-');
    if (sy === ey && sm === em) {
      return `${sd} – ${ed}/${em}/${ey}`;
    }
    return `${sd}/${sm}/${sy} – ${ed}/${em}/${ey}`;
  }

  /**
   * Chuẩn hóa nhãn hình thức tổ chức hội nghị chỉ dựa trên trường dữ liệu gốc
   * (`attendance_label`, `attendance_mode`, `format`, `mode`), tuyệt đối không suy đoán.
   * @param {Object} conf Đối tượng hội nghị.
   * @returns {string} Chuỗi hình thức tổ chức hoặc "Chưa cập nhật".
   */
  function formatConferenceMode(conf) {
    if (!conf || typeof conf !== 'object') return 'Chưa cập nhật';
    const labelText = conf.attendance_label !== undefined && conf.attendance_label !== null
      ? String(conf.attendance_label).trim()
      : '';
    if (labelText) return labelText;

    const raw = String(conf.attendance_mode || conf.format || conf.mode || '').trim();
    if (!raw) return 'Chưa cập nhật';
    const fmtMap = {
      'in-person': 'Trực tiếp (In-person)',
      offline: 'Trực tiếp',
      online: 'Trực tuyến',
      hybrid: 'Kết hợp (trực tiếp + trực tuyến)'
    };
    return fmtMap[raw.toLowerCase()] || raw;
  }

  /**
   * Định dạng lệ phí tham dự/đăng bài theo dạng `min-max <đơn vị tiền>` chỉ dựa trên dữ liệu gốc
   * (`fee_min`, `fee_max`, `fee_currency`, `registration_fees`, hoặc `fee`), tuyệt đối không suy đoán.
   * @param {Object} conf Đối tượng hội nghị.
   * @returns {string} Chuỗi lệ phí hợp lệ hoặc "Chưa cập nhật".
   */
  /**
   * Trích xuất khoảng lệ phí số (min, max) và đơn vị tiền tệ từ dữ liệu gốc của hội nghị.
   * @param {Object} conf Đối tượng hội nghị.
   * @returns {{ min: number, max: number, currency: string }|null} Khoảng lệ phí hợp lệ hoặc null nếu chưa cập nhật.
   */
  /** Kiểm tra giá trị lệ phí thô là số hữu hạn khác rỗng */
  function isFiniteFeeValue(rawVal) {
    return rawVal !== null && rawVal !== undefined && String(rawVal).trim() !== '' && Number.isFinite(Number(rawVal));
  }

  function extractConferenceFeeRange(conf) {
    if (!conf || typeof conf !== 'object') return null;

    const rawMin = conf.fee_min;
    const rawMax = conf.fee_max;
    const hasMin = isFiniteFeeValue(rawMin);
    const hasMax = isFiniteFeeValue(rawMax);
    const currency = conf.fee_currency ? String(conf.fee_currency).trim() : '';

    if (hasMin && hasMax) {
      const a = Number(rawMin);
      const b = Number(rawMax);
      return { min: Math.min(a, b), max: Math.max(a, b), currency };
    }
    if (hasMin || hasMax) {
      const val = Number(hasMin ? rawMin : rawMax);
      return { min: val, max: val, currency };
    }

    if (Array.isArray(conf.registration_fees) && conf.registration_fees.length > 0) {
      const numericFees = conf.registration_fees.filter(item => item && isFiniteFeeValue(item.amount));
      if (numericFees.length > 0) {
        const targetCurrency = currency
          || (numericFees[0].currency ? String(numericFees[0].currency).trim() : '');
        const matchingAmounts = numericFees
          .filter(item => {
            const itemCur = item.currency ? String(item.currency).trim() : '';
            return !targetCurrency || !itemCur || itemCur.toUpperCase() === targetCurrency.toUpperCase();
          })
          .map(item => Number(item.amount));
        if (matchingAmounts.length > 0) {
          return {
            min: Math.min(...matchingAmounts),
            max: Math.max(...matchingAmounts),
            currency: targetCurrency
          };
        }
      }
    }
    return null;
  }

  /**
   * Định dạng lệ phí tham dự theo đúng dữ liệu gốc (dạng `min-max <đơn vị tiền>` hoặc `min <đơn vị>` nếu min === max).
   * Tuyệt đối không lấy chuỗi `fee_note` dài làm giá trị lệ phí hiển thị.
   * @param {Object} conf Đối tượng hội nghị.
   * @returns {string} Chuỗi lệ phí gọn gàng hoặc "Chưa cập nhật".
   */
  function formatConferenceFee(conf) {
    if (!conf || typeof conf !== 'object') return 'Chưa cập nhật';
    if (conf.fee && String(conf.fee).trim()) return String(conf.fee).trim();

    const range = extractConferenceFeeRange(conf);
    if (!range) return 'Chưa cập nhật';

    const formatNumberByCurrency = (val, cur) => {
      if (cur && cur.toUpperCase() === 'VND') {
        return Number(val).toLocaleString('vi-VN');
      }
      return String(val);
    };

    const cur = range.currency;
    const rangeStr = range.min === range.max
      ? formatNumberByCurrency(range.min, cur)
      : `${formatNumberByCurrency(range.min, cur)}-${formatNumberByCurrency(range.max, cur)}`;
    return cur ? `${rangeStr} ${cur}` : rangeStr;
  }

  /**
   * Quy đổi khoảng lệ phí (min, max) về đơn vị USD ước tính để sắp xếp công bằng giữa USD, EUR và VND.
   * Trả về null nếu hội nghị chưa cập nhật lệ phí.
   * @param {Object} conf Đối tượng hội nghị.
   * @returns {{ minUsd: number, maxUsd: number }|null} Cặp giá trị quy đổi hoặc null.
   */
  function getFeeSortBoundsUsd(conf) {
    const range = extractConferenceFeeRange(conf);
    if (!range) return null;

    const cur = String(range.currency || 'USD').trim().toUpperCase();
    let rateToUsd = 1;
    if (cur === 'VND') rateToUsd = 1 / 25400;
    else if (cur === 'EUR') rateToUsd = 1.08;
    return {
      minUsd: range.min * rateToUsd,
      maxUsd: range.max * rateToUsd
    };
  }

  /**
   * Trích xuất danh sách nhãn lĩnh vực nguyên bản trực tiếp từ dữ liệu gốc của hội nghị
   * (`topic_labels`, fallback `fields`/`topics`) để hiển thị đúng như trong data
   * (ví dụ: "Trí tuệ nhân tạo & Học máy"), tuyệt đối không tự tách hay suy đoán thêm.
   * Việc tách lĩnh vực đơn phục vụ tìm kiếm/lọc do `ConfGuideSearchCore.normalizeTopicFields` đảm nhiệm.
   * @param {Object} conf Đối tượng hội nghị.
   * @returns {Array<string>} Mảng nhãn lĩnh vực hiển thị duy nhất hoặc mảng rỗng nếu thiếu dữ liệu.
   */
  function extractTopicLabels(conf) {
    if (!conf || typeof conf !== 'object') return [];

    // Ưu tiên displayTopics / topic_labels đúng nguyên văn từ data gốc
    if (Array.isArray(conf.displayTopics)) {
      return conf.displayTopics
        .map(item => (item === null || item === undefined ? '' : String(item).trim()))
        .filter((val, idx, arr) => Boolean(val) && arr.indexOf(val) === idx);
    }
    if (Array.isArray(conf.topic_labels)) {
      return conf.topic_labels
        .map(item => (item === null || item === undefined ? '' : String(item).trim()))
        .filter((val, idx, arr) => Boolean(val) && arr.indexOf(val) === idx);
    }
    if (typeof conf.topic_labels === 'string' && conf.topic_labels.trim()) {
      return [conf.topic_labels.trim()];
    }

    let rawList = [];
    if (Array.isArray(conf.fields) && conf.fields.length > 0) rawList = conf.fields;
    else if (typeof conf.fields === 'string' && conf.fields.trim()) rawList = [conf.fields];
    else if (Array.isArray(conf.topics) && conf.topics.length > 0) rawList = conf.topics;

    return rawList
      .map(item => (item === null || item === undefined ? '' : String(item).trim()))
      .filter((val, idx, arr) => Boolean(val) && arr.indexOf(val) === idx);
  }

  /**
   * Chuẩn hóa chuỗi thời gian diễn ra hội nghị (không cộng 19h vì là ngày sự kiện).
   * @param {Object} conf Đối tượng hội nghị.
   * @returns {string} Chuỗi khoảng ngày diễn ra hoặc "Chưa cập nhật".
   */
  function formatConferenceEventDate(conf) {
    if (!conf) return 'Chưa cập nhật';
    const rangeVi = formatRangeVi(conf.startDate || conf.start_date, conf.endDate || conf.end_date);
    if (rangeVi) return rangeVi;
    if (conf.date_happen && String(conf.date_happen).trim()) {
      return String(conf.date_happen).trim();
    }
    return 'Chưa cập nhật';
  }

  /**
   * Trích xuất chuỗi xếp hạng từ trường rank dạng chuỗi cũ hoặc object { core, ccf } trong dữ liệu JSON mới.
   * @param {string|Object|null|undefined} rawRank Giá trị rank thô từ dữ liệu hội nghị.
   * @returns {string} Chuỗi xếp hạng đã chuẩn hóa hoặc chuỗi rỗng nếu chưa có hạng.
   */
  function extractConferenceRank(rawRank) {
    if (!rawRank) return '';
    if (typeof rawRank === 'string') return rawRank.trim();
    if (typeof rawRank === 'object') {
      const coreVal = rawRank.core !== undefined && rawRank.core !== null ? String(rawRank.core).trim() : '';
      if (coreVal) return coreVal;
      const ccfVal = rawRank.ccf !== undefined && rawRank.ccf !== null ? String(rawRank.ccf).trim() : '';
      return ccfVal;
    }
    return String(rawRank).trim();
  }

  /**
   * Chuẩn hóa đối tượng hội nghị từ dữ liệu JSON về cấu trúc thống nhất mà không tự sinh dữ liệu thiếu.
   * @param {Object} conf Dữ liệu hội nghị thô.
   * @returns {Object|null} Bản sao đã chuẩn hóa các trường định danh, ngày và liên kết.
   */
  function normalizeConference(conf) {
    if (!conf || typeof conf !== 'object') return null;

    let startIso = normalizeDateIso(conf.startDate || conf.start_date);
    let endIso = normalizeDateIso(conf.endDate || conf.end_date);
    if ((!startIso || !endIso) && typeof conf.date_happen === 'string' && conf.date_happen.includes(' to ')) {
      const parts = conf.date_happen.split(/\s+to\s+/i);
      if (!startIso) startIso = normalizeDateIso(parts[0]);
      if (!endIso) endIso = normalizeDateIso(parts[1]);
    }

    const rawFullTitle = conf.fullName !== undefined && conf.fullName !== null
      ? String(conf.fullName).trim()
      : (conf.full_name !== undefined && conf.full_name !== null ? String(conf.full_name).trim() : '');
    const siteUrl = conf.website || conf.website_url || '';
    const locationText = conf.location || conf.country || '';
    const hasVietnamInfo = /việt nam|vietnam/i.test(`${locationText} ${conf.region || ''}`);
    const countryFallback = conf.country ? String(conf.country).trim() : '';
    const rankText = extractConferenceRank(conf.rank);

    return Object.assign({}, conf, {
      id: getConferenceId(conf),
      rank: rankText,
      rankInfo: conf.rank && typeof conf.rank === 'object' ? conf.rank : null,
      fullName: rawFullTitle,
      full_name: rawFullTitle,
      website: siteUrl,
      website_url: siteUrl,
      startDate: startIso,
      start_date: startIso,
      endDate: endIso,
      end_date: endIso,
      region: conf.region ? String(conf.region).trim() : (hasVietnamInfo ? 'Việt Nam' : countryFallback),
      fields: extractTopicLabels(conf),
      indexing: Array.isArray(conf.indexing) ? conf.indexing : (conf.indexing ? [conf.indexing] : [])
    });
  }

  /**
   * Tạo đường dẫn thêm sự kiện hạn nộp sang Google Calendar theo ngày giờ đã quy đổi UTC+7 (Asia/Ho_Chi_Minh).
   * @param {string} title Tiêu đề sự kiện.
   * @param {string} description Nội dung mô tả chi tiết.
   * @param {string} location Địa điểm tổ chức.
   * @param {string} dateStr Ngày hạn nộp ISO.
   * @returns {string} URL Google Calendar hợp lệ.
   */
  function getGoogleCalendarUrl(title, description, location, dateStr) {
    const converted = convertDeadlineToVn(dateStr, { isDeadline: true });
    const iso = converted ? converted.vnIsoDate : normalizeDateIso(dateStr);
    if (!iso) return 'https://calendar.google.com/calendar/render';
    const compact = iso.replace(/-/g, '');
    let datesParam = '';

    if (converted && converted.converted && converted.vnTimeVi) {
      const compactTime = `${converted.vnTimeVi.replace(/:/g, '')}00`;
      datesParam = `${compact}T${compactTime}/${compact}T${compactTime}`;
    } else {
      const nextDate = new Date(Date.parse(`${iso}T00:00:00Z`) + 86400000);
      const nextCompact = nextDate.toISOString().slice(0, 10).replace(/-/g, '');
      datesParam = `${compact}/${nextCompact}`;
    }

    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: title || 'ConfGuide Deadline',
      dates: datesParam,
      details: description || '',
      location: location || '',
      ctz: VN_TIMEZONE_ID
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }

  /**
   * Hiển thị thông báo nổi (Toast) không chặn giao diện, thay thế window.alert().
   * @param {string} message Nội dung thông báo cho người dùng.
   * @param {'info'|'success'|'error'} [type='info'] Mức độ thông báo.
   */
  function showToast(message, type = 'info') {
    if (!document.body || !message) return;
    let container = document.getElementById('cgToastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'cgToastContainer';
      container.className = 'cg-toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `cg-toast cg-toast--${type}`;
    toast.setAttribute('role', 'status');
    toast.textContent = String(message);
    container.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('is-visible'));
    setTimeout(() => {
      toast.classList.remove('is-visible');
      setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 220);
    }, 3200);
  }

  /**
   * Hiển thị hộp thoại xác nhận tùy chỉnh thay thế window.confirm().
   * Hỗ trợ đóng bằng nút Hủy, click ra vùng overlay hoặc phím Escape và khôi phục focus.
   * @param {string} message Nội dung câu hỏi xác nhận.
   * @param {Object} [options] Tùy chọn tiêu đề và nhãn nút bấm.
   * @returns {Promise<boolean>} Promise trả về true nếu xác nhận, false nếu hủy.
   */
  function showConfirmModal(message, options = {}) {
    if (!document.body) return Promise.resolve(false);
    const titleText = options.title || 'Xác nhận thao tác';
    const confirmLabel = options.confirmText || 'Xác nhận';
    const cancelLabel = options.cancelText || 'Hủy';
    const isDanger = options.danger !== false;

    return new Promise(resolve => {
      const previousFocus = document.activeElement;
      const backdrop = document.createElement('div');
      backdrop.className = 'cg-confirm-backdrop';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      backdrop.setAttribute('aria-labelledby', 'cgConfirmTitle');

      backdrop.innerHTML = `
        <div class="cg-confirm-dialog">
          <h2 id="cgConfirmTitle" class="cg-confirm-title">${escapeHtml(titleText)}</h2>
          <p class="cg-confirm-message">${escapeHtml(message)}</p>
          <div class="cg-confirm-actions">
            <button type="button" class="btn btn-secondary js-confirm-cancel">${escapeHtml(cancelLabel)}</button>
            <button type="button" class="btn ${isDanger ? 'btn-danger' : 'btn-primary'} js-confirm-ok">
              ${escapeHtml(confirmLabel)}
            </button>
          </div>
        </div>
      `;

      const cancelBtn = backdrop.querySelector('.js-confirm-cancel');
      const okBtn = backdrop.querySelector('.js-confirm-ok');

      function cleanup(result) {
        document.removeEventListener('keydown', onKeyDown);
        document.body.classList.remove('modal-open');
        if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
        if (previousFocus && typeof previousFocus.focus === 'function') {
          previousFocus.focus();
        }
        resolve(result);
      }

      function onKeyDown(event) {
        if (event.key === 'Escape') {
          event.preventDefault();
          cleanup(false);
        }
      }

      backdrop.addEventListener('click', event => {
        if (event.target === backdrop) cleanup(false);
      });
      if (cancelBtn) cancelBtn.addEventListener('click', () => cleanup(false));
      if (okBtn) okBtn.addEventListener('click', () => cleanup(true));

      document.addEventListener('keydown', onKeyDown);
      document.body.classList.add('modal-open');
      document.body.appendChild(backdrop);
      if (okBtn) okBtn.focus();
    });
  }

  /** Danh sách 7 hội nghị dự phòng đã chuẩn hóa */
  let fallbackConferences = null;
  function getFallbackConferences() {
    const raw = window.ConfGuideFallbackConferences;
    if (!Array.isArray(raw)) return [];
    fallbackConferences ??= raw.map(normalizeConference).filter(Boolean);
    return fallbackConferences;
  }

  /**
   * Đồng bộ trạng thái giao diện Sáng / Tối từ localStorage.
   */
  function initTheme() {
    let savedTheme = 'light';
    try {
      savedTheme = localStorage.getItem('confguide_theme') || 'light';
    } catch (e) { }

    const targetEl = document.body || document.documentElement;
    if (!targetEl) return;
    targetEl.classList.toggle('dark', savedTheme === 'dark');
  }

  /**
   * Trích xuất tên tệp HTML hiện tại từ đường dẫn trình duyệt.
   * @returns {string} Tên file trang hiện tại (mặc định index.html).
   */
  function getCurrentPage() {
    const pathname = window.location.pathname.replace(/\\/g, '/');
    const filename = pathname.split('/').pop().toLowerCase();
    return filename || 'index.html';
  }

  // ID dành riêng cho tài khoản mẫu từng được tạo sẵn trong các bản cũ.
  const RETIRED_SAMPLE_ID = 'usr_01';

  function isRetiredSampleAccount(user) {
    return user?.authProvider === 'demo'
      || (user?.id === RETIRED_SAMPLE_ID && user.authProvider !== 'google');
  }

  /** Dọn thông tin xác thực mẫu cũ, giữ hồ sơ Google và dữ liệu người dùng khác. */
  function removeRetiredSampleAuth() {
    const removedEmails = new Set();
    const storedUsers = readStorage('confguide_users', []);
    const users = Array.isArray(storedUsers) ? storedUsers : [];
    const session = readStorage('confguide_current_user', null);
    const emailKey = user => String(user?.email || '').trim().toLowerCase();

    const updatedUsers = [];
    let changed = false;
    for (const user of users) {
      if (isRetiredSampleAccount(user)) {
        removedEmails.add(emailKey(user));
        changed = true;
      } else if (user?.id === RETIRED_SAMPLE_ID && Object.hasOwn(user, 'passwordHash')) {
        // Hồ sơ Google có thể đã kế thừa mã băm từ bản ghi mẫu cùng email.
        const { passwordHash: _retiredHash, ...googleUser } = user;
        updatedUsers.push(googleUser);
        changed = true;
      } else {
        updatedUsers.push(user);
      }
    }
    if (changed) writeStorage('confguide_users', updatedUsers);

    try {
      if (isRetiredSampleAccount(session)) {
        removedEmails.add(emailKey(session));
        localStorage.removeItem('confguide_current_user');
      }
      if (removedEmails.size === 0) return;
      const rememberedKey = 'confGuideRememberedEmail';
      const remembered = localStorage.getItem(rememberedKey)?.trim().toLowerCase();
      if (remembered && removedEmails.has(remembered) && !updatedUsers.some(user => emailKey(user) === remembered)) {
        localStorage.removeItem(rememberedKey);
      }
    } catch {
      // Trình duyệt có thể chặn truy cập localStorage.
    }
  }

  /**
   * Đọc phiên đăng nhập hiện tại từ localStorage.
   * @returns {Object|null} Thông tin người dùng hoặc null nếu chưa đăng nhập.
   */
  function getCurrentUser() {
    const user = readStorage('confguide_current_user', null);
    if (!user || typeof user !== 'object' || isRetiredSampleAccount(user)) return null;
    const hasIdentity = Boolean(user.id || user.email || user.username);
    return hasIdentity ? user : null;
  }

  /**
   * Kiểm tra người dùng hiện tại đã đăng nhập hợp lệ hay chưa.
   * @returns {boolean} True nếu đã xác thực.
   */
  function isUserAuthenticated() {
    return Boolean(getCurrentUser());
  }

  /**
   * Tạo khóa lưu trữ danh sách hội nghị đã lưu gắn theo người dùng đã đăng nhập.
   * Trả về chuỗi rỗng nếu chưa đăng nhập (tuyệt đối không lưu cho khách).
   * @param {boolean} [useEmailFallback=false] Cho phép fallback theo email/username khi user chưa có id.
   * @returns {string} Tên khóa lưu trữ trong localStorage hoặc chuỗi rỗng nếu chưa xác thực.
   */
  function getSavedStorageKey(useEmailFallback = false) {
    const user = getCurrentUser();
    if (!user) return '';
    const userKey = user.id || (useEmailFallback ? (user.email || user.username) : '') || user.username;
    return userKey ? `confguide_saved_${userKey}` : '';
  }

  /**
   * Đọc danh sách ID hội nghị đã lưu của người dùng đã đăng nhập.
   * Người chưa đăng nhập luôn nhận mảng rỗng.
   * @param {boolean} [useEmailFallback=false] Cho phép fallback theo email/username khi user chưa có id.
   * @returns {Array<string>} Mảng ID hội nghị đã lưu.
   */
  function getSavedConferenceIds(useEmailFallback = false) {
    const key = getSavedStorageKey(useEmailFallback);
    if (!key) return [];
    const list = readStorage(key, []);
    return Array.isArray(list) ? list.map(id => String(id)) : [];
  }

  /**
   * Ghi đè danh sách ID hội nghị đã lưu vào localStorage kèm kiểm tra quyền truy cập.
   * Từ chối thao tác và trả về false nếu chưa đăng nhập.
   * @param {Array<string>} ids Danh sách ID hội nghị cần lưu.
   * @param {boolean} [useEmailFallback=false] Cho phép fallback khóa user.
   * @returns {boolean} True nếu hợp lệ và ghi thành công; false nếu chưa đăng nhập hoặc lỗi ghi.
   */
  function setSavedConferenceIds(ids, useEmailFallback = false) {
    const key = getSavedStorageKey(useEmailFallback);
    if (!key) return false;
    const clean = Array.isArray(ids) ? ids.map(id => String(id).trim()).filter(Boolean) : [];
    return writeStorage(key, clean);
  }

  /**
   * Hiển thị thông báo và hộp thoại yêu cầu đăng nhập khi khách nhấn chức năng theo dõi hội nghị.
   * Sau khi người dùng chọn "Đăng nhập ngay", điều hướng kèm `?redirect=...` để quay lại đúng trang cũ.
   * @param {Object} [options={}] Tùy chọn đường dẫn quay lại sau đăng nhập.
   * @returns {Promise<boolean>} Promise trả về true nếu người dùng chọn chuyển sang trang đăng nhập.
   */
  async function promptLoginForTracking(options = {}) {
    const currentTarget = options.redirectUrl
      || `${getCurrentPage()}${window.location.search || ''}${window.location.hash || ''}`;
    const loginUrl = `login.html?redirect=${encodeURIComponent(currentTarget)}`;

    if (!document.body) {
      window.location.assign(loginUrl);
      return true;
    }

    const confirmed = await showConfirmModal(
      'Chỉ tài khoản đã đăng nhập mới có thể lưu và theo dõi hội nghị. Bạn có muốn đăng nhập ngay để tiếp tục không?',
      {
        title: 'Yêu cầu đăng nhập',
        confirmText: 'Đăng nhập ngay',
        cancelText: 'Để sau',
        danger: false
      }
    );

    if (confirmed) {
      window.location.assign(loginUrl);
    }
    return confirmed;
  }

  /**
   * Thực hiện bật/tắt trạng thái theo dõi một hội nghị có kiểm tra xác thực tài khoản ở lớp dữ liệu.
   * Không cho phép thêm/xóa nếu người dùng chưa đăng nhập.
   * @param {string} confId Mã hội nghị.
   * @param {Object} [options={}] Tùy chọn chuyển hướng khi yêu cầu đăng nhập.
   * @returns {{ ok: boolean, requiresAuth: boolean, isSaved: boolean }} Kết quả thao tác.
   */
  function toggleSavedConference(confId, options = {}) {
    if (!confId) return { ok: false, requiresAuth: false, isSaved: false };
    if (!isUserAuthenticated()) {
      promptLoginForTracking(options);
      return { ok: false, requiresAuth: true, isSaved: false };
    }

    const targetId = String(confId);
    const current = getSavedConferenceIds(false);
    const exists = current.includes(targetId);
    const next = exists
      ? current.filter(id => id !== targetId)
      : [...current, targetId];

    const written = setSavedConferenceIds(next, false);
    if (!written) {
      showToast('Không thể cập nhật danh sách trong bộ nhớ trình duyệt.', 'error');
      return { ok: false, requiresAuth: false, isSaved: exists };
    }
    return { ok: true, requiresAuth: false, isSaved: !exists };
  }

  /**
   * Bảo vệ các trang yêu cầu đăng nhập; điều hướng về login.html nếu chưa xác thực.
   * @param {string} currentPage Tên trang hiện tại.
   * @returns {boolean} True nếu được phép truy cập trang.
   */
  function checkAuthGuard(currentPage) {
    const protectedPages = ['profile.html'];
    if (protectedPages.includes(currentPage) && !getCurrentUser()) {
      const redirectParam = encodeURIComponent(currentPage + window.location.search);
      window.location.replace(`login.html?redirect=${redirectParam}`);
      return false;
    }
    return true;
  }

  /**
   * Tạo HTML logo thương hiệu ConfGuide dùng chung cho Header và Footer.
   * @param {string} [extraClass=''] Lớp CSS bổ sung.
   * @returns {string} Chuỗi HTML thẻ <a> thương hiệu.
   */
  function renderBrandHtml(extraClass = '') {
    const gradCapSvg = `
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z"></path>
        <path d="M6 12v5c3 3 9 3 12 0v-5"></path>
      </svg>
    `;

    return `
      <a href="index.html" class="brand ${escapeHtml(extraClass)}" title="Về trang chủ ConfGuide">
        <div class="brand-icon-box" aria-hidden="true">
          ${gradCapSvg}
        </div>
        <div class="brand-copy">
          <strong>ConfGuide</strong>
          <small>Find the Right Place for Your Research</small>
        </div>
      </a>
    `;
  }

  /**
   * Tạo chuỗi HTML phần điều hướng người dùng đã đăng nhập (avatar + menu dropdown).
   * @param {Object} user - Thông tin tài khoản hiện tại.
   * @returns {string} Chuỗi HTML `.user-menu-wrapper`.
   */
  function renderLoggedInUserMenu(user) {
    const displayName = user.fullName || user.name || user.username || user.email || 'U';
    const initial = displayName.trim().charAt(0).toUpperCase() || 'U';
    const hasPhoto = Boolean(user.avatarUrl && typeof user.avatarUrl === 'string');
    const avatarContent = hasPhoto
      ? `<img src="${escapeHtml(user.avatarUrl)}" alt="${escapeHtml(displayName)}" `
      + `width="36" height="36" class="header-avatar-img js-avatar-img-fallback" `
      + `referrerpolicy="no-referrer" data-fallback-initial="${escapeHtml(initial)}">`
      : escapeHtml(initial);
    const thumbContent = hasPhoto
      ? `<img src="${escapeHtml(user.avatarUrl)}" alt="${escapeHtml(displayName)}" `
      + `width="44" height="44" class="dropdown-avatar-img js-avatar-img-fallback" `
      + `referrerpolicy="no-referrer" data-fallback-initial="${escapeHtml(initial)}">`
      : escapeHtml(initial);
    const userSubtitle = escapeHtml(user.email || user.username || '');

    return `
      <div class="user-menu-wrapper" id="userMenuWrapper">
        <button type="button" class="user-avatar-btn ${hasPhoto ? 'has-avatar-photo' : ''}" id="userAvatarBtn"
          aria-expanded="false" aria-haspopup="true"
          aria-label="Menu tài khoản của ${escapeHtml(displayName)}"
          title="Tài khoản (${escapeHtml(displayName)})">
          ${avatarContent}
        </button>
        <div class="user-dropdown-menu" id="userDropdownMenu" role="menu" aria-label="Menu người dùng">
          <div class="dropdown-user-header">
            <div class="dropdown-avatar-thumb ${hasPhoto ? 'has-avatar-photo' : ''}"
              aria-hidden="true">${thumbContent}</div>
            <div class="dropdown-user-info">
              <strong class="dropdown-user-name" title="${escapeHtml(displayName)}">${escapeHtml(displayName)}</strong>
              <span class="dropdown-user-email" title="${userSubtitle}">${userSubtitle}</span>
              <span class="dropdown-user-badge">Nhà nghiên cứu</span>
            </div>
          </div>
          <div class="dropdown-divider"></div>
          <div class="dropdown-menu-list">
            <a href="profile.html" class="dropdown-item" role="menuitem">
              <svg class="dropdown-item-icon" width="18" height="18" viewBox="0 0 24 24"
                fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
                stroke-linejoin="round" aria-hidden="true">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                <circle cx="12" cy="7" r="4"></circle>
              </svg>
              <span>Trang cá nhân</span>
            </a>
            <button type="button" class="dropdown-item" role="menuitem" id="openSettingsModalBtn">
              <svg class="dropdown-item-icon" width="18" height="18" viewBox="0 0 24 24"
                fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
                stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3"></circle>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
              </svg>
              <span>Cài đặt và quyền riêng tư</span>
            </button>
            <button type="button" class="dropdown-item" role="menuitem" id="openHelpModalBtn">
              <svg class="dropdown-item-icon" width="18" height="18" viewBox="0 0 24 24"
                fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
                stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10"></circle>
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
              </svg>
              <span>Trợ giúp và hỗ trợ</span>
            </button>
            <button type="button" class="dropdown-item" role="menuitem" id="openReportModalBtn">
              <svg class="dropdown-item-icon" width="18" height="18" viewBox="0 0 24 24"
                fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
                stroke-linejoin="round" aria-hidden="true">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                <line x1="12" y1="9" x2="12" y2="13"></line>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
              </svg>
              <span>Báo cáo sự cố</span>
            </button>
          </div>
          <div class="dropdown-divider"></div>
          <button type="button" class="dropdown-item dropdown-item-danger" id="navLogoutBtn" role="menuitem">
            <svg class="dropdown-item-icon" width="18" height="18" viewBox="0 0 24 24"
              fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
              stroke-linejoin="round" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
            <span>Đăng xuất</span>
          </button>
        </div>
      </div>
    `;
  }

  /**
   * Tạo tham số `?redirect=` an toàn cho nút Đăng nhập khi chuyển từ trang hiện tại.
   * @param {string} currentPage - Tên trang hiện tại.
   * @returns {string} Chuỗi query `?redirect=...` hoặc chuỗi rỗng.
   */
  function buildLoginRedirectParam(currentPage) {
    const isLoginPage = currentPage === 'login.html';
    const isRegisterPage = currentPage === 'register.html';
    const isNotFoundPage = currentPage === '404.html'
      || Boolean(document.body && document.body.dataset && document.body.dataset.page === '404');
    const shouldAppendRedirect = Boolean(
      currentPage && currentPage !== 'index.html' && !isLoginPage && !isRegisterPage && !isNotFoundPage
    );
    return shouldAppendRedirect ? `?redirect=${encodeURIComponent(currentPage)}` : '';
  }

  /**
   * Tạo HTML khối tài khoản (Menu Avatar hoặc nút Đăng nhập/Đăng ký) trên Header.
   * @param {string} currentPage - Tên trang hiện tại.
   * @param {Object|null} user - Người dùng đang đăng nhập.
   * @returns {string} Chuỗi HTML nút xác thực hoặc dropdown tài khoản.
   */
  function renderAuthButtons(currentPage, user) {
    if (user) return renderLoggedInUserMenu(user);

    const isLoginPage = currentPage === 'login.html';
    const isRegisterPage = currentPage === 'register.html';
    const redirectParam = buildLoginRedirectParam(currentPage);

    return `
      <div class="auth-buttons-group">
        <a href="login.html${redirectParam}"
          class="btn-header-login ${isLoginPage ? 'active' : ''}"
          ${isLoginPage ? 'aria-current="page"' : ''}>
          Đăng nhập
        </a>
        <a href="register.html"
          class="btn-header-register ${isRegisterPage ? 'active' : ''}"
          ${isRegisterPage ? 'aria-current="page"' : ''}>
          Đăng ký
        </a>
      </div>
    `;
  }

  const VALID_PREF_TOPIC_KEYS = new Set(PREFERENCE_TOPICS.map(item => item.key));
  const PREF_TOPIC_LABEL_MAP = PREFERENCE_TOPICS.reduce((acc, item) => {
    acc[item.key] = item.label;
    return acc;
  }, {});
  const TOPIC_SLUG_ALIAS_FALLBACK = {
    ai: 'tri-tue-nhan-tao',
    'artificial-intelligence': 'tri-tue-nhan-tao',
    ml: 'hoc-may',
    'machine-learning': 'hoc-may',
    'deep-learning': 'hoc-may',
    'data-science': 'khoa-hoc-du-lieu',
    'big-data': 'du-lieu-lon',
    network: 'mang-may-tinh',
    networks: 'mang-may-tinh',
    iot: 'iot',
    security: 'an-toan-thong-tin',
    'cyber-security': 'an-toan-thong-tin',
    vision: 'thi-giac-may-tinh',
    'computer-vision': 'thi-giac-may-tinh',
    cv: 'thi-giac-may-tinh',
    software: 'cong-nghe-phan-mem',
    'software-engineering': 'cong-nghe-phan-mem',
    'web-development': 'cong-nghe-phan-mem',
    'web-programming': 'cong-nghe-phan-mem',
    'khoa-hoc-may-tinh': 'cntt-tong-hop',
    'computer-science': 'cntt-tong-hop',
    nlp: 'xu-ly-ngon-ngu-tu-nhien',
    'natural-language-processing': 'xu-ly-ngon-ngu-tu-nhien',
    robotics: 'robot',
    cloud: 'dien-toan-dam-may',
    'cloud-computing': 'dien-toan-dam-may',
    hci: 'tuong-tac-nguoi-may'
  };

  /** Ngưỡng độ tin cậy tối thiểu (%) để hệ thống đề xuất tự động lĩnh vực thay vì chuyển sang chọn thủ công */
  const DOMAIN_CONFIDENCE_THRESHOLD = 60;

  let layoutModalsPromise = null;

  /**
   * Tải trễ (lazy-load) module hộp thoại toàn cục (`assets/js/core/layout-modals.js`) đúng một lần
   * theo nhu cầu (khi mở Cài đặt/Trợ giúp/Báo cáo/Khảo sát hoặc onboarding), giữ luồng blocking CSS/JS gọn nhẹ.
   * @returns {Promise<Object|null>} API điều khiển modal (`window.ConfGuideModals`).
   */
  function ensureLayoutModalsLoaded() {
    if (window.ConfGuideModals && typeof window.ConfGuideModals.openLayoutModal === 'function') {
      return Promise.resolve(window.ConfGuideModals);
    }
    if (layoutModalsPromise) return layoutModalsPromise;

    layoutModalsPromise = new Promise((resolve, reject) => {
      const mountAndResolve = () => {
        if (window.ConfGuideModals && typeof window.ConfGuideModals.mount === 'function') {
          window.ConfGuideModals.mount(getCurrentUser());
        }
        resolve(window.ConfGuideModals || null);
      };

      const existing = document.querySelector('script[data-confguide-modals="true"]');
      if (existing) {
        if (existing.dataset.loaded === 'true') {
          mountAndResolve();
          return;
        }
        existing.addEventListener('load', mountAndResolve, { once: true });
        existing.addEventListener('error', () => {
          layoutModalsPromise = null;
          reject(new Error('Không thể tải module modal dùng chung.'));
        }, { once: true });
        return;
      }

      const script = document.createElement('script');
      script.src = 'assets/js/core/layout-modals.js';
      script.async = true;
      script.dataset.confguideModals = 'true';
      script.addEventListener('load', () => {
        script.dataset.loaded = 'true';
        mountAndResolve();
      }, { once: true });
      script.addEventListener('error', () => {
        layoutModalsPromise = null;
        reject(new Error('Không thể tải module modal dùng chung.'));
      }, { once: true });
      document.head.appendChild(script);
    });

    return layoutModalsPromise;
  }

  /**
   * Chuyển đổi tên hoặc cụm lĩnh vực sang khóa slug chuẩn khớp bộ lọc Tra cứu (hỗ trợ đ/Đ).
   * @param {string} text - Chuỗi tên lĩnh vực.
   * @returns {string} Khóa slug kebab-case.
   */
  function toCanonicalTopicSlug(text) {
    if (window.ConfGuideSearchCore && typeof window.ConfGuideSearchCore.toTopicSlug === 'function') {
      return window.ConfGuideSearchCore.toTopicSlug(text);
    }
    return normalizeLookupText(text).replace(/ /g, '-');
  }

  /**
   * Phân tích chuỗi `fieldsOfInterest` trong hồ sơ tài khoản thành danh sách khóa lĩnh vực chuẩn hợp lệ.
   * Tái sử dụng `ConfGuideSearchCore.normalizeTopicFields` khi sẵn có để khớp 1:1 với trang Tra cứu.
   * @param {string|Array<string>} fieldsInput - Chuỗi hoặc mảng lĩnh vực từ hồ sơ tài khoản.
   * @returns {Array<string>} Mảng khóa slug lĩnh vực duy nhất hợp lệ.
   */
  function parseTopicKeysFromText(fieldsInput) {
    if (!fieldsInput) return [];
    const seen = new Set();
    const keys = [];
    const pushIfValid = key => {
      if (VALID_PREF_TOPIC_KEYS.has(key) && !seen.has(key)) {
        seen.add(key);
        keys.push(key);
      }
    };

    if (window.ConfGuideSearchCore && typeof window.ConfGuideSearchCore.normalizeTopicFields === 'function') {
      window.ConfGuideSearchCore.normalizeTopicFields(fieldsInput).forEach(item => {
        if (item && item.key) pushIfValid(item.key);
      });
      return keys;
    }

    const rawPieces = Array.isArray(fieldsInput)
      ? fieldsInput
      : String(fieldsInput).split(/(?:\s*[,;/&\n]+\s*|\s+và\s+)/gi);
    rawPieces.forEach(part => {
      const slug = toCanonicalTopicSlug(part);
      if (!slug) return;
      const mapped = TOPIC_SLUG_ALIAS_FALLBACK[slug] || slug;
      pushIfValid(mapped);
    });
    return keys;
  }

  /**
   * Trích xuất danh sách nhãn hiển thị lĩnh vực từ trường `fieldsOfInterest` của hồ sơ.
   * Các lĩnh vực chuẩn hóa trả về nhãn chuẩn tiếng Việt; giá trị tùy biến vẫn được giữ nguyên để hiển thị trung thực.
   * @param {string|Array<string>} fieldsInput - Chuỗi hoặc mảng lĩnh vực từ hồ sơ tài khoản.
   * @returns {Array<string>} Danh sách nhãn lĩnh vực không trùng lặp.
   */
  function parseTopicDisplayLabelsFromText(fieldsInput) {
    if (!fieldsInput) return [];
    const pieces = Array.isArray(fieldsInput)
      ? fieldsInput
      : String(fieldsInput).split(/(?:\s*[,;\n]+\s*)/g);
    const seen = new Set();
    const labels = [];
    pieces.forEach(part => {
      const clean = String(part || '').trim();
      if (!clean) return;
      const matchedKeys = parseTopicKeysFromText(clean);
      if (matchedKeys.length > 0) {
        matchedKeys.forEach(key => {
          const canonLabel = PREF_TOPIC_LABEL_MAP[key] || clean;
          const norm = canonLabel.toLowerCase();
          if (!seen.has(norm)) {
            seen.add(norm);
            labels.push(canonLabel);
          }
        });
        return;
      }
      const normRaw = clean.toLowerCase();
      if (!seen.has(normRaw)) {
        seen.add(normRaw);
        labels.push(clean);
      }
    });
    return labels;
  }

  /**
   * Kiểm tra một bản ghi trong `confguide_users` có khớp với phiên đăng nhập hiện tại hay không.
   * @param {Object|null} candidate - Bản ghi người dùng trong danh sách tài khoản.
   * @param {Object|null} activeUser - Phiên người dùng hiện tại.
   * @returns {boolean} True nếu cùng một tài khoản.
   */
  function isMatchingStoredAccount(candidate, activeUser) {
    if (!candidate || typeof candidate !== 'object' || !activeUser || typeof activeUser !== 'object') return false;
    if (candidate.id && activeUser.id && String(candidate.id) === String(activeUser.id)) return true;
    if (candidate.username && activeUser.username
      && String(candidate.username).toLowerCase() === String(activeUser.username).toLowerCase()) {
      return true;
    }
    if (candidate.email && activeUser.email
      && String(candidate.email).toLowerCase() === String(activeUser.email).toLowerCase()) {
      return true;
    }
    return false;
  }

  /**
   * Lấy chuỗi `fieldsOfInterest` gắn với tài khoản đang đăng nhập (`confguide_current_user` làm nguồn chính,
   * đồng bộ từ `confguide_users` nếu cần). Trả về chuỗi rỗng nếu chưa đăng nhập.
   * @returns {string} Chuỗi lĩnh vực nghiên cứu của tài khoản hoặc chuỗi rỗng.
   */
  function getUserResearchFieldsText() {
    const user = getCurrentUser();
    if (!user) return '';
    if (typeof user.fieldsOfInterest === 'string') {
      return user.fieldsOfInterest.trim();
    }
    const users = readStorage('confguide_users', []);
    if (Array.isArray(users)) {
      const matched = users.find(candidate => isMatchingStoredAccount(candidate, user));
      if (matched && typeof matched.fieldsOfInterest === 'string') {
        return matched.fieldsOfInterest.trim();
      }
    }
    return '';
  }

  /**
   * Chuẩn hóa một bản ghi lĩnh vực nghiên cứu trong danh sách quản lý của người dùng (`researchDomains`).
   * @param {Object|string|null} rawDomain - Dữ liệu lĩnh vực thô.
   * @param {number} [idx=0] - Chỉ số dự phòng tạo ID.
   * @returns {{
   *   id: string, key: string, label: string, priority: 'primary'|'normal',
   *   source: 'serpapi'|'scholar'|'orcid'|'semantic_scholar'|'confguide_saved'|'manual'|'custom',
   *   confidence: number|null, originalInterest: string, updatedAt: string
   * }|null} Bản ghi chuẩn hóa hoặc null nếu khóa không hợp lệ.
   */
  function normalizeManagedDomainItem(rawDomain, idx = 0) {
    if (!rawDomain) return null;
    if (typeof rawDomain === 'string') {
      const keys = parseTopicKeysFromText(rawDomain);
      const key = keys[0] || '';
      if (!VALID_PREF_TOPIC_KEYS.has(key)) return null;
      const canonLabel = PREF_TOPIC_LABEL_MAP[key] || key;
      const cleanRaw = rawDomain.trim();
      const isCustom = Boolean(cleanRaw && cleanRaw.toLowerCase() !== canonLabel.toLowerCase());
      return {
        id: `dom_${key}_${idx}`,
        key,
        label: isCustom ? cleanRaw : canonLabel,
        priority: 'normal',
        source: isCustom ? 'custom' : 'manual',
        confidence: null,
        originalInterest: '',
        updatedAt: ''
      };
    }

    if (typeof rawDomain !== 'object') return null;
    let key = String(rawDomain.key || '').trim();
    if (!VALID_PREF_TOPIC_KEYS.has(key)) {
      const mapped = TOPIC_SLUG_ALIAS_FALLBACK[toCanonicalTopicSlug(key)] || '';
      key = VALID_PREF_TOPIC_KEYS.has(mapped) ? mapped : '';
    }
    if (!key) return null;

    const rawLabel = String(rawDomain.label || '').trim();
    const label = rawLabel || PREF_TOPIC_LABEL_MAP[key] || key;
    const priority = rawDomain.priority === 'primary' ? 'primary' : 'normal';
    const rawSource = String(rawDomain.source || '').trim().toLowerCase();
    const recognizedSources = new Set([
      'serpapi',
      'scholar',
      'orcid',
      'semantic_scholar',
      'confguide_saved',
      'custom',
      'manual'
    ]);
    const source = recognizedSources.has(rawSource)
      ? rawSource
      : (label.toLowerCase() !== (PREF_TOPIC_LABEL_MAP[key] || '').toLowerCase() ? 'custom' : 'manual');
    const confNum = Number(rawDomain.confidence);
    const confidence = Number.isFinite(confNum) && confNum > 0 ? Math.min(100, Math.round(confNum)) : null;

    const rawOrigInterest = rawDomain.originalInterest;
    let cleanOrigInterest = (rawOrigInterest && typeof rawOrigInterest === 'object')
      ? String(rawOrigInterest.name || rawOrigInterest.displayName || '').trim()
      : String(rawOrigInterest || '').trim();
    if (cleanOrigInterest === '[object Object]') {
      cleanOrigInterest = '';
    }

    return {
      id: String(rawDomain.id || `dom_${key}_${idx}`).trim(),
      key,
      label,
      priority,
      source,
      confidence,
      originalInterest: cleanOrigInterest,
      updatedAt: typeof rawDomain.updatedAt === 'string' ? rawDomain.updatedAt : ''
    };
  }

  /**
   * Đọc danh sách lĩnh vực nghiên cứu chi tiết (`researchDomains`) gắn với tài khoản đang đăng nhập.
   * Tự động suy xuất từ `fieldsOfInterest` nếu tài khoản cũ chưa có trường `researchDomains`.
   * @returns {Array<Object>} Danh sách lĩnh vực đã chuẩn hóa.
   */
  function getUserResearchDomains() {
    const activeUser = getCurrentUser();
    if (!activeUser) return [];

    let rawList = Array.isArray(activeUser.researchDomains) ? activeUser.researchDomains : null;
    if (!rawList) {
      const users = readStorage('confguide_users', []);
      if (Array.isArray(users)) {
        const matched = users.find(candidate => isMatchingStoredAccount(candidate, activeUser));
        if (matched && Array.isArray(matched.researchDomains)) {
          rawList = matched.researchDomains;
        }
      }
    }

    const normalized = [];
    const seenIds = new Set();

    if (Array.isArray(rawList)) {
      rawList.forEach((item, idx) => {
        const clean = normalizeManagedDomainItem(item, idx);
        if (!clean || seenIds.has(clean.id)) return;
        seenIds.add(clean.id);
        normalized.push(clean);
      });
      return normalized;
    }

    // Tự động chuyển đổi từ chuỗi fieldsOfInterest của tài khoản cũ
    const fallbackKeys = parseTopicKeysFromText(getUserResearchFieldsText());
    fallbackKeys.forEach((key, idx) => {
      const clean = normalizeManagedDomainItem({
        id: `dom_${key}_${idx}`,
        key,
        label: PREF_TOPIC_LABEL_MAP[key] || key,
        priority: 'normal',
        source: 'manual'
      }, idx);
      if (clean && !seenIds.has(clean.id)) {
        seenIds.add(clean.id);
        normalized.push(clean);
      }
    });
    return normalized;
  }

  /**
   * Lưu toàn bộ danh sách lĩnh vực chi tiết (`researchDomains`) của tài khoản đang đăng nhập,
   * đồng bộ ngược về `fieldsOfInterest`, `confguide_current_user`, `confguide_users` và phát sự kiện cập nhật.
   * @param {Array<Object>} domainsList - Mảng bản ghi lĩnh vực cần lưu.
   * @param {{ silent?: boolean }} [options={}] - Tùy chọn không phát sự kiện khi gọi lồng.
   * @returns {{
   *   ok: boolean, requiresAuth: boolean, domains: Array<Object>,
   *   keys: Array<string>, labels: Array<string>, fieldsOfInterest: string
   * }} Kết quả lưu dữ liệu.
   */
  function setUserResearchDomains(domainsList, options = {}) {
    const activeUser = getCurrentUser();
    if (!activeUser) {
      return { ok: false, requiresAuth: true, domains: [], keys: [], labels: [], fieldsOfInterest: '' };
    }

    const cleanDomains = [];
    const seenIds = new Set();
    const seenCanonicalPairs = new Set();

    (Array.isArray(domainsList) ? domainsList : []).forEach((item, idx) => {
      const clean = normalizeManagedDomainItem(item, idx);
      if (!clean) return;
      const pairKey = `${clean.key}::${clean.label.toLowerCase()}`;
      if (seenCanonicalPairs.has(pairKey)) return;
      seenCanonicalPairs.add(pairKey);
      let safeId = clean.id;
      while (seenIds.has(safeId)) {
        safeId = `${clean.id}_${idx}`;
      }
      seenIds.add(safeId);
      cleanDomains.push(Object.assign({}, clean, {
        id: safeId,
        updatedAt: clean.updatedAt || new Date().toISOString()
      }));
    });

    // Sắp xếp ưu tiên cao lên trước, giữ ổn định thứ tự còn lại
    cleanDomains.sort((a, b) => Number(b.priority === 'primary') - Number(a.priority === 'primary'));

    const uniqueKeys = [];
    const seenKeys = new Set();
    const uniqueLabels = [];
    const seenLabels = new Set();

    cleanDomains.forEach(item => {
      if (!seenKeys.has(item.key)) {
        seenKeys.add(item.key);
        uniqueKeys.push(item.key);
      }
      const normLbl = item.label.toLowerCase();
      if (!seenLabels.has(normLbl)) {
        seenLabels.add(normLbl);
        uniqueLabels.push(item.label);
      }
    });

    const fieldsText = uniqueLabels.join(', ');
    const syncStamp = new Date().toISOString();
    const updatedCurrentUser = Object.assign({}, activeUser, {
      researchDomains: cleanDomains,
      fieldsOfInterest: fieldsText,
      fieldsUpdatedAt: syncStamp
    });
    writeStorage('confguide_current_user', updatedCurrentUser);

    const users = readStorage('confguide_users', []);
    if (Array.isArray(users)) {
      let modified = false;
      const nextUsers = users.map(candidate => {
        if (!isMatchingStoredAccount(candidate, updatedCurrentUser)) return candidate;
        modified = true;
        return Object.assign({}, candidate, {
          researchDomains: cleanDomains,
          fieldsOfInterest: fieldsText,
          fieldsUpdatedAt: syncStamp
        });
      });
      if (modified) {
        writeStorage('confguide_users', nextUsers);
      }
    }

    if (!options.skipBackendSync) {
      syncUserFieldsToBackend(updatedCurrentUser, cleanDomains);
    }

    updateSettingsPrefSummary();
    if (!options.silent) {
      try {
        window.dispatchEvent(new CustomEvent('confguide:preferences-changed', {
          detail: getUserPreferences()
        }));
      } catch {
        /* Bỏ qua nếu môi trường không hỗ trợ CustomEvent */
      }
    }

    return {
      ok: true,
      requiresAuth: false,
      domains: cleanDomains,
      keys: uniqueKeys,
      labels: uniqueLabels,
      fieldsOfInterest: fieldsText
    };
  }

  /**
   * Xóa một lĩnh vực nghiên cứu theo ID khỏi hồ sơ người dùng đang đăng nhập.
   * @param {string} domainId - Mã ID bản ghi lĩnh vực cần xóa.
   * @returns {Object} Kết quả từ `setUserResearchDomains`.
   */
  function removeUserResearchDomain(domainId) {
    const targetId = String(domainId || '').trim();
    const nextList = getUserResearchDomains().filter(item => item.id !== targetId);
    return setUserResearchDomains(nextList);
  }

  /**
   * Lấy danh sách khóa lĩnh vực nghiên cứu (slug) gắn với tài khoản đang đăng nhập.
   * Luôn trả về `[]` khi người dùng chưa đăng nhập.
   * @returns {Array<string>} Danh sách khóa lĩnh vực của tài khoản hiện tại.
   */
  function getUserResearchTopicKeys() {
    if (!isUserAuthenticated()) return [];
    const domains = getUserResearchDomains();
    if (domains.length > 0) {
      const keys = [];
      const seen = new Set();
      domains.forEach(item => {
        if (item && VALID_PREF_TOPIC_KEYS.has(item.key) && !seen.has(item.key)) {
          seen.add(item.key);
          keys.push(item.key);
        }
      });
      if (keys.length > 0) return keys;
    }
    return parseTopicKeysFromText(getUserResearchFieldsText());
  }

  /**
   * Lấy danh sách nhãn lĩnh vực nghiên cứu gắn với tài khoản đang đăng nhập.
   * Luôn trả về `[]` khi người dùng chưa đăng nhập.
   * @returns {Array<string>} Danh sách nhãn lĩnh vực để hiển thị.
   */
  function getUserResearchTopicLabels() {
    if (!isUserAuthenticated()) return [];
    const domains = getUserResearchDomains();
    if (domains.length > 0) {
      const labels = [];
      const seen = new Set();
      domains.forEach(item => {
        const lbl = item && String(item.label || '').trim();
        if (lbl && !seen.has(lbl.toLowerCase())) {
          seen.add(lbl.toLowerCase());
          labels.push(lbl);
        }
      });
      if (labels.length > 0) return labels;
    }
    return parseTopicDisplayLabelsFromText(getUserResearchFieldsText());
  }

  /**
   * Cập nhật danh sách khóa lĩnh vực chuẩn vào tài khoản đang đăng nhập,
   * vẫn giữ nguyên nhãn tùy chỉnh/độ ưu tiên cho các khóa đang tồn tại.
   * @param {Array<string>} topicKeys - Danh sách khóa lĩnh vực muốn lưu.
   * @param {{ silent?: boolean }} [options={}] - Tùy chọn không phát sự kiện nếu đang gộp lưu cùng prefs.
   * @returns {{
   *   ok: boolean, requiresAuth: boolean, keys: Array<string>,
   *   labels: Array<string>, fieldsOfInterest: string, domains: Array<Object>
   * }} Kết quả thao tác.
   */
  function setUserResearchTopicKeys(topicKeys, options = {}) {
    const activeUser = getCurrentUser();
    if (!activeUser) {
      return { ok: false, requiresAuth: true, keys: [], labels: [], fieldsOfInterest: '', domains: [] };
    }

    const inputSet = new Set(
      Array.isArray(topicKeys) ? topicKeys.map(item => String(item || '').trim()).filter(Boolean) : []
    );
    const existingDomains = getUserResearchDomains();
    const keptDomains = existingDomains.filter(item => inputSet.has(item.key));
    const keptKeySet = new Set(keptDomains.map(item => item.key));

    const addedDomains = PREFERENCE_TOPICS
      .map(item => item.key)
      .filter(key => inputSet.has(key) && !keptKeySet.has(key))
      .map((key, idx) => ({
        id: `dom_${key}_${Date.now()}_${idx}`,
        key,
        label: PREF_TOPIC_LABEL_MAP[key] || key,
        priority: 'normal',
        source: 'manual',
        confidence: null,
        originalInterest: ''
      }));

    return setUserResearchDomains([...keptDomains, ...addedDomains], options);
  }

  /**
   * Đọc và chuẩn hóa tùy chọn người dùng từ `confguide_user_preferences` kết hợp nguồn lĩnh vực
   * gắn với tài khoản đang đăng nhập (`confguide_current_user.fieldsOfInterest`).
   * @returns {{
   *   aoe: boolean, countdown: boolean, topics: string[],
   *   bannerDismissed: boolean, onboardingCompleted: boolean, updatedAt: string
   * }}
   */
  function getUserPreferences() {
    const raw = readStorage('confguide_user_preferences', {});
    const safeObj = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    return {
      aoe: safeObj.aoe !== false,
      countdown: safeObj.countdown !== false,
      topics: getUserResearchTopicKeys(),
      bannerDismissed: Boolean(safeObj.bannerDismissed),
      onboardingCompleted: Boolean(safeObj.onboardingCompleted),
      updatedAt: typeof safeObj.updatedAt === 'string' ? safeObj.updatedAt : ''
    };
  }

  /**
   * Cập nhật tóm tắt lĩnh vực quan tâm hiển thị bên trong modal Cài đặt toàn cục.
   */
  function updateSettingsPrefSummary() {
    const summaryEl = document.getElementById('globalPrefPersonalSummary');
    if (!summaryEl) return;
    const prefs = getUserPreferences();
    const customLabels = getUserResearchTopicLabels();
    const topicLabels = customLabels.length > 0
      ? customLabels
      : prefs.topics.map(key => PREF_TOPIC_LABEL_MAP[key] || key);
    if (topicLabels.length === 0) {
      summaryEl.textContent = 'Chưa chọn lĩnh vực nghiên cứu quan tâm.';
      return;
    }
    const preview = topicLabels.slice(0, 3).join(', ');
    const extra = topicLabels.length > 3 ? ` (+${topicLabels.length - 3})` : '';
    summaryEl.textContent = `Đã chọn ${topicLabels.length} lĩnh vực: ${preview}${extra}`;
  }

  /**
   * Hợp nhất và lưu thay đổi vào `confguide_user_preferences` (và đồng bộ `fieldsOfInterest` của tài khoản
   * nếu đã đăng nhập), đồng thời phát sự kiện cập nhật toàn trang.
   * @param {Object} [patch={}] - Các trường tùy chọn cần cập nhật.
   * @returns {Object} Đối tượng tùy chọn đã chuẩn hóa sau khi lưu.
   */
  function saveUserPreferences(patch = {}) {
    const current = getUserPreferences();
    const safePatch = (patch && typeof patch === 'object' && !Array.isArray(patch)) ? patch : {};
    const merged = {
      ...current,
      ...safePatch,
      updatedAt: new Date().toISOString()
    };

    if (Object.prototype.hasOwnProperty.call(safePatch, 'topics') && isUserAuthenticated()) {
      setUserResearchTopicKeys(safePatch.topics, { silent: true });
    }

    const storedPrefs = {
      aoe: merged.aoe !== false,
      countdown: merged.countdown !== false,
      bannerDismissed: Boolean(merged.bannerDismissed),
      onboardingCompleted: Boolean(merged.onboardingCompleted),
      updatedAt: merged.updatedAt
    };
    writeStorage('confguide_user_preferences', storedPrefs);

    const nextPrefs = {
      ...storedPrefs,
      topics: getUserResearchTopicKeys()
    };
    updateSettingsPrefSummary();
    try {
      window.dispatchEvent(new CustomEvent('confguide:preferences-changed', { detail: nextPrefs }));
    } catch {
      /* Bỏ qua nếu môi trường không hỗ trợ CustomEvent */
    }
    return nextPrefs;
  }

  /**
   * Mở modal toàn cục (tự động tải trễ module `layout-modals.js` ở lần gọi đầu tiên).
   * @param {string} modalId Mã id của phần tử modal.
   * @param {HTMLElement|null} [customReturnFocusEl=null] Phần tử ưu tiên khôi phục focus khi đóng.
   * @returns {Promise<void>}
   */
  function openLayoutModal(modalId, customReturnFocusEl = null) {
    const fallbackFocus = customReturnFocusEl instanceof HTMLElement
      ? customReturnFocusEl
      : (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    return ensureLayoutModalsLoaded()
      .then(mod => {
        if (mod && typeof mod.openLayoutModal === 'function') {
          mod.openLayoutModal(modalId, fallbackFocus);
        }
      })
      .catch(() => {
        showToast('Không thể tải hộp thoại, vui lòng thử lại.', 'error');
      });
  }

  /**
   * Đóng modal toàn cục nếu module modal đã được nạp.
   * @param {string} modalId Mã id của phần tử modal.
   */
  function closeLayoutModal(modalId) {
    if (window.ConfGuideModals && typeof window.ConfGuideModals.closeLayoutModal === 'function') {
      window.ConfGuideModals.closeLayoutModal(modalId);
    }
  }

  // Lưu focus trước lúc nạp module để modal có thể trả focus về nút mở.
  function openDeferredModal(method, options, errorMessage) {
    const safeOpts = options && typeof options === 'object' ? { ...options } : {};
    if (!safeOpts.returnFocusEl && document.activeElement instanceof HTMLElement) {
      safeOpts.returnFocusEl = document.activeElement;
    }
    return ensureLayoutModalsLoaded()
      .then(mod => mod?.[method]?.(safeOpts))
      .catch(() => showToast(errorMessage, 'error'));
  }

  function openPreferencesSurveyModal(options) {
    return openDeferredModal('openPreferencesSurveyModal', options, 'Không thể mở bảng chọn lĩnh vực, vui lòng thử lại.');
  }

  function openGoogleCrawlModal(options) {
    return openDeferredModal('openGoogleCrawlModal', options, 'Không thể mở hộp thoại nhận diện hồ sơ, vui lòng thử lại.');
  }

  /**
   * Phân tích lĩnh vực học thuật từ hồ sơ người dùng (chuyển tiếp sang module modal khi đã nạp).
   * @param {Object} userRecord Hồ sơ người dùng.
   * @param {Object} [options={}] Tùy chọn phân tích.
   * @returns {Object} Kết quả phân tích lĩnh vực hoặc fallback an toàn nếu chưa nạp module modal.
   */
  function analyzeUserAcademicDomains(userRecord, options = {}) {
    if (window.ConfGuideModals && typeof window.ConfGuideModals.analyzeUserAcademicDomains === 'function') {
      return window.ConfGuideModals.analyzeUserAcademicDomains(userRecord, options);
    }
    return {
      recognized: false,
      threshold: DOMAIN_CONFIDENCE_THRESHOLD,
      overallConfidence: 0,
      sourcesUsed: [],
      recommendedTopics: [],
      fallbackReason: 'module-not-loaded'
    };
  }

  /**
   * Thực hiện đăng xuất sau khi xác nhận bằng hộp thoại tùy chỉnh.
   */
  async function handleLogoutRequest() {
    const confirmed = await showConfirmModal(
      'Bạn có chắc chắn muốn đăng xuất khỏi tài khoản ConfGuide?',
      { title: 'Đăng xuất tài khoản', confirmText: 'Đăng xuất', cancelText: 'Ở lại', danger: true }
    );
    if (!confirmed) return;
    try {
      localStorage.removeItem('confguide_current_user');
    } catch (e) { }
    window.location.assign('login.html');
  }

  /**
   * Tạo chuỗi băm SHA-256 cho mật khẩu trong trình duyệt (fallback nguyên văn nếu không có subtle).
   * @param {string} plain Chuỗi mật khẩu gốc.
   * @returns {Promise<string>} Chuỗi hex SHA-256.
   */
  async function hashTextSha256(plain) {
    try {
      const encoder = new TextEncoder();
      const buf = await crypto.subtle.digest('SHA-256', encoder.encode(plain));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      return plain;
    }
  }

  /**
   * Khởi tạo HTML biểu tượng điều hướng Header (mặt trời, mặt trăng, menu di động).
   * @returns {{ sunSvg: string, moonSvg: string, hamburgerSvg: string }} Tập SVG Header.
   */
  function getHeaderIcons() {
    return {
      sunSvg: `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="5"></circle>
          <line x1="12" y1="1" x2="12" y2="3"></line>
          <line x1="12" y1="21" x2="12" y2="23"></line>
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
          <line x1="1" y1="12" x2="3" y2="12"></line>
          <line x1="21" y1="12" x2="23" y2="12"></line>
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
        </svg>
      `,
      moonSvg: `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
        </svg>
      `,
      hamburgerSvg: `
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="3" y1="12" x2="21" y2="12"></line>
          <line x1="3" y1="6" x2="21" y2="6"></line>
          <line x1="3" y1="18" x2="21" y2="18"></line>
        </svg>
      `
    };
  }

  /**
   * Tạo ngăn kéo điều hướng trên màn hình di động.
   * @param {boolean} isHome - Trang chủ.
   * @param {boolean} isSearch - Trang Tra cứu hoặc Chi tiết.
   * @param {boolean} isTracker - Trang Theo dõi hội nghị.
   * @param {boolean} isAbout - Trang Về chúng tôi.
   * @param {Object|null} user - Người dùng hiện tại.
   * @param {string} currentPage - Tên trang hiện tại.
   * @returns {string} Chuỗi HTML `.mobile-nav-drawer`.
   */
  function buildMobileDrawerHtml(isHome, isSearch, isTracker, isAbout, user, currentPage) {
    const redirectParam = buildLoginRedirectParam(currentPage);
    const userLinksHtml = user ? `
      <div class="mobile-menu-divider" role="separator"></div>
      <a href="profile.html" class="nav-link">Trang cá nhân</a>
      <button type="button" id="mobileSettingsBtn"
        class="nav-link mobile-menu-btn">Cài đặt và quyền riêng tư</button>
      <button type="button" id="mobileHelpBtn"
        class="nav-link mobile-menu-btn">Trợ giúp và hỗ trợ</button>
      <button type="button" id="mobileReportBtn"
        class="nav-link mobile-menu-btn">Báo cáo sự cố</button>
      <button type="button" id="mobileLogoutBtn"
        class="nav-link mobile-menu-btn mobile-menu-btn--danger">Đăng xuất</button>
    ` : `
      <div class="mobile-menu-divider mobile-auth-divider" role="separator"></div>
      <div class="mobile-auth-actions">
        <a href="login.html${redirectParam}" class="btn-header-login">Đăng nhập</a>
        <a href="register.html" class="btn-header-register">Đăng ký</a>
      </div>
    `;

    return `
      <div class="mobile-nav-drawer" id="mobileNavDrawer">
        ${userLinksHtml}
        <div class="mobile-menu-divider" role="separator"></div>
        <a href="index.html" class="nav-link ${isHome ? 'active' : ''}">Trang chủ</a>
        <a href="search.html" class="nav-link ${isSearch ? 'active' : ''}">Tra cứu</a>
        <a href="tracker.html" class="nav-link ${isTracker ? 'active' : ''}">Theo dõi hội nghị</a>
        <a href="about.html" class="nav-link ${isAbout ? 'active' : ''}">Về chúng tôi</a>
      </div>
    `;
  }

  /**
   * Render toàn bộ thanh Header, điều hướng chính, menu di động và modal toàn cục.
   * @param {string} currentPage - Tên tệp trang hiện tại.
   */
  function renderHeader(currentPage) {
    const headerContainer = document.getElementById('site-header');
    if (!headerContainer) return;

    const isAuthPage = currentPage === 'login.html' || currentPage === 'register.html';
    const user = getCurrentUser();
    const isHome = currentPage === 'index.html' || currentPage === '';
    const isSearch = currentPage === 'search.html' || currentPage === 'detail.html';
    const isTracker = currentPage === 'tracker.html' || currentPage === 'logs.html';
    const isAbout = currentPage === 'about.html';

    let storedTheme = 'light';
    try { storedTheme = localStorage.getItem('confguide_theme') || 'light'; } catch (e) { }
    const isDark = document.body.classList.contains('dark') || storedTheme === 'dark';

    const { sunSvg, moonSvg, hamburgerSvg } = getHeaderIcons();
    const navHtml = isAuthPage ? '' : `
      <nav class="main-nav" aria-label="Điều hướng chính">
        <a href="index.html" class="nav-link ${isHome ? 'active' : ''}">Trang chủ</a>
        <a href="search.html" class="nav-link ${isSearch ? 'active' : ''}">Tra cứu</a>
        <a href="tracker.html" class="nav-link ${isTracker ? 'active' : ''}">Theo dõi hội nghị</a>
        <a href="about.html" class="nav-link ${isAbout ? 'active' : ''}">Về chúng tôi</a>
      </nav>
    `;
    const hamburgerHtml = isAuthPage ? '' : `
      <button type="button" class="hamburger-btn" id="mobileMenuBtn"
        aria-label="Mở menu di động" aria-expanded="false">
        ${hamburgerSvg}
      </button>
    `;
    const mobileDrawerHtml = isAuthPage
      ? ''
      : buildMobileDrawerHtml(isHome, isSearch, isTracker, isAbout, user, currentPage);

    headerContainer.innerHTML = `
      <header class="site-header">
        <div class="container nav-wrap">
          ${renderBrandHtml()}
          ${navHtml}
          <div class="header-actions">
            <button type="button" class="theme-toggle-btn" id="themeToggleBtn"
              title="Chuyển chế độ sáng/tối" aria-label="Chuyển chế độ giao diện">
              ${isDark ? sunSvg : moonSvg}
            </button>
            ${renderAuthButtons(currentPage, user)}
            ${hamburgerHtml}
          </div>
        </div>
        ${mobileDrawerHtml}
      </header>
    `;

    bindHeaderEvents(headerContainer, user, sunSvg, moonSvg);
  }

  /**
   * Gắn sự kiện mở/đóng menu di động và chặn điều hướng trùng lặp tới trang hiện tại.
   * @param {HTMLElement} headerContainer - Phần tử chứa Header.
   */
  function bindMobileNavigationEvents(headerContainer) {
    const mobileBtn = document.getElementById('mobileMenuBtn');
    const mobileDrawer = document.getElementById('mobileNavDrawer');

    headerContainer.querySelectorAll('a[href]').forEach(link => {
      link.addEventListener('click', event => {
        const target = new URL(link.href, window.location.href);
        const isSameUrl = target.pathname.toLowerCase() === window.location.pathname.toLowerCase()
          && target.search === window.location.search
          && !target.hash;
        if (!isSameUrl) return;
        event.preventDefault();
        if (mobileDrawer) mobileDrawer.classList.remove('open');
        if (mobileBtn) mobileBtn.setAttribute('aria-expanded', 'false');
      });
    });

    if (!mobileBtn || !mobileDrawer) return;

    mobileBtn.addEventListener('click', e => {
      e.stopPropagation();
      const isOpen = mobileDrawer.classList.toggle('open');
      mobileBtn.setAttribute('aria-expanded', String(isOpen));
    });
    document.addEventListener('click', e => {
      if (!mobileDrawer.contains(e.target) && !mobileBtn.contains(e.target)) {
        mobileDrawer.classList.remove('open');
        mobileBtn.setAttribute('aria-expanded', 'false');
      }
    });
    const mobileLogoutBtn = document.getElementById('mobileLogoutBtn');
    if (mobileLogoutBtn) mobileLogoutBtn.addEventListener('click', handleLogoutRequest);
  }

  /**
   * Gắn sự kiện mở/đóng menu tài khoản dropdown và các nút kích hoạt modal toàn cục.
   * @param {Function} closeUserDropdown - Hàm đóng dropdown tài khoản và menu di động.
   */
  function bindAccountDropdownEvents(closeUserDropdown) {
    const modalTriggerPairs = [
      ['openSettingsModalBtn', 'globalSettingsModal'],
      ['mobileSettingsBtn', 'globalSettingsModal'],
      ['openHelpModalBtn', 'globalHelpModal'],
      ['mobileHelpBtn', 'globalHelpModal'],
      ['openReportModalBtn', 'globalReportModal'],
      ['mobileReportBtn', 'globalReportModal']
    ];
    modalTriggerPairs.forEach(([triggerId, modalId]) => {
      const el = document.getElementById(triggerId);
      if (!el) return;
      el.addEventListener('click', () => {
        closeUserDropdown();
        openLayoutModal(modalId);
      });
    });

    const userMenuWrapper = document.getElementById('userMenuWrapper');
    const userAvatarBtn = document.getElementById('userAvatarBtn');
    const userDropdownMenu = document.getElementById('userDropdownMenu');
    if (!userAvatarBtn || !userDropdownMenu) return;

    userAvatarBtn.addEventListener('click', e => {
      e.stopPropagation();
      const isOpen = userDropdownMenu.classList.toggle('show');
      userAvatarBtn.setAttribute('aria-expanded', String(isOpen));
    });
    document.addEventListener('click', e => {
      if (userMenuWrapper && !userMenuWrapper.contains(e.target)) closeUserDropdown();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && userDropdownMenu.classList.contains('show')) {
        closeUserDropdown();
        userAvatarBtn.focus();
      }
    });
    const navLogoutBtn = document.getElementById('navLogoutBtn');
    if (navLogoutBtn) {
      navLogoutBtn.addEventListener('click', () => {
        closeUserDropdown();
        handleLogoutRequest();
      });
    }
  }

  /**
   * Gắn xử lý dự phòng khi ảnh đại diện Google/ngoài tải thất bại (chuyển về ký tự viết tắt tên).
   * @param {HTMLElement|null} rootEl - Phần tử gốc chứa các thẻ ảnh `.js-avatar-img-fallback`.
   */
  function bindAvatarImageFallbacks(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll('img.js-avatar-img-fallback').forEach(img => {
      const revertToInitial = () => {
        const parent = img.parentElement;
        if (!parent) return;
        const fallbackChar = img.getAttribute('data-fallback-initial') || 'U';
        parent.classList.remove('has-avatar-photo');
        parent.textContent = fallbackChar;
      };
      img.addEventListener('error', revertToInitial, { once: true });
      if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) {
        revertToInitial();
      }
    });
  }

  /**
   * Gắn toàn bộ sự kiện tương tác trong Header, Dropdown, Mobile Drawer và Modal toàn cục.
   * @param {HTMLElement} headerContainer - Phần tử chứa Header.
   * @param {Object|null} user - Thông tin người dùng hiện tại.
   * @param {string} sunSvg - Biểu tượng SVG mặt trời.
   * @param {string} moonSvg - Biểu tượng SVG mặt trăng.
   */
  function bindHeaderEvents(headerContainer, user, sunSvg, moonSvg) {
    bindAvatarImageFallbacks(headerContainer);
    const themeBtn = document.getElementById('themeToggleBtn');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        const currentlyDark = document.body.classList.toggle('dark');
        try { localStorage.setItem('confguide_theme', currentlyDark ? 'dark' : 'light'); } catch (e) { }
        themeBtn.innerHTML = currentlyDark ? sunSvg : moonSvg;
      });
    }

    bindMobileNavigationEvents(headerContainer);


    const userAvatarBtn = document.getElementById('userAvatarBtn');
    const userDropdownMenu = document.getElementById('userDropdownMenu');
    const mobileBtn = document.getElementById('mobileMenuBtn');
    const mobileDrawer = document.getElementById('mobileNavDrawer');
    bindAccountDropdownEvents(() => {
      if (userDropdownMenu) userDropdownMenu.classList.remove('show');
      if (userAvatarBtn) userAvatarBtn.setAttribute('aria-expanded', 'false');
      if (mobileDrawer) mobileDrawer.classList.remove('open');
      if (mobileBtn) mobileBtn.setAttribute('aria-expanded', 'false');
    });

  }


  /**
   * Gửi góp ý nhanh từ chân trang, kiểm tra độ dài và giới hạn tần suất 10 giây.
   * @param {HTMLTextAreaElement} textarea - Ô nhập nội dung góp ý.
   * @param {HTMLElement} statusEl - Phần tử hiển thị thông báo kết quả gửi.
   */
  function submitFooterFeedback(textarea, statusEl) {
    const text = textarea.value.trim();
    if (text.length < 5) {
      statusEl.textContent = 'Vui lòng nhập góp ý từ 5 ký tự trở lên.';
      statusEl.className = 'footer-feedback-status error';
      return;
    }
    if (text.length > 500) {
      statusEl.textContent = 'Nội dung góp ý không được vượt quá 500 ký tự.';
      statusEl.className = 'footer-feedback-status error';
      return;
    }

    const now = Date.now();
    if (now - lastFeedbackSubmitTime < 10000) {
      const remainingSec = Math.ceil((10000 - (now - lastFeedbackSubmitTime)) / 1000);
      statusEl.textContent = `Vui lòng đợi ${remainingSec}s trước khi gửi tiếp.`;
      statusEl.className = 'footer-feedback-status error';
      return;
    }

    const user = getCurrentUser();
    const userId = user ? (user.id || user.username || user.email || 'user') : 'guest';
    const storedFeedbacks = readStorage('confguide_feedback', []);
    const safeFeedbacks = Array.isArray(storedFeedbacks) ? storedFeedbacks : [];

    safeFeedbacks.push({
      id: 'fb_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      text,
      userId,
      createdAt: new Date().toISOString()
    });

    if (!writeStorage('confguide_feedback', safeFeedbacks)) {
      statusEl.textContent = 'Không thể lưu góp ý. Vui lòng thử lại sau.';
      statusEl.className = 'footer-feedback-status error';
      return;
    }

    lastFeedbackSubmitTime = now;
    textarea.value = '';
    textarea.rows = 1;
    statusEl.textContent = 'Đã lưu góp ý trên trình duyệt này (bản demo). Cảm ơn bạn!';
    statusEl.className = 'footer-feedback-status success';

    setTimeout(() => {
      if (statusEl.className.includes('success')) {
        statusEl.textContent = '';
        statusEl.className = 'footer-feedback-status';
      }
    }, 5000);
  }

  /**
   * Khởi tạo biểu mẫu góp ý nhanh ở chân trang với kiểm tra độ dài và chống gửi lặp.
   */
  function initFooterFeedback() {
    const form = document.getElementById('footerFeedbackForm');
    const textarea = document.getElementById('footerFeedbackInput');
    const statusEl = document.getElementById('footerFeedbackStatus');
    if (!form || !textarea || !statusEl) return;

    textarea.addEventListener('input', function () {
      this.rows = 1;
      const estimatedRows = Math.round(Math.max(22, this.scrollHeight - 16) / 20);
      this.rows = Math.min(4, Math.max(1, estimatedRows));
    });

    textarea.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        submitFooterFeedback(textarea, statusEl);
      }
    });

    form.addEventListener('submit', e => {
      e.preventDefault();
      submitFooterFeedback(textarea, statusEl);
    });
  }

  /**
   * Tạo danh sách liên kết mạng xã hội cho cột Kết nối ở Footer.
   * @returns {string} Chuỗi HTML `.footer-social-list`.
   */
  function buildFooterSocialHtml() {
    const ghSvg = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.11.78-.25.78-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.47.11-3.06 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.77.11 3.06.74.8 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.07.78 2.15 0 1.55-.01 2.8-.01 3.18 0 .31.21.67.79.55C20.21 21.39 23.5 17.08 23.5 12 23.5 5.65 18.35.5 12 .5Z"/>
      </svg>
    `;
    const mailSvg = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="2" y="4" width="20" height="16" rx="2"></rect>
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path>
      </svg>
    `;
    const infoSvg = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="12" y1="16" x2="12" y2="12"></line>
        <line x1="12" y1="8" x2="12.01" y2="8"></line>
      </svg>
    `;
    const reportSvg = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"></path>
        <line x1="12" y1="9" x2="12" y2="13"></line>
        <line x1="12" y1="17" x2="12.01" y2="17"></line>
      </svg>
    `;

    return `
      <ul class="footer-social-list">
        <li>
          <a href="https://github.com/TaiUITK19/confeguide" target="_blank" rel="noopener noreferrer"
            class="footer-social-link" aria-label="Mã nguồn ConfGuide trên GitHub">
            ${ghSvg}<span>GitHub Dự án</span>
          </a>
        </li>
        <li>
          <a href="about.html#sourcesSection" class="footer-social-link"
            aria-label="Nguồn dữ liệu học thuật của ConfGuide">
            ${infoSvg}<span>Nguồn dữ liệu học thuật</span>
          </a>
        </li>
        <li>
          <a href="contact.html" class="footer-social-link"
            aria-label="Đóng góp dữ liệu và liên hệ nhóm ConfGuide">
            ${mailSvg}<span>Đóng góp &amp; Liên hệ</span>
          </a>
        </li>
        <li>
          <button type="button" class="footer-social-link js-footer-report-btn"
            aria-label="Mở hộp thoại báo cáo sự cố">
            ${reportSvg}<span>Báo cáo sự cố</span>
          </button>
        </li>
      </ul>
    `;
  }

  /**
   * Hiển thị Footer 4 cột dùng chung cho toàn bộ trang (ẩn ở trang đăng nhập/đăng ký).
   * @param {string} currentPage - Tên trang hiện tại.
   */
  function renderFooter(currentPage) {
    const footerContainer = document.getElementById('site-footer');
    if (!footerContainer) return;

    const isAuthPage = currentPage === 'login.html'
      || currentPage === 'register.html'
      || (document.body && document.body.classList.contains('auth-page'))
      || (document.body && document.body.dataset.footer === 'off');

    if (isAuthPage) {
      footerContainer.innerHTML = '';
      footerContainer.classList.add('is-hidden');
      return;
    }

    footerContainer.classList.remove('is-hidden');
    const sendPaperPlaneSvg = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="22" y1="2" x2="11" y2="13"></line>
        <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
      </svg>
    `;

    footerContainer.innerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-inner-grid">
            <div class="footer-col footer-col-brand">
              <div>
                ${renderBrandHtml('footer-brand')}
                <p class="footer-brand-desc">
                  ConfGuide là nền tảng hỗ trợ khám phá, tra cứu, khuyến nghị và theo dõi hạn nộp bài của các
                  hội nghị khoa học Công nghệ thông tin trong nước và quốc tế.
                </p>
              </div>
              <div class="footer-copyright">
                &copy; 2026 ConfGuide. All rights reserved.
              </div>
            </div>

            <div class="footer-col footer-col-explore">
              <h3 class="footer-col-title">KHÁM PHÁ</h3>
              <div class="footer-explore-grid">
                <ul class="footer-links-primary">
                  <li><a href="index.html">TRANG CHỦ</a></li>
                  <li><a href="search.html">TRA CỨU</a></li>
                  <li><a href="tracker.html">THEO DÕI HỘI NGHỊ</a></li>
                  <li><a href="profile.html">HỒ SƠ</a></li>
                </ul>
                <ul class="footer-links-secondary">
                  <li><a href="about.html">Về chúng tôi</a></li>
                  <li><a href="contact.html">Liên hệ</a></li>
                  <li><button type="button" class="js-open-legal-btn" data-legal-tab="terms">Điều khoản &amp; Điều kiện</button></li>
                  <li><button type="button" class="js-open-legal-btn" data-legal-tab="privacy">Chính sách bảo mật</button></li>
                </ul>
              </div>
            </div>

            <div class="footer-col footer-col-social">
              <h3 class="footer-col-title">KẾT NỐI</h3>
              ${buildFooterSocialHtml()}
            </div>

            <div class="footer-col footer-col-contact">
              <h3 class="footer-col-title">LIÊN HỆ &amp; GÓP Ý</h3>
              <div class="footer-contact-info">
                <p class="footer-info-row">
                  <strong>Email:</strong> <a href="mailto:contact@confguide.vn">contact@confguide.vn</a>
                </p>
                <p class="footer-info-row">
                  <strong>Hotline:</strong> <a href="tel:+84123456789">+84 123 456 789</a>
                </p>
                <p class="footer-feedback-note">
                  Gửi góp ý để chúng tôi hoàn thiện ConfGuide tốt hơn.
                </p>
              </div>

              <form class="footer-feedback-form" id="footerFeedbackForm" novalidate>
                <div class="footer-input-group">
                  <textarea id="footerFeedbackInput" class="footer-feedback-textarea"
                    rows="1" aria-label="Nội dung góp ý" maxlength="500"></textarea>
                  <button type="submit" class="footer-feedback-btn" id="footerFeedbackSubmitBtn"
                    aria-label="Gửi góp ý" title="Gửi góp ý">
                    ${sendPaperPlaneSvg}
                  </button>
                </div>
                <div class="footer-feedback-status" id="footerFeedbackStatus" aria-live="polite"></div>
              </form>
            </div>
          </div>
        </div>
      </footer>
    `;

    initFooterFeedback();
  }

  /**
   * Kiểm tra một trường nhập liệu trong form Liên hệ và cập nhật trạng thái lỗi ARIA.
   * @param {HTMLElement|null} inputEl - Ô nhập cần kiểm tra.
   * @param {HTMLElement|null} errEl - Phần tử hiển thị thông báo lỗi.
   * @param {Function} checkFn - Hàm kiểm tra nhận chuỗi đã trim và trả về boolean.
   * @param {string} messageText - Thông báo lỗi khi không hợp lệ.
   * @returns {boolean} True nếu hợp lệ.
   */
  function validateContactField(inputEl, errEl, checkFn, messageText) {
    if (!inputEl) return true;
    const valid = checkFn(inputEl.value.trim());
    if (errEl) errEl.textContent = valid ? '' : messageText;
    inputEl.setAttribute('aria-invalid', String(!valid));
    return valid;
  }

  /**
   * Kiểm tra toàn bộ trường và lưu thông điệp từ trang Liên hệ (contact.html).
   * @param {SubmitEvent} e - Sự kiện submit biểu mẫu Liên hệ.
   * @param {Object} els - Các phần tử input, error và thông báo của form Liên hệ.
   */
  function handleContactFormSubmit(e, els) {
    e.preventDefault();
    const { form, msg, nameInput, emailInput, topicInput, messageInput, nameErr, emailErr, messageErr } = els;
    msg.className = 'contact-form__msg';
    msg.textContent = '';

    const okName = validateContactField(
      nameInput,
      nameErr,
      v => v.length >= 2,
      'Họ tên cần có ít nhất 2 ký tự.'
    );
    const okEmail = validateContactField(
      emailInput,
      emailErr,
      v => EMAIL_REGEX.test(v),
      'Vui lòng nhập địa chỉ email hợp lệ.'
    );
    const okMsg = validateContactField(
      messageInput,
      messageErr,
      v => v.length >= 10,
      'Nội dung cần tối thiểu 10 ký tự.'
    );

    if (!okName || !okEmail || !okMsg) {
      msg.textContent = 'Vui lòng kiểm tra lại các thông tin còn thiếu hoặc chưa hợp lệ.';
      msg.classList.add('contact-form__msg--error');
      return;
    }

    const messages = readStorage('confguide_contact_messages', []);
    const safeMessages = Array.isArray(messages) ? messages : [];
    safeMessages.unshift({
      id: `ct-${Date.now()}`,
      fullName: nameInput ? nameInput.value.trim() : '',
      email: emailInput ? emailInput.value.trim() : '',
      topic: topicInput ? topicInput.value : '',
      message: messageInput ? messageInput.value.trim() : '',
      createdAt: new Date().toISOString()
    });
    writeStorage('confguide_contact_messages', safeMessages);

    msg.textContent = 'Đã lưu thông điệp trên trình duyệt này (chế độ demo ngoại tuyến — chưa gửi về máy chủ).';
    msg.classList.add('contact-form__msg--success');
    form.reset();
  }

  /**
   * Khởi tạo và kiểm tra hợp lệ biểu mẫu Liên hệ (contact.html) bằng Regex & HTML5.
   */
  function initContactForm() {
    const form = document.getElementById('contactForm');
    const msg = document.getElementById('formMsg');
    if (!form || !msg || form.dataset.initialized) return;

    form.dataset.initialized = 'true';
    const els = {
      form,
      msg,
      nameInput: document.getElementById('contactFullName'),
      emailInput: document.getElementById('contactEmail'),
      topicInput: document.getElementById('contactTopic'),
      messageInput: document.getElementById('contactMessage'),
      nameErr: document.getElementById('contactFullNameError'),
      emailErr: document.getElementById('contactEmailError'),
      messageErr: document.getElementById('contactMessageError')
    };

    const contactFieldValidators = [
      [els.nameInput, els.nameErr, v => v.length >= 2, 'Họ tên cần có ít nhất 2 ký tự.'],
      [els.emailInput, els.emailErr, v => EMAIL_REGEX.test(v), 'Vui lòng nhập địa chỉ email hợp lệ.'],
      [els.messageInput, els.messageErr, v => v.length >= 10, 'Nội dung cần tối thiểu 10 ký tự.']
    ];
    contactFieldValidators.forEach(([inputEl, errEl, checkFn, messageText]) => {
      if (!inputEl) return;
      inputEl.addEventListener('blur', () => validateContactField(inputEl, errEl, checkFn, messageText));
      inputEl.addEventListener('input', () => {
        if (errEl && errEl.textContent) validateContactField(inputEl, errEl, checkFn, messageText);
        if (msg.classList.contains('contact-form__msg--error')) {
          msg.className = 'contact-form__msg';
          msg.textContent = '';
        }
      });
    });

    form.addEventListener('submit', e => handleContactFormSubmit(e, els));
  }

  /**
   * Đánh dấu tài khoản đang đăng nhập đã được hiển thị bảng khảo sát cá nhân hóa / nhận diện lần đầu
   * bằng cách đặt `needsOnboarding: false` và xóa `pendingGoogleRecognition` ở phiên hiện tại và danh sách tài khoản.
   */
  function consumeUserOnboardingFlag() {
    const activeUser = getCurrentUser();
    if (!activeUser || (!activeUser.needsOnboarding && !activeUser.pendingGoogleRecognition && !activeUser.pendingGoogleCrawl)) {
      return;
    }

    const updatedSession = Object.assign({}, activeUser, {
      needsOnboarding: false,
      pendingGoogleCrawl: false,
      pendingGoogleRecognition: null
    });
    writeStorage('confguide_current_user', updatedSession);

    const users = readStorage('confguide_users', []);
    if (Array.isArray(users)) {
      let modified = false;
      const nextUsers = users.map(candidate => {
        if (!isMatchingStoredAccount(candidate, updatedSession) || (!candidate.needsOnboarding && !candidate.pendingGoogleCrawl)) {
          return candidate;
        }
        modified = true;
        return Object.assign({}, candidate, {
          needsOnboarding: false,
          pendingGoogleCrawl: false
        });
      });
      if (modified) {
        writeStorage('confguide_users', nextUsers);
      }
    }
  }

  /**
   * Tự động mở modal cào hồ sơ Google (trên Trang chủ sau khi đăng nhập Google) hoặc bảng chọn lĩnh vực
   * thủ công khi người dùng vừa đăng ký mới và chưa có lĩnh vực quan tâm.
   * @param {string} currentPage - Tên trang hiện tại.
   */
  function maybeTriggerNewUserOnboarding(currentPage) {
    if (
      currentPage === 'login.html'
      || currentPage === 'register.html'
      || currentPage === '404.html'
    ) {
      return;
    }

    const activeUser = getCurrentUser();
    if (!activeUser) return;
    const isGoogleCrawlPending = Boolean(
      activeUser.authProvider === 'google'
      && (activeUser.pendingGoogleCrawl === true || activeUser.needsOnboarding === true || activeUser.pendingGoogleRecognition)
    );
    const isRegularOnboarding = Boolean(activeUser.needsOnboarding === true && activeUser.authProvider !== 'google');
    if (!isGoogleCrawlPending && !isRegularOnboarding) return;

    const existingDomains = getUserResearchDomains();
    if (existingDomains.length > 0) {
      consumeUserOnboardingFlag();
      return;
    }

    consumeUserOnboardingFlag();
    saveUserPreferences({ onboardingCompleted: false });

    const launchOnboardingModal = () => {
      if (!document.getElementById('site-header')) return;
      if (isGoogleCrawlPending) {
        openGoogleCrawlModal({ isOnboarding: true });
        return;
      }
      openPreferencesSurveyModal({ isOnboarding: true });
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => setTimeout(launchOnboardingModal, 80), { once: true });
    } else {
      setTimeout(launchOnboardingModal, 80);
    }
  }

  /**
   * Đồng bộ ngầm danh sách lĩnh vực nghiên cứu lên backend `PUT /api/fields`.
   * Chỉ thực thi khi phiên đăng nhập có `fieldsSyncToken` được backend cấp sau xác thực hợp lệ;
   * bỏ qua tài khoản cục bộ không có token.
   * @param {Object|null} user - Tài khoản đang đăng nhập.
   * @param {Array<Object>} domainsList - Danh sách lĩnh vực đã chuẩn hóa.
   */
  function syncUserFieldsToBackend(user, domainsList) {
    if (!isHttpOriginContext() || !user || !user.email || !user.fieldsSyncToken) return;
    fetch(`${getBackendApiBase()}/api/fields`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${user.fieldsSyncToken}`
      },
      body: JSON.stringify({
        email: user.email,
        name: user.fullName || user.name || '',
        scholarId: user.scholarId || '',
        source: user.fieldsSource || 'manual',
        fields: Array.isArray(domainsList) ? domainsList : []
      })
    }).catch(() => {
      // Giữ trải nghiệm mượt nếu backend chưa bật
    });
  }

  /**
   * Đọc danh sách lĩnh vực đã xác nhận từ backend `GET /api/fields?email=...` khi phiên có `fieldsSyncToken`.
   */
  async function syncUserFieldsFromBackend() {
    if (!isHttpOriginContext() || !isUserAuthenticated()) return;
    const activeUser = getCurrentUser();
    if (!activeUser || !activeUser.email || !activeUser.fieldsSyncToken) return;

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timeoutId = controller ? window.setTimeout(() => controller.abort(), 3000) : null;

    try {
      const url = `${getBackendApiBase()}/api/fields?email=${encodeURIComponent(activeUser.email)}`;
      const res = await fetch(url, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${activeUser.fieldsSyncToken}`
        },
        signal: controller ? controller.signal : undefined
      });
      if (!res.ok) return;
      const data = await res.json();
      if (!data || !Array.isArray(data.fields) || data.fields.length === 0) return;

      const localDomains = getUserResearchDomains();
      const serverUpdatedMs = data.updatedAt ? Date.parse(data.updatedAt) : 0;
      const localUpdatedMs = activeUser.fieldsUpdatedAt ? Date.parse(activeUser.fieldsUpdatedAt) : 0;
      const shouldApplyServer = localDomains.length === 0
        || (Number.isFinite(serverUpdatedMs) && serverUpdatedMs > (Number.isFinite(localUpdatedMs) ? localUpdatedMs : 0));

      if (shouldApplyServer) {
        setUserResearchDomains(data.fields, { skipBackendSync: true });
      }
    } catch {
      // Bỏ qua lặng lẽ nếu backend chưa chạy
    } finally {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    }
  }

  /**
   * Hiển thị banner thông báo rõ ràng khi trang phải chuyển sang dữ liệu dự phòng cục bộ
   * (thường gặp khi mở qua `file:///` hoặc khi không tải được JSON từ máy chủ).
   * @param {HTMLElement|null} hostEl - Phần tử chứa nơi chèn thông báo ở đầu khối nội dung.
   * @param {string} [message] - Nội dung thông báo cụ thể.
   */
  function showFallbackDataNotice(hostEl, message) {
    if (!(hostEl instanceof HTMLElement)) return;
    let notice = hostEl.querySelector('.confguide-fallback-notice');
    if (!notice) {
      notice = document.createElement('div');
      notice.className = 'confguide-fallback-notice';
      notice.setAttribute('role', 'status');
      notice.setAttribute('aria-live', 'polite');
      hostEl.prepend(notice);
    }
    notice.textContent = message
      || 'Không tải được dữ liệu từ máy chủ — Hệ thống đang hiển thị dữ liệu mẫu dự phòng cục bộ.';
  }

  /**
   * Gắn sự kiện ủy quyền toàn cục cho nút mở Điều khoản/Bảo mật và nút Báo cáo sự cố ở Footer/Đăng ký.
   */
  function bindGlobalLegalAndReportActions() {
    if (document.documentElement.dataset.confguideGlobalDelegation === 'true') return;
    document.documentElement.dataset.confguideGlobalDelegation = 'true';

    document.addEventListener('click', event => {
      if (!(event.target instanceof Element)) return;

      const legalBtn = event.target.closest('.js-open-legal-btn');
      if (legalBtn) {
        const targetTab = legalBtn.getAttribute('data-legal-tab') || 'terms';
        openLayoutModal('globalLegalModal', legalBtn).then(() => {
          const sectionId = targetTab === 'privacy' ? 'legalPrivacySection' : 'legalTermsSection';
          const section = document.getElementById(sectionId);
          if (section && typeof section.scrollIntoView === 'function') {
            section.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        });
        return;
      }

      const footerReportBtn = event.target.closest('.js-footer-report-btn');
      if (footerReportBtn) {
        openLayoutModal('globalReportModal', footerReportBtn);
      }
    });
  }

  /**
   * Khởi tạo toàn bộ bố cục trang dùng chung khi DOM sẵn sàng.
   */
  function initLayout() {
    if (layoutInitialized) return;
    const page = getCurrentPage();
    if (!checkAuthGuard(page)) return;
    initTheme();
    renderHeader(page);
    renderFooter(page);
    initContactForm();
    bindGlobalLegalAndReportActions();
    layoutInitialized = true;
    maybeTriggerNewUserOnboarding(page);
    syncUserFieldsFromBackend();
  }

  removeRetiredSampleAuth();

  if (document.getElementById('site-header')) {
    initLayout();
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLayout);
  } else {
    initLayout();
  }

  /**
   * Tạo chuỗi HTML avatar/biểu trưng đại diện cho hội nghị theo chuẩn thiết kế đồng bộ của trang chủ.
   * Sử dụng monogram chữ thuần HTML/CSS (tối đa 4 ký tự viết hoa), gắn aria-hidden="true", không tải ảnh mạng.
   * @param {Object|string} conf - Đối tượng hội nghị hoặc chuỗi tên/viết tắt.
   * @param {string} [extraClass=''] - Class CSS bổ sung nếu có.
   * @returns {string} Chuỗi HTML thẻ <div class="conf-badge-logo ...">...</div>
   */
  function renderConferenceAvatar(conf, extraClass) {
    let nameStr = '';
    if (typeof conf === 'string') {
      nameStr = conf;
    } else if (conf && typeof conf === 'object') {
      nameStr = conf.acronym || conf.short_name || conf.name || '';
    }
    const label = (nameStr || 'CG').slice(0, 4).toUpperCase();
    const classAttr = extraClass ? `conf-badge-logo ${extraClass}` : 'conf-badge-logo';
    return `<div class="${classAttr}" aria-hidden="true">${escapeHtml(label)}</div>`;
  }

  window.ConfGuideLayout = {
    /**
     * Làm mới thanh Header và Footer khi thông tin đăng nhập thay đổi.
     */
    update: function () {
      const page = getCurrentPage();
      renderHeader(page);
      renderFooter(page);
      if (window.ConfGuideModals && typeof window.ConfGuideModals.mount === 'function') {
        window.ConfGuideModals.mount(getCurrentUser());
      }
    },
    getCurrentUser: getCurrentUser,
    renderBrandHtml: renderBrandHtml,
    renderAuthButtons: renderAuthButtons
  };

  window.ConfGuideUtils = {
    getBackendApiBase: getBackendApiBase,
    VN_TIMEZONE_ID: VN_TIMEZONE_ID,
    VN_TIMEZONE_LABEL: VN_TIMEZONE_LABEL,
    VN_UTC_OFFSET_MS: VN_UTC_OFFSET_MS,
    AOE_TO_UTC_OFFSET_MS: AOE_TO_UTC_OFFSET_MS,
    MILESTONE_DEFINITIONS: MILESTONE_DEFINITIONS,
    get FALLBACK_CONFERENCES() { return getFallbackConferences(); },
    escapeHtml: escapeHtml,
    readStorage: readStorage,
    writeStorage: writeStorage,
    fetchJsonCached: fetchJsonCached,
    getCurrentUser: getCurrentUser,
    isUserAuthenticated: isUserAuthenticated,
    getSavedStorageKey: getSavedStorageKey,
    getSavedConferenceIds: getSavedConferenceIds,
    setSavedConferenceIds: setSavedConferenceIds,
    promptLoginForTracking: promptLoginForTracking,
    toggleSavedConference: toggleSavedConference,
    slugify: slugify,
    getConferenceId: getConferenceId,
    extractConferenceRank: extractConferenceRank,
    extractTopicLabels: extractTopicLabels,
    normalizeConference: normalizeConference,
    renderConferenceAvatar: renderConferenceAvatar,
    getTodayVnIso: getTodayVnIso,
    convertDeadlineToVn: convertDeadlineToVn,
    formatDeadlineVi: formatDeadlineVi,
    parseDeadlinesList: parseDeadlinesList,
    getCoreMilestones: getCoreMilestones,
    getNextDeadline: getNextDeadline,
    getStatus: getStatus,
    daysLeft: daysLeft,
    getAoETimeRemaining: getAoETimeRemaining,
    formatDateVi: formatDateVi,
    formatRangeVi: formatRangeVi,
    formatConferenceMode: formatConferenceMode,
    extractConferenceFeeRange: extractConferenceFeeRange,
    formatConferenceFee: formatConferenceFee,
    getFeeSortBoundsUsd: getFeeSortBoundsUsd,
    formatConferenceEventDate: formatConferenceEventDate,
    getGoogleCalendarUrl: getGoogleCalendarUrl,
    showToast: showToast,
    showConfirmModal: showConfirmModal,
    PREFERENCE_TOPICS: PREFERENCE_TOPICS,
    DOMAIN_CONFIDENCE_THRESHOLD: DOMAIN_CONFIDENCE_THRESHOLD,
    analyzeUserAcademicDomains: analyzeUserAcademicDomains,
    parseTopicKeysFromText: parseTopicKeysFromText,
    parseTopicDisplayLabelsFromText: parseTopicDisplayLabelsFromText,
    normalizeManagedDomainItem: normalizeManagedDomainItem,
    getUserResearchFieldsText: getUserResearchFieldsText,
    getUserResearchDomains: getUserResearchDomains,
    setUserResearchDomains: setUserResearchDomains,
    removeUserResearchDomain: removeUserResearchDomain,
    getUserResearchTopicKeys: getUserResearchTopicKeys,
    getUserResearchTopicLabels: getUserResearchTopicLabels,
    setUserResearchTopicKeys: setUserResearchTopicKeys,
    getUserPreferences: getUserPreferences,
    saveUserPreferences: saveUserPreferences,
    openPreferencesSurveyModal: openPreferencesSurveyModal,
    openGoogleCrawlModal: openGoogleCrawlModal,
    closeLayoutModal: closeLayoutModal,
    isHttpOriginContext: isHttpOriginContext,
    isMatchingStoredAccount: isMatchingStoredAccount,
    hashTextSha256: hashTextSha256,
    updateSettingsPrefSummary: updateSettingsPrefSummary,
    ensureLayoutModalsLoaded: ensureLayoutModalsLoaded,
    showFallbackDataNotice: showFallbackDataNotice
  };
})();
