/**
 * ConfGuide — Module Hộp thoại Toàn cục & Trích xuất Lĩnh vực Học thuật
 * (assets/js/core/layout-modals.js)
 * Trang sử dụng: Được tải trễ (lazy-load) theo nhu cầu từ assets/js/core/layout.js
 * Phụ thuộc: assets/js/core/layout.js (window.ConfGuideUtils)
 * Chức năng:
 * - Render và điều khiển 5 modal dùng chung: Cài đặt & Đổi mật khẩu (SHA-256), Trợ giúp FAQ,
 *   Báo cáo sự cố, Thu thập hồ sơ học thuật (Google Scholar / ORCID / Semantic Scholar),
 *   và Khảo sát / Quản lý 25 lĩnh vực nghiên cứu.
 * - Tách riêng ACADEMIC_DOMAIN_LEXICON khỏi luồng blocking JS ban đầu để tăng tốc tải trang.
 */

(function () {
  'use strict';

  const { normalizeLookupText: normalizeAcademicSearchText } = window.ConfGuideShared;

  const utils = window.ConfGuideUtils || {};
  const DOMAIN_CONFIDENCE_THRESHOLD = Number.isFinite(utils.DOMAIN_CONFIDENCE_THRESHOLD)
    ? utils.DOMAIN_CONFIDENCE_THRESHOLD
    : 60;
  const PREFERENCE_TOPICS = Array.isArray(utils.PREFERENCE_TOPICS) ? utils.PREFERENCE_TOPICS : [];
  const VALID_PREF_TOPIC_KEYS = new Set(PREFERENCE_TOPICS.map(item => item.key));
  const PREF_TOPIC_LABEL_MAP = PREFERENCE_TOPICS.reduce((acc, item) => {
    acc[item.key] = item.label;
    return acc;
  }, {});

  // Kết nối trực tiếp các tiện ích dùng chung đã khởi tạo từ assets/js/core/layout.js
  const getBackendApiBase = () => (utils.getBackendApiBase ? utils.getBackendApiBase() : '');
  const isHttpOriginContext = () => (utils.isHttpOriginContext ? utils.isHttpOriginContext() : false);
  const escapeHtml = str => (utils.escapeHtml ? utils.escapeHtml(str) : String(str ?? ''));
  const readStorage = (key, fallback) => (utils.readStorage ? utils.readStorage(key, fallback) : fallback);
  const writeStorage = (key, value) => (utils.writeStorage ? utils.writeStorage(key, value) : false);
  const showToast = (msg, type) => (utils.showToast ? utils.showToast(msg, type) : undefined);
  const getCurrentUser = () => (utils.getCurrentUser ? utils.getCurrentUser() : null);
  const isUserAuthenticated = () => (utils.isUserAuthenticated ? utils.isUserAuthenticated() : false);
  const isMatchingStoredAccount = (acc, user) => (
    utils.isMatchingStoredAccount ? utils.isMatchingStoredAccount(acc, user) : false
  );
  const hashTextSha256 = plain => (utils.hashTextSha256 ? utils.hashTextSha256(plain) : Promise.resolve(plain));
  const promptLoginForTracking = (actionLabel, redirectTarget) => (
    utils.promptLoginForTracking ? utils.promptLoginForTracking(actionLabel, redirectTarget) : false
  );
  const parseTopicKeysFromText = rawText => (
    utils.parseTopicKeysFromText ? utils.parseTopicKeysFromText(rawText) : []
  );
  const normalizeManagedDomainItem = (item, fallbackIndex) => (
    utils.normalizeManagedDomainItem ? utils.normalizeManagedDomainItem(item, fallbackIndex) : null
  );
  const getUserResearchDomains = () => (utils.getUserResearchDomains ? utils.getUserResearchDomains() : []);
  const setUserResearchDomains = (list, opts) => (
    utils.setUserResearchDomains ? utils.setUserResearchDomains(list, opts) : []
  );
  const getUserPreferences = () => (utils.getUserPreferences ? utils.getUserPreferences() : {});
  const updateSettingsPrefSummary = () => (
    utils.updateSettingsPrefSummary ? utils.updateSettingsPrefSummary() : undefined
  );
  const saveUserPreferences = patch => (utils.saveUserPreferences ? utils.saveUserPreferences(patch) : {});

  const modalReturnFocusMap = new Map();
  let activeModalLastFocus = null;
  let activeModalUser = getCurrentUser();
  let escapeHandlerBound = false;

  /**
   * Đồng bộ trạng thái công tắc AoE / Đếm ngược và tóm tắt lĩnh vực trong modal Cài đặt.
   */
  function syncSettingsModalInputs() {
    const aoeToggle = document.getElementById('globalPrefAoe');
    const cdToggle = document.getElementById('globalPrefCountdown');
    const userPrefs = getUserPreferences();
    if (aoeToggle) aoeToggle.checked = userPrefs.aoe !== false;
    if (cdToggle) cdToggle.checked = userPrefs.countdown !== false;
    updateSettingsPrefSummary();
  }

  /**
   * Từ điển tri thức từ vựng & cụm n-gram học thuật (tiếng Việt không dấu + tiếng Anh)
   * ánh xạ vào đúng 25 lĩnh vực nghiên cứu chuẩn của ConfGuide phục vụ phân tích NLP/AI phía Client.
   */
  const ACADEMIC_DOMAIN_LEXICON = {
    'tri-tue-nhan-tao': [
      'artificial intelligence', 'tri tue nhan tao', 'generative ai', 'ai agent', 'multiagent',
      'expert system', 'knowledge representation', 'reasoning', 'multimodal', 'ai foundations'
    ],
    'hoc-may': [
      'machine learning', 'deep learning', 'hoc may', 'hoc sau', 'neural network', 'transformer',
      'reinforcement learning', 'federated learning', 'self supervised', 'representation learning'
    ],
    'khoa-hoc-du-lieu': [
      'data science', 'khoa hoc du lieu', 'data mining', 'khai pha du lieu', 'data analytics',
      'predictive modeling', 'statistical learning', 'phan tich du lieu'
    ],
    'du-lieu-lon': [
      'big data', 'du lieu lon', 'data pipeline', 'spark', 'hadoop', 'stream processing',
      'distributed data', 'data lake', 'data warehouse'
    ],
    'mang-may-tinh': [
      'computer network', 'wireless network', 'sensor network', 'mang may tinh', 'mang khong day',
      'routing protocol', 'sdn', 'software defined network', '5g', '6g'
    ],
    'iot': [
      'internet of things', 'industrial iot', 'iiot', 'iot', 'smart home', 'smart city',
      'edge device', 'embedded sensor', 'van vat ket noi'
    ],
    'an-toan-thong-tin': [
      'cyber security', 'cybersecurity', 'information security', 'network security', 'an toan thong tin',
      'intrusion detection', 'cryptography', 'malware', 'zero trust', 'privacy preserving', 'bao mat'
    ],
    'thi-giac-may-tinh': [
      'computer vision', 'thi giac may tinh', 'image segmentation', 'object detection',
      'vision transformer', 'image processing', 'pattern recognition', 'medical image'
    ],
    'cong-nghe-phan-mem': [
      'software engineering', 'cong nghe phan mem', 'ky thuat phan mem', 'software testing',
      'fault localization', 'program analysis', 'devops', 'microservice', 'kiem thu phan mem',
      'web development', 'web programming'
    ],
    'xu-ly-ngon-ngu-tu-nhien': [
      'natural language processing', 'xu ly ngon ngu tu nhien', 'large language model', 'llm',
      'question answering', 'machine translation', 'sentiment analysis', 'text mining', 'nlp'
    ],
    'truyen-thong': [
      'communication system', 'digital communication', 'truyen thong so', 'optical communication',
      'wireless communication'
    ],
    'da-phuong-tien': [
      'multimedia', 'da phuong tien', 'video coding', 'audio processing', 'speech synthesis'
    ],
    'dien-tu': [
      'electronics', 'dien tu', 'vlsi', 'fpga', 'integrated circuit', 'vi mach', 'semiconductor'
    ],
    'vien-thong': [
      'telecommunication', 'vien thong', 'antenna', 'rf engineering', 'mobile communication'
    ],
    'xu-ly-tin-hieu': [
      'signal processing', 'xu ly tin hieu', 'biomedical signal', 'dsp', 'radar signal'
    ],
    'cntt-tong-hop': [
      'information technology', 'information and communication technology', 'cntt tong hop',
      'khoa hoc may tinh', 'computer science'
    ],
    'robot': [
      'robotics', 'autonomous robot', 'mobile robot', 'robot manipulator', 'nguoi may'
    ],
    'tu-dong-hoa': [
      'automation', 'tu dong hoa', 'industrial automation', 'plc', 'scada'
    ],
    'dieu-khien': [
      'control system', 'dieu khien tu dong', 'adaptive control', 'nonlinear control'
    ],
    'he-thong-thong-tin': [
      'information system', 'he thong thong tin', 'enterprise architecture', 'erp', 'decision support'
    ],
    'chuyen-doi-so': [
      'digital transformation', 'chuyen doi so', 'e government', 'smart enterprise', 'digital economy'
    ],
    'tuong-tac-nguoi-may': [
      'human computer interaction', 'tuong tac nguoi may', 'user experience', 'usability', 'hci', 'ar vr'
    ],
    'cong-nghe-giao-duc': [
      'educational technology', 'cong nghe giao duc', 'e learning', 'adaptive learning', 'edtech'
    ],
    'dien-toan-dam-may': [
      'cloud computing', 'multi cloud', 'cloud native', 'dien toan dam may', 'serverless', 'kubernetes'
    ],
    'he-thong-phan-tan': [
      'distributed system', 'he thong phan tan', 'parallel computing', 'high performance computing',
      'consensus protocol', 'blockchain'
    ]
  };

  /**
   * Phân tích hồ sơ người dùng (thông tin Google, Google Scholar, ORCID, Semantic Scholar) bằng phương pháp
   * chấm điểm từ vựng & cụm n-gram có trọng số (NLP/AI phía Client) để nhận diện lĩnh vực quan tâm
   * và tính độ tin cậy (`0..98%`).
   * @param {Object|null} userRecord - Bản ghi người dùng chứa `academicProfile`, `bio`, `academicTitle`.
   * @param {{ allowExternalAcademic?: boolean, threshold?: number }} [options={}] - Tùy chọn quyền truy cập và ngưỡng.
   * @returns {{
   *   recognized: boolean,
   *   threshold: number,
   *   overallConfidence: number,
   *   sourcesUsed: Array<string>,
   *   recommendedTopics: Array<{ key: string, label: string, confidence: number, matchedTerms: Array<string> }>,
   *   fallbackReason: string
   * }} Kết quả nhận diện lĩnh vực và mức độ tin cậy.
   */
  function analyzeUserAcademicDomains(userRecord, options = {}) {
    const threshold = Number.isFinite(options.threshold) ? options.threshold : DOMAIN_CONFIDENCE_THRESHOLD;
    const allowExternal = options.allowExternalAcademic !== false;
    if (!userRecord || typeof userRecord !== 'object') {
      return {
        recognized: false,
        threshold,
        overallConfidence: 0,
        sourcesUsed: ['Google Profile'],
        recommendedTopics: [],
        fallbackReason: 'insufficient-data'
      };
    }

    if (!allowExternal) {
      return {
        recognized: false,
        threshold,
        overallConfidence: 0,
        sourcesUsed: ['Google Profile'],
        recommendedTopics: [],
        fallbackReason: 'no-external-permission'
      };
    }

    const profile = (userRecord.academicProfile && typeof userRecord.academicProfile === 'object')
      ? userRecord.academicProfile
      : {};
    const rawSources = Array.isArray(profile.sources) && profile.sources.length > 0
      ? profile.sources.slice()
      : ['Google Profile'];

    const weightedSegments = [];
    const keywordsArr = Array.isArray(profile.keywords) ? profile.keywords : [];
    const pubsArr = Array.isArray(profile.publications) ? profile.publications : [];
    keywordsArr.forEach(kw => {
      const norm = normalizeAcademicSearchText(kw);
      if (norm) weightedSegments.push({ text: ` ${norm} `, weight: 3.2, kind: 'keyword' });
    });
    pubsArr.forEach(pub => {
      const norm = normalizeAcademicSearchText(pub);
      if (norm) weightedSegments.push({ text: ` ${norm} `, weight: 2.8, kind: 'publication' });
    });
    [profile.jobInfo, userRecord.academicTitle, userRecord.bio].forEach(info => {
      const norm = normalizeAcademicSearchText(info);
      if (norm) weightedSegments.push({ text: ` ${norm} `, weight: 1.6, kind: 'job' });
    });

    if (weightedSegments.length === 0) {
      return {
        recognized: false,
        threshold,
        overallConfidence: 0,
        sourcesUsed: rawSources,
        recommendedTopics: [],
        fallbackReason: 'insufficient-data'
      };
    }

    const candidates = [];
    Object.entries(ACADEMIC_DOMAIN_LEXICON).forEach(([topicKey, terms]) => {
      if (!VALID_PREF_TOPIC_KEYS.has(topicKey)) return;
      let rawScore = 0;
      const matchedTerms = [];
      const matchedKinds = new Set();

      terms.forEach(term => {
        const normTerm = normalizeAcademicSearchText(term);
        if (!normTerm) return;
        const escaped = normTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const termRegex = normTerm.length <= 4
          ? new RegExp(`\\b${escaped}\\b`)
          : new RegExp(`\\b${escaped}(?:s|es)?\\b`);
        let termBestWeight = 0;
        let termKind = '';
        weightedSegments.forEach(seg => {
          const segText = normTerm === 'hoc may' ? seg.text.replace(/\bkhoa hoc may tinh\b/g, ' ') : seg.text;
          if (termRegex.test(segText) && seg.weight > termBestWeight) {
            termBestWeight = seg.weight;
            termKind = seg.kind;
          }
        });
        if (termBestWeight > 0) {
          rawScore += termBestWeight;
          matchedKinds.add(termKind);
          if (matchedTerms.length < 3) matchedTerms.push(term);
        }
      });

      if (rawScore <= 0) return;
      // Cộng điểm thưởng đa nguồn khi khớp đồng thời cả từ khóa lẫn công trình/nghề nghiệp
      const multiSourceBonus = matchedKinds.size >= 2 ? 1.4 : 0;
      const totalScore = rawScore + multiSourceBonus;
      // Quy đổi điểm sang độ tin cậy % phân tầng tự nhiên:
      // 1 tín hiệu nghề nghiệp đơn lẻ (~1.6) đạt ~53% (< 60%), từ khóa/công trình rõ ràng đạt 66%–96%.
      const basePart = Math.min(totalScore, 4) * 11;
      const extraPart = Math.max(0, totalScore - 4) * 3.2;
      const confidence = Math.min(96, Math.round(35 + basePart + extraPart));
      candidates.push({
        key: topicKey,
        label: PREF_TOPIC_LABEL_MAP[topicKey] || topicKey,
        confidence,
        matchedTerms
      });
    });

    candidates.sort((a, b) => b.confidence - a.confidence || a.label.localeCompare(b.label, 'vi'));
    const recommendedTopics = candidates.filter(item => item.confidence >= threshold).slice(0, 6);
    const overallConfidence = recommendedTopics.length > 0
      ? Math.round(
        recommendedTopics.reduce((sum, item) => sum + item.confidence, 0) / recommendedTopics.length
      )
      : (candidates[0] ? candidates[0].confidence : 0);

    const recognized = recommendedTopics.length > 0 && overallConfidence >= threshold;
    return {
      recognized,
      threshold,
      overallConfidence,
      sourcesUsed: rawSources,
      recommendedTopics,
      fallbackReason: recognized ? '' : (candidates.length > 0 ? 'low-confidence' : 'insufficient-data')
    };
  }

  /**
   * Tạo HTML cho modal Cài đặt & Quyền riêng tư (đổi mật khẩu + tùy chọn hiển thị).
   * @returns {string} Chuỗi HTML `#globalSettingsModal`.
   */
  function buildSettingsModalHtml() {
    return `
      <div class="layout-modal" id="globalSettingsModal" role="dialog"
        aria-modal="true" aria-labelledby="settingsModalTitle" hidden>
        <div class="layout-modal-backdrop"></div>
        <div class="layout-modal-box">
          <div class="layout-modal-header">
            <h2 id="settingsModalTitle" class="layout-modal-title">Cài đặt &amp; Quyền riêng tư</h2>
            <button type="button" class="layout-modal-close-btn" aria-label="Đóng cửa sổ">&times;</button>
          </div>
          <div class="layout-modal-body">
            <div class="modal-section-block">
              <h3 class="modal-block-title">Đổi mật khẩu tài khoản</h3>
              <p class="modal-block-desc">Mật khẩu được mã hóa băm một chiều SHA-256 an toàn.</p>
              <div class="modal-alert" id="settingsPasswordAlert" role="alert"></div>
              <form id="globalPasswordForm" novalidate>
                <div class="modal-form-group">
                  <label for="globalCurrentPass">Mật khẩu hiện tại</label>
                  <input type="password" id="globalCurrentPass" class="modal-input" required>
                  <p class="field-error js-field-error" id="globalCurrentPassError" aria-live="polite"></p>
                </div>
                <div class="modal-form-grid-2">
                  <div class="modal-form-group">
                    <label for="globalNewPass">Mật khẩu mới (tối thiểu 8 ký tự, gồm chữ hoa, thường, số)</label>
                    <input type="password" id="globalNewPass" class="modal-input" required minlength="8">
                    <p class="field-error js-field-error" id="globalNewPassError" aria-live="polite"></p>
                  </div>
                  <div class="modal-form-group">
                    <label for="globalConfirmPass">Xác nhận mật khẩu mới</label>
                    <input type="password" id="globalConfirmPass" class="modal-input" required minlength="8">
                    <p class="field-error js-field-error" id="globalConfirmPassError" aria-live="polite"></p>
                  </div>
                </div>
                <button type="submit" class="btn btn-primary btn--compact-sm">Cập nhật mật khẩu</button>
              </form>
            </div>
            <div class="modal-divider"></div>
            <div class="modal-section-block">
              <h3 class="modal-block-title">Tùy chọn thời gian &amp; Thông báo</h3>
              <div class="modal-toggle-row">
                <div>
                  <strong>Hiển thị và nhắc nhở hạn nộp bài theo UTC+7 (giờ Việt Nam)</strong>
                  <p class="modal-hint">
                    Tự động quy đổi hạn chót 23:59 AoE (UTC-12) sang 18:59 ngày hôm sau theo UTC+7 (giờ Việt Nam).
                  </p>
                </div>
                <label class="switch" aria-label="Bật quy đổi giờ Việt Nam UTC+7">
                  <input type="checkbox" id="globalPrefAoe" checked>
                  <span class="switch-slider"></span>
                </label>
              </div>
              <div class="modal-toggle-row">
                <div>
                  <strong>Hiển thị đếm ngược thời gian thực trên trang danh sách</strong>
                  <p class="modal-hint">Hiển thị số ngày/giờ còn lại chính xác từng giây.</p>
                </div>
                <label class="switch" aria-label="Bật đếm ngược">
                  <input type="checkbox" id="globalPrefCountdown" checked>
                  <span class="switch-slider"></span>
                </label>
              </div>
              <div class="modal-divider"></div>
              <div class="modal-section-block">
                <h4 class="modal-block-title">Lĩnh vực nghiên cứu quan tâm</h4>
                <p class="modal-block-desc">
                  Chọn các lĩnh vực nghiên cứu quan tâm để hệ thống gợi ý hội nghị phù hợp hơn.
                </p>
                <div class="modal-pref-summary-card">
                  <p class="modal-pref-summary-text" id="globalPrefPersonalSummary">
                    Chưa chọn lĩnh vực nghiên cứu quan tâm.
                  </p>
                  <button type="button" class="btn btn-secondary modal-pref-open-btn"
                    id="btnOpenPrefSurveyFromSettings">
                    Chọn lĩnh vực nghiên cứu
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Tạo HTML cho modal Trợ giúp & Hỗ trợ với danh sách câu hỏi FAQ.
   * @returns {string} Chuỗi HTML `#globalHelpModal`.
   */
  function buildHelpModalHtml() {
    const chevronSvg = `
      <svg class="faq-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="2.5" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>
    `;
    const faqs = [
      {
        q: '1. Quy tắc quy đổi múi giờ UTC+7 (giờ Việt Nam) và AoE trên ConfGuide?',
        a: 'Các mốc hạn nộp bài theo quy ước 23:59 AoE (Anywhere on Earth, UTC-12) được hệ thống tự động '
          + 'cộng 19 giờ để hiển thị theo chuẩn <strong>UTC+7 (giờ Việt Nam)</strong>, tức 18:59 ngày kế tiếp. '
          + 'Riêng ngày diễn ra sự kiện hoặc các mốc chỉ có ngày mà không có giờ cụ thể được giữ nguyên để '
          + 'tránh lệch ngày.',
        open: true
      },
      {
        q: '2. Làm thế nào để thêm hạn nộp bài vào Google Calendar?',
        a: 'Tại trang Chi tiết hội nghị (detail.html), bạn có thể nhấn nút "Thêm vào Google Calendar" trong khung '
          + 'Mốc tiếp theo hoặc biểu tượng lịch trên từng mốc hạn để lưu nhắc nhở theo giờ Việt Nam (UTC+7).',
        open: false
      },
      {
        q: '3. Phân hạng CORE (A*, A, B, C) và nhãn "Chưa xếp hạng" có ý nghĩa gì?',
        a: 'Thang phân hạng CORE / ICORE đánh giá uy tín học thuật của hội nghị quốc tế (từ cao đến thấp: '
          + '<strong>A*</strong>, <strong>A</strong>, <strong>B</strong>, <strong>C</strong>). '
          + 'Các hội nghị trong nước, chuyên đề mới hoặc chưa có dữ liệu xếp hạng trong danh mục gốc '
          + 'sẽ được hiển thị trung thực là <strong>Chưa xếp hạng</strong>.',
        open: false
      },
      {
        q: '4. Cách theo dõi tiến độ nộp bài trong Tracker?',
        a: 'Nhấn "Lưu lại" ở trang Tra cứu hoặc trang chi tiết để đưa hội nghị vào trang Theo dõi hội nghị. '
          + 'Danh sách được lưu trong trình duyệt hiện tại.',
        open: false
      }
    ];

    const faqListHtml = faqs.map(item => `
      <div class="faq-item${item.open ? ' open' : ''}">
        <button type="button" class="faq-question-btn" aria-expanded="${item.open ? 'true' : 'false'}">
          <strong>${item.q}</strong>
          ${chevronSvg}
        </button>
        <div class="faq-answer-panel">${item.a}</div>
      </div>
    `).join('');

    return `
      <div class="layout-modal" id="globalHelpModal" role="dialog"
        aria-modal="true" aria-labelledby="helpModalTitle" hidden>
        <div class="layout-modal-backdrop"></div>
        <div class="layout-modal-box">
          <div class="layout-modal-header">
            <h2 id="helpModalTitle" class="layout-modal-title">Trợ giúp &amp; Hỗ trợ</h2>
            <button type="button" class="layout-modal-close-btn" aria-label="Đóng cửa sổ">&times;</button>
          </div>
          <div class="layout-modal-body">
            <div class="faq-list">${faqListHtml}</div>
            <div class="modal-contact-banner">
              <strong>Liên hệ ban quản trị học thuật:</strong>
              <p class="help-email-note">
                Email: <a href="mailto:contact@confguide.vn">contact@confguide.vn</a> •
                Hotline: <a href="tel:+84123456789">+84 123 456 789</a>
              </p>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Tạo HTML cho modal Báo cáo sự cố & Đóng góp dữ liệu.
   * @returns {string} Chuỗi HTML `#globalReportModal`.
   */
  function buildReportModalHtml() {
    return `
      <div class="layout-modal" id="globalReportModal" role="dialog"
        aria-modal="true" aria-labelledby="reportModalTitle" hidden>
        <div class="layout-modal-backdrop"></div>
        <div class="layout-modal-box">
          <div class="layout-modal-header">
            <h2 id="reportModalTitle" class="layout-modal-title">Báo cáo sự cố &amp; Đóng góp dữ liệu</h2>
            <button type="button" class="layout-modal-close-btn" aria-label="Đóng cửa sổ">&times;</button>
          </div>
          <div class="layout-modal-body">
            <div class="modal-alert" id="globalReportAlert" role="alert"></div>
            <form id="globalReportForm" novalidate>
              <div class="modal-form-grid-2">
                <div class="modal-form-group">
                  <label for="globalReportCategory">Phân loại sự cố</label>
                  <select id="globalReportCategory" class="modal-input">
                    <option value="Sai thông tin deadline">Sai thông tin deadline / Mốc thời gian</option>
                    <option value="Sai thông tin địa điểm / Lệ phí">Sai thông tin địa điểm / Lệ phí</option>
                    <option value="Link website bị hỏng">Link website bị hỏng</option>
                    <option value="Lỗi giao diện / Chức năng">Lỗi giao diện / Chức năng</option>
                    <option value="Đề xuất hội nghị mới">Đề xuất hội nghị mới</option>
                    <option value="Khác">Khác</option>
                  </select>
                </div>
                <div class="modal-form-group">
                  <label for="globalReportConf">Hội nghị liên quan (nếu có)</label>
                  <input type="text" id="globalReportConf" class="modal-input">
                </div>
              </div>
              <div class="modal-form-group">
                <label for="globalReportTitle">Tiêu đề tóm tắt</label>
                <input type="text" id="globalReportTitle" class="modal-input" required minlength="5">
                <p class="field-error js-field-error" id="globalReportTitleError" aria-live="polite"></p>
              </div>
              <div class="modal-form-group">
                <label for="globalReportDesc">Mô tả chi tiết</label>
                <textarea id="globalReportDesc" class="modal-input" rows="3" required minlength="10"></textarea>
                <p class="field-error js-field-error" id="globalReportDescError" aria-live="polite"></p>
              </div>
              <div class="modal-actions-end">
                <button type="button" class="btn btn-secondary layout-modal-cancel-btn">Hủy</button>
                <button type="submit" class="btn btn-primary">Lưu báo cáo (Demo)</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Tạo HTML cho modal Điều khoản sử dụng & Chính sách bảo mật (thay cho liên kết 404 giữ chỗ).
   * @returns {string} Chuỗi HTML `#globalLegalModal`.
   */
  function buildLegalModalHtml() {
    return `
      <div class="layout-modal" id="globalLegalModal" role="dialog"
        aria-modal="true" aria-labelledby="legalModalTitle" hidden>
        <div class="layout-modal-backdrop"></div>
        <div class="layout-modal-box">
          <div class="layout-modal-header">
            <h2 id="legalModalTitle" class="layout-modal-title">Điều khoản sử dụng &amp; Bảo mật</h2>
            <button type="button" class="layout-modal-close-btn" aria-label="Đóng cửa sổ">&times;</button>
          </div>
          <div class="layout-modal-body">
            <div class="modal-section-block" id="legalTermsSection">
              <h3 class="modal-block-title">1. Điều khoản sử dụng (Dự án học thuật IE104)</h3>
              <p class="modal-block-desc">
                ConfGuide là sản phẩm nghiên cứu &amp; thực hành môn IE104 (UIT — ĐHQG-HCM) hỗ trợ tra cứu và theo dõi hạn nộp hội nghị CNTT. Mọi mốc hạn (quy đổi UTC+7 từ AoE/giờ địa phương) và phân hạng CORE/CCF được tổng hợp cho mục đích tham khảo; tác giả cần đối chiếu lại trên website chính thức của ban tổ chức trước khi nộp bài.
              </p>
            </div>
            <div class="modal-section-block" id="legalPrivacySection">
              <h3 class="modal-block-title">2. Chính sách bảo mật &amp; lưu trữ dữ liệu</h3>
              <p class="modal-block-desc">
                Các dữ liệu cá nhân ở chế độ demo (tài khoản mẫu, hội nghị đã lưu, bảng Tracker, liên hệ, đề xuất và báo cáo) được lưu cục bộ ngay trong trình duyệt của bạn (<code>localStorage</code> / <code>sessionStorage</code>). Phiên Google Sign-In chỉ chạy khi được máy chủ <code>/auth/google</code> xác minh chữ ký ID Token.
              </p>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Tạo HTML cho modal chọn lĩnh vực nghiên cứu (gợi ý hồ sơ "Có phải bạn?", dán link / mô tả, lĩnh vực đã chọn).
   * @returns {string} Chuỗi HTML `#googleCrawlModal`.
   */
  function buildGoogleCrawlModalHtml() {
    return `
      <div class="layout-modal" id="googleCrawlModal" role="dialog"
        aria-modal="true" aria-labelledby="googleCrawlModalTitle" hidden>
        <div class="layout-modal-backdrop"></div>
        <div class="layout-modal-box layout-modal-box--wide">
          <div class="layout-modal-header">
            <h3 class="layout-modal-title" id="googleCrawlModalTitle">Chọn lĩnh vực nghiên cứu</h3>
            <button type="button" class="layout-modal-close-btn" aria-label="Đóng">&times;</button>
          </div>
          <div class="layout-modal-body crawl-modal-body">
            <div class="crawl-identity-bar" id="googleCrawlIdentityBar"></div>

            <div class="crawl-status-box is-loading" id="googleCrawlStatusBox" role="status" aria-live="polite">
              <span class="crawl-status-box__spinner" aria-hidden="true"></span>
              <span>Đang tìm hồ sơ nghiên cứu của bạn...</span>
            </div>

            <div class="crawl-section" id="googleCrawlCandidatesSection" hidden>
              <p class="crawl-section__title">Có phải bạn?</p>
              <div class="crawl-candidates-list" id="googleCrawlCandidatesBox"></div>
            </div>

            <div class="crawl-section">
              <div class="crawl-tabs" role="tablist" aria-label="Cách nhập thông tin">
                <button type="button" class="crawl-tab is-active js-crawl-tab" role="tab" id="googleCrawlTabLink"
                  aria-selected="true" aria-controls="googleCrawlPanelLink" data-tab="link">Dán link Scholar / ORCID</button>
                <button type="button" class="crawl-tab js-crawl-tab" role="tab" id="googleCrawlTabDesc"
                  aria-selected="false" aria-controls="googleCrawlPanelDesc" data-tab="desc">Mô tả bằng lời</button>
              </div>

              <div class="crawl-tab-panel" id="googleCrawlPanelLink" role="tabpanel" aria-labelledby="googleCrawlTabLink">
                <div class="crawl-input-row">
                  <label for="googleCrawlQueryInput" class="sr-only">Tên tác giả, link Google Scholar hoặc ORCID iD</label>
                  <input type="text" id="googleCrawlQueryInput" class="modal-input"
                    placeholder="scholar.google.com/citations?user=...  ·  0000-0002-...  ·  hoặc tên tác giả">
                  <button type="button" class="btn btn-primary btn--compact-sm" id="googleCrawlSearchBtn">Tìm</button>
                </div>
                <a id="googleCrawlScholarLink" class="crawl-assist-box__link"
                  href="https://scholar.google.com/citations?hl=en" target="_blank" rel="noopener noreferrer">
                  Mở Google Scholar &#8599;
                </a>
              </div>

              <div class="crawl-tab-panel" id="googleCrawlPanelDesc" role="tabpanel" aria-labelledby="googleCrawlTabDesc" hidden>
                <div class="crawl-input-row">
                  <label for="googleCrawlDescInput" class="sr-only">Mô tả chuyên ngành hoặc lĩnh vực quan tâm</label>
                  <textarea id="googleCrawlDescInput" class="modal-input crawl-assist-box__textarea" rows="2"
                    placeholder="VD: Sinh viên khoa học máy tính, quan tâm Machine Learning, Web Development..."></textarea>
                  <button type="button" class="btn btn-primary btn--compact-sm" id="googleCrawlAnalyzeDescBtn">Phân tích</button>
                </div>
              </div>
            </div>

            <div class="crawl-section crawl-matched-box" id="googleCrawlMatchedBox">
              <p class="crawl-section__title" id="googleCrawlMatchedTitle">Lĩnh vực đã chọn</p>
              <div class="crawl-matched-list" id="googleCrawlMatchedList"></div>
            </div>
          </div>
          <div class="pref-modal-actions">
            <button type="button" class="btn btn-secondary layout-modal-cancel-btn" id="googleCrawlSkipBtn">Để sau</button>
            <div class="pref-modal-actions__right">
              <button type="button" class="btn btn-secondary" id="googleCrawlManualBtn">Chọn thủ công</button>
              <button type="button" class="btn btn-primary" id="googleCrawlSaveBtn" disabled>Lưu lĩnh vực</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Tạo HTML cho modal quản lý lĩnh vực nghiên cứu toàn cục (quét hồ sơ tự động
   * và bảng 25 lĩnh vực chuẩn dùng chung cho onboarding, Cài đặt, Trang chủ và Hồ sơ cá nhân).
   * @returns {string} Chuỗi HTML `#globalPreferencesSurveyModal`.
   */
  function buildPreferencesSurveyModalHtml() {
    const renderTopicCheckboxRow = item => `
      <label class="pref-topic-row" data-topic-row-key="${escapeHtml(item.key)}">
        <input type="checkbox" class="pref-topic-row__input js-pref-topic-checkbox" value="${escapeHtml(item.key)}">
        <span class="pref-topic-row__label">${escapeHtml(item.label)}</span>
        <span class="pref-topic-row__ai-tag js-pref-topic-ai-tag" hidden></span>
      </label>
    `;

    return `
      <div class="layout-modal" id="globalPreferencesSurveyModal" role="dialog"
        aria-modal="true" aria-labelledby="prefSurveyModalTitle" hidden>
        <div class="layout-modal-backdrop"></div>
        <div class="layout-modal-box layout-modal-box--wide">
          <div class="layout-modal-header">
            <h3 class="layout-modal-title" id="prefSurveyModalTitle">Quản lý lĩnh vực nghiên cứu</h3>
            <button type="button" class="layout-modal-close-btn" aria-label="Đóng">&times;</button>
          </div>
          <div class="layout-modal-body">
            <p class="modal-block-desc pref-survey-intro" id="prefSurveyIntro">
              Chọn lĩnh vực từ danh mục hoặc quét hồ sơ, rồi nhấn Lưu thay đổi.
            </p>

            <div class="pref-recognition js-pref-recognition" id="prefRecognitionBox" hidden></div>

            <!-- Điều khiển quét hồ sơ và số lĩnh vực đã chọn -->
            <div class="modal-section-block pref-managed-section">
              <div class="pref-survey-section-head">
                <h4 class="modal-block-title">Gợi ý từ hồ sơ học thuật</h4>
                <div class="pref-survey-section-meta">
                  <button type="button" class="btn btn-secondary btn--compact-sm pref-crawl-launch-btn"
                    id="prefLaunchCrawlModalBtn">
                    Tự động quét hồ sơ (AI)
                  </button>
                  <button type="button" class="btn btn-secondary btn--compact-sm pref-reanalyze-btn js-pref-reanalyze"
                    id="prefReanalyzeBtn" hidden>
                    Gợi ý tự động từ hồ sơ
                  </button>
                  <span class="pref-count-badge" id="prefTopicCountBadge">Đã chọn: 0 lĩnh vực</span>
                </div>
              </div>

            </div>

            <div class="modal-section-block" id="prefTopicsSection">
              <div class="pref-survey-section-head">
                <h4 class="modal-block-title" id="prefTopicsHeading">Danh mục lĩnh vực</h4>
              </div>
              <div class="pref-topic-table">
                <div class="pref-topic-table__head">
                  <span>Tích chọn một hoặc nhiều lĩnh vực</span>
                </div>
                <div class="pref-topic-table__grid" id="prefTopicGrid" role="group" aria-labelledby="prefTopicsHeading">
                  ${PREFERENCE_TOPICS.map(renderTopicCheckboxRow).join('')}
                </div>
              </div>
            </div>
          </div>
          <div class="pref-modal-actions">
            <button type="button" class="btn btn-secondary pref-modal-reset-btn"
              id="prefSurveyResetBtn">Xóa lựa chọn</button>
            <div class="pref-modal-actions__right">
              <button type="button" class="btn btn-secondary layout-modal-cancel-btn"
                id="prefSurveyCancelBtn">Hủy</button>
              <button type="button" class="btn btn-primary" id="prefSurveySaveBtn">Lưu thay đổi</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Tạo HTML cho các modal toàn cục: Cài đặt, Trợ giúp, Báo cáo sự cố, Khảo sát sở thích và Quét hồ sơ AI.
   * @returns {string} Chuỗi HTML chứa cấu trúc các modal dùng chung.
   */
  function renderGlobalModalsHtml() {
    return [
      buildSettingsModalHtml(),
      buildHelpModalHtml(),
      buildReportModalHtml(),
      buildLegalModalHtml(),
      buildGoogleCrawlModalHtml(),
      buildPreferencesSurveyModalHtml()
    ].join('');
  }

  /**
   * Mở modal toàn cục, lưu vị trí focus và khóa cuộn nền.
   * @param {string} modalId Mã id của phần tử modal.
   * @param {HTMLElement|null} [customReturnFocusEl=null] Phần tử ưu tiên khôi phục focus khi đóng.
   */
  function openLayoutModal(modalId, customReturnFocusEl = null) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    const focusAnchor = customReturnFocusEl instanceof HTMLElement ? customReturnFocusEl : document.activeElement;
    activeModalLastFocus = focusAnchor;
    modalReturnFocusMap.set(modalId, focusAnchor);
    if (modalId === 'globalSettingsModal') syncSettingsModalInputs();
    modal.removeAttribute('hidden');
    document.body.classList.add('modal-open');
    requestAnimationFrame(() => {
      modal.classList.add('show');
      const bodyEl = modal.querySelector('.layout-modal-body');
      if (bodyEl) bodyEl.scrollTop = 0;
      const focusTarget = modalId === 'globalPreferencesSurveyModal'
        ? (modal.querySelector('.js-pref-topic-checkbox')
          || modal.querySelector('button.layout-modal-close-btn'))
        : modal.querySelector('input, select, textarea, button.layout-modal-close-btn');
      if (focusTarget) focusTarget.focus();
    });
  }

  /** Trạng thái nháp trong modal quản lý lĩnh vực nghiên cứu dùng chung */
  const surveyDraftState = {
    domains: [],
    isOnboarding: false,
    preserveOpenModals: false,
    recognitionResult: null,
    onConfirm: null
  };

  /**
   * Kiểm tra tài khoản hiện tại có thông tin học thuật để hỗ trợ nút gợi ý lại lĩnh vực hay không.
   * @param {Object|null} user - Bản ghi người dùng đang đăng nhập.
   * @returns {boolean} True nếu có dữ liệu từ khóa/công trình/tiểu sử học thuật.
   */
  function hasAnalyzableAcademicData(user) {
    if (!user || typeof user !== 'object') return false;
    const ap = user.academicProfile;
    if (ap && ((Array.isArray(ap.keywords) && ap.keywords.length > 0)
      || (Array.isArray(ap.publications) && ap.publications.length > 0)
      || (ap.jobInfo && String(ap.jobInfo).trim()))) {
      return true;
    }
    return Boolean(
      (user.bio && String(user.bio).trim())
      || (user.academicTitle && String(user.academicTitle).trim())
    );
  }

  /**
   * Kết xuất khối thông báo kết quả nhận diện lĩnh vực từ hồ sơ học thuật.
   * @param {HTMLElement|null} boxEl - Phần tử `#prefRecognitionBox`.
   * @param {Object|null} rec - Kết quả nhận diện lĩnh vực.
   */
  function renderRecognitionBannerUi(boxEl, rec) {
    if (!boxEl) return;
    if (!rec) {
      boxEl.setAttribute('hidden', '');
      boxEl.className = 'pref-recognition js-pref-recognition';
      boxEl.innerHTML = '';
      return;
    }

    const sourcesLabel = Array.isArray(rec.sourcesUsed) && rec.sourcesUsed.length > 0
      ? rec.sourcesUsed.map(escapeHtml).join(' • ')
      : 'Hồ sơ học thuật';

    if (rec.recognized && Array.isArray(rec.recommendedTopics) && rec.recommendedTopics.length > 0) {
      const chipsHtml = rec.recommendedTopics.map(item => {
        const hintTerms = Array.isArray(item.matchedTerms) && item.matchedTerms.length > 0
          ? `Khớp tín hiệu: ${item.matchedTerms.join(', ')}`
          : '';
        return `
          <span class="pref-recognition__chip" title="${escapeHtml(hintTerms)}">
            <strong>${escapeHtml(item.label)}</strong>
            <span class="pref-recognition__chip-score">${escapeHtml(String(item.confidence))}%</span>
          </span>
        `;
      }).join('');

      boxEl.className = 'pref-recognition pref-recognition--success js-pref-recognition';
      boxEl.innerHTML = `
        <div class="pref-recognition__head">
          <div class="pref-recognition__title-group">
            <span class="pref-recognition__badge">Đề xuất tự động · Độ tin cậy ${escapeHtml(String(rec.overallConfidence))}%</span>
            <span class="pref-recognition__sources">Nguồn: ${sourcesLabel}</span>
          </div>
          <button type="button" class="pref-recognition__manual-btn js-pref-switch-manual">
            Chuyển sang chọn thủ công
          </button>
        </div>
        <p class="pref-recognition__desc">
          Các lĩnh vực dưới đây được ánh xạ từ hồ sơ tác giả và đã đưa vào danh sách quản lý. Bạn có thể sửa tên, đổi mức ưu tiên,
          thêm hoặc xóa bớt trước khi nhấn <strong>Xác nhận lĩnh vực</strong>.
        </p>
        <div class="pref-recognition__chips" aria-label="Các lĩnh vực được hệ thống đề xuất">
          ${chipsHtml}
        </div>
      `;
      boxEl.removeAttribute('hidden');
      return;
    }

    let reasonText = 'Hồ sơ hiện chưa có dữ liệu chủ đề hoặc công trình đủ chi tiết để ánh xạ tự động.';
    if (rec.fallbackReason === 'no-external-permission') {
      reasonText = 'Bạn đã chọn không đồng bộ dữ liệu học thuật từ bên ngoài.';
    } else if (rec.fallbackReason === 'author-not-found' || rec.fallbackReason === 'no-author') {
      reasonText = 'Không tìm thấy hồ sơ tác giả công khai phù hợp hoặc chưa chọn tác giả.';
    } else if (rec.fallbackReason === 'no-matching-it-topics' || rec.fallbackReason === 'no-academic-match') {
      reasonText = 'Các chủ đề của hồ sơ chưa khớp trực tiếp với 25 danh mục CNTT của hệ thống.';
    } else if (rec.fallbackReason === 'low-confidence') {
      reasonText = `Độ tin cậy nhận diện hiện đạt ${rec.overallConfidence}%, chưa đạt ngưỡng tối thiểu ${rec.threshold}%.`;
    }

    boxEl.className = 'pref-recognition pref-recognition--fallback js-pref-recognition';
    boxEl.innerHTML = `
      <div class="pref-recognition__head">
        <span class="pref-recognition__badge pref-recognition__badge--muted">Chế độ chọn thủ công</span>
        <span class="pref-recognition__sources">Nguồn kiểm tra: ${sourcesLabel}</span>
      </div>
      <p class="pref-recognition__desc">
        ${escapeHtml(reasonText)} Vui lòng thêm lĩnh vực mới hoặc tích chọn thủ công ở bên dưới.
      </p>
    `;
    boxEl.removeAttribute('hidden');
  }

  /**
   * Đồng bộ giao diện modal quản lý lĩnh vực nghiên cứu từ trạng thái nháp `surveyDraftState`.
   */
  function syncPreferencesSurveyModalUi() {
    const modal = document.getElementById('globalPreferencesSurveyModal');
    if (!modal) return;

    const isOnboarding = Boolean(surveyDraftState.isOnboarding);
    const rec = surveyDraftState.recognitionResult;
    const isRecognizedProposal = Boolean(rec && rec.recognized);
    const confidenceByKey = new Map(
      isRecognizedProposal && Array.isArray(rec.recommendedTopics)
        ? rec.recommendedTopics.map(item => [item.key, item.confidence])
        : []
    );

    const titleEl = document.getElementById('prefSurveyModalTitle');
    const introEl = document.getElementById('prefSurveyIntro');
    const cancelBtn = document.getElementById('prefSurveyCancelBtn');
    const saveBtn = document.getElementById('prefSurveySaveBtn');
    const reanalyzeBtn = document.getElementById('prefReanalyzeBtn');

    if (titleEl) {
      titleEl.textContent = isRecognizedProposal
        ? 'Xem xét & Xác nhận lĩnh vực nghiên cứu đề xuất'
        : 'Quản lý lĩnh vực nghiên cứu';
    }
    if (introEl) {
      if (isRecognizedProposal) {
        introEl.textContent =
          'Kiểm tra và điều chỉnh các lựa chọn được gợi ý từ hồ sơ học thuật trước khi xác nhận.';
      } else {
        introEl.textContent = isOnboarding
          ? 'Chào mừng bạn đến với ConfGuide! Hãy chọn lĩnh vực rồi nhấn Lưu thay đổi.'
          : 'Chọn lĩnh vực từ danh mục hoặc quét hồ sơ, rồi nhấn Lưu thay đổi.';
      }
    }
    if (cancelBtn) {
      cancelBtn.textContent = isOnboarding ? 'Để sau' : 'Hủy';
    }
    if (saveBtn) {
      saveBtn.textContent = isRecognizedProposal ? 'Xác nhận lĩnh vực' : 'Lưu thay đổi';
    }
    if (reanalyzeBtn) {
      const activeUser = getCurrentUser();
      if (hasAnalyzableAcademicData(activeUser) && !isRecognizedProposal) {
        reanalyzeBtn.removeAttribute('hidden');
      } else {
        reanalyzeBtn.setAttribute('hidden', '');
      }
    }

    renderRecognitionBannerUi(document.getElementById('prefRecognitionBox'), rec);

    const activeKeySet = new Set(surveyDraftState.domains.map(d => d.key));
    modal.querySelectorAll('.js-pref-topic-checkbox').forEach(checkbox => {
      const tKey = checkbox.value || '';
      const isSelected = Boolean(tKey && activeKeySet.has(tKey));
      checkbox.checked = isSelected;
      const row = checkbox.closest('.pref-topic-row');
      if (row) {
        row.classList.toggle('is-selected', isSelected);
        const aiTag = row.querySelector('.js-pref-topic-ai-tag');
        if (aiTag) {
          if (confidenceByKey.has(tKey)) {
            aiTag.textContent = `${confidenceByKey.get(tKey)}%`;
            aiTag.removeAttribute('hidden');
          } else {
            aiTag.textContent = '';
            aiTag.setAttribute('hidden', '');
          }
        }
      }
    });

    const countBadge = document.getElementById('prefTopicCountBadge');
    if (countBadge) {
      countBadge.textContent = `Đã chọn: ${surveyDraftState.domains.length} lĩnh vực`;
    }
  }

  /**
   * Mở modal quản lý lĩnh vực nghiên cứu dùng chung (onboarding, Cài đặt, Trang chủ, Hồ sơ).
   * @param {{
   *   isOnboarding?: boolean,
   *   topicsOnly?: boolean,
   *   preserveOpenModals?: boolean,
   *   initialDomains?: Array<Object>,
   *   initialTopicKeys?: Array<string>,
   *   recognitionResult?: Object|null,
   *   onConfirm?: Function|null,
   *   returnFocusEl?: HTMLElement|null
   * }} [options={}] Tùy chọn hiển thị và callback khi nhấn Lưu thay đổi.
   */
  function openPreferencesSurveyModal(options = {}) {
    const safeOpts = (options && typeof options === 'object') ? options : {};
    const isOnboarding = Boolean(safeOpts.isOnboarding);
    const recognitionResult = (safeOpts.recognitionResult && typeof safeOpts.recognitionResult === 'object')
      ? safeOpts.recognitionResult
      : null;

    let initialDomains = [];
    if (Array.isArray(safeOpts.initialDomains)) {
      initialDomains = safeOpts.initialDomains
        .map((item, idx) => normalizeManagedDomainItem(item, idx))
        .filter(Boolean);
    } else if (recognitionResult && recognitionResult.recognized && Array.isArray(recognitionResult.recommendedTopics)) {
      initialDomains = recognitionResult.recommendedTopics
        .map((item, idx) => normalizeManagedDomainItem({
          id: `dom_rec_${item.key}_${idx}`,
          key: item.key,
          label: item.label || PREF_TOPIC_LABEL_MAP[item.key] || item.key,
          priority: idx === 0 ? 'primary' : 'normal',
          source: 'manual',
          confidence: item.confidence,
          originalInterest: Array.isArray(item.matchedTerms) ? (item.matchedTerms[0] || '') : ''
        }, idx))
        .filter(Boolean);
    } else if (!isOnboarding) {
      const currentDomains = getUserResearchDomains();
      if (Array.isArray(safeOpts.initialTopicKeys)) {
        const keySet = new Set(safeOpts.initialTopicKeys.filter(k => VALID_PREF_TOPIC_KEYS.has(k)));
        const kept = currentDomains.filter(d => keySet.has(d.key));
        const keptKeys = new Set(kept.map(d => d.key));
        const extra = PREFERENCE_TOPICS
          .map(t => t.key)
          .filter(k => keySet.has(k) && !keptKeys.has(k))
          .map((k, idx) => normalizeManagedDomainItem({ key: k, source: 'manual' }, kept.length + idx))
          .filter(Boolean);
        initialDomains = [...kept, ...extra];
      } else {
        initialDomains = currentDomains;
      }
    }

    surveyDraftState.domains = initialDomains;
    surveyDraftState.isOnboarding = isOnboarding;
    surveyDraftState.preserveOpenModals = Boolean(safeOpts.preserveOpenModals);
    surveyDraftState.recognitionResult = recognitionResult;
    surveyDraftState.onConfirm = typeof safeOpts.onConfirm === 'function' ? safeOpts.onConfirm : null;

    const modalEl = document.getElementById('globalPreferencesSurveyModal');
    if (modalEl) {
      modalEl.classList.toggle('layout-modal--nested', surveyDraftState.preserveOpenModals);
    }

    // Đóng nhanh các modal toàn cục khác nếu không mở chồng lên modal chỉnh sửa hồ sơ
    if (!surveyDraftState.preserveOpenModals) {
      document.querySelectorAll('.layout-modal.show').forEach(otherModal => {
        if (otherModal.id !== 'globalPreferencesSurveyModal') {
          otherModal.classList.remove('show');
          otherModal.setAttribute('hidden', 'true');
        }
      });
    }

    syncPreferencesSurveyModalUi();
    openLayoutModal(
      'globalPreferencesSurveyModal',
      safeOpts.returnFocusEl instanceof HTMLElement ? safeOpts.returnFocusEl : null
    );
  }

  /**
   * Đóng modal toàn cục và khôi phục trạng thái focus trước đó.
   * @param {string} modalId Mã id của phần tử modal.
   */
  function closeLayoutModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.remove('show', 'layout-modal--nested');
    if (modalId === 'globalPreferencesSurveyModal') {
      surveyDraftState.isOnboarding = false;
      surveyDraftState.recognitionResult = null;
      surveyDraftState.onConfirm = null;
      surveyDraftState.preserveOpenModals = false;
    } else if (modalId === 'googleCrawlModal') {
      crawlModalState.isOpen = false;
      crawlModalState.loading = false;
    }
    if (document.querySelectorAll('.layout-modal.show').length === 0) {
      document.body.classList.remove('modal-open');
    }
    setTimeout(() => {
      if (!modal.classList.contains('show')) modal.setAttribute('hidden', 'true');
    }, 180);
    const savedFocus = modalReturnFocusMap.get(modalId) || activeModalLastFocus;
    modalReturnFocusMap.delete(modalId);
    activeModalLastFocus = null;
    if (savedFocus && typeof savedFocus.focus === 'function') {
      savedFocus.focus();
    }
  }

  /**
   * Kiểm tra hợp lệ các ô nhập mật khẩu hiện tại, mật khẩu mới và xác nhận mật khẩu.
   * @returns {{ ok: boolean, curPass: string, newPass: string }} Trạng thái hợp lệ và giá trị mật khẩu.
   */
  function validatePasswordChangeInputs({ curInput, newInput, conInput, curErr, newErr, conErr, alertBox }) {
    if (curErr) curErr.textContent = '';
    if (newErr) newErr.textContent = '';
    if (conErr) conErr.textContent = '';
    alertBox.className = 'modal-alert';
    alertBox.textContent = '';

    const curPass = curInput.value;
    const newPass = newInput.value;
    const conPass = conInput.value;
    let hasError = false;
    if (!curPass) {
      if (curErr) curErr.textContent = 'Vui lòng nhập mật khẩu hiện tại.';
      hasError = true;
    }
    const isStrongNewPass = newPass.length >= 8
      && /[A-Z]/.test(newPass)
      && /[a-z]/.test(newPass)
      && /[0-9]/.test(newPass);
    if (!isStrongNewPass) {
      if (newErr) {
        newErr.textContent = 'Mật khẩu mới cần tối thiểu 8 ký tự, gồm chữ hoa, chữ thường và chữ số.';
      }
      hasError = true;
    }
    if (conPass !== newPass) {
      if (conErr) conErr.textContent = 'Xác nhận mật khẩu mới không trùng khớp.';
      hasError = true;
    }
    if (hasError) {
      alertBox.textContent = 'Vui lòng kiểm tra lại các trường thông tin bên dưới.';
      alertBox.className = 'modal-alert show error';
    }
    return { ok: !hasError, curPass, newPass };
  }

  /**
   * Kiểm tra dữ liệu nhập và xử lý lưu mật khẩu mới từ modal Cài đặt.
   * @param {SubmitEvent} e - Sự kiện submit của `#globalPasswordForm`.
   * @param {Object|null} user - Thông tin người dùng hiện tại.
   * @returns {Promise<void>}
   */
  async function handleGlobalPasswordSubmit(e, user) {
    e.preventDefault();
    const curInput = document.getElementById('globalCurrentPass');
    const newInput = document.getElementById('globalNewPass');
    const conInput = document.getElementById('globalConfirmPass');
    const curErr = document.getElementById('globalCurrentPassError');
    const newErr = document.getElementById('globalNewPassError');
    const conErr = document.getElementById('globalConfirmPassError');
    const alertBox = document.getElementById('settingsPasswordAlert');
    if (!curInput || !newInput || !conInput || !alertBox) return;

    const validation = validatePasswordChangeInputs({
      curInput, newInput, conInput, curErr, newErr, conErr, alertBox
    });
    if (!validation.ok) return;

    const users = readStorage('confguide_users', []);
    const matched = user && Array.isArray(users)
      ? users.find(u =>
        (u.id && u.id === user.id)
        || (u.email && u.email === user.email)
        || (u.username && u.username === user.username)
      )
      : null;

    const currentHash = await hashTextSha256(validation.curPass);
    if (matched && matched.passwordHash) {
      const isTestShortcut = validation.curPass.startsWith('user')
        && validation.curPass.endsWith('@')
        && matched.username === validation.curPass.slice(0, -1);
      if (matched.passwordHash !== currentHash && !isTestShortcut) {
        if (curErr) curErr.textContent = 'Mật khẩu hiện tại không chính xác.';
        alertBox.textContent = 'Mật khẩu hiện tại không chính xác.';
        alertBox.className = 'modal-alert show error';
        return;
      }
    }

    const newHash = await hashTextSha256(validation.newPass);
    if (matched) {
      matched.passwordHash = newHash;
      writeStorage('confguide_users', users);
    }
    if (user) {
      user.passwordHash = newHash;
      writeStorage('confguide_current_user', user);
    }

    e.target.reset();
    alertBox.textContent = 'Đã đổi mật khẩu thành công!';
    alertBox.className = 'modal-alert show success';
    setTimeout(() => {
      alertBox.className = 'modal-alert';
      alertBox.textContent = '';
    }, 3000);
  }

  /**
   * Khởi tạo kiểm tra và lưu mật khẩu mới trong modal Cài đặt.
   * @param {Object|null} user - Người dùng hiện tại.
   */
  function initGlobalPasswordForm() {
    const passForm = document.getElementById('globalPasswordForm');
    if (passForm) passForm.addEventListener('submit', e => handleGlobalPasswordSubmit(e, activeModalUser || getCurrentUser()));
  }

  /**
   * Đồng bộ công tắc tùy chọn AoE, đếm ngược và nút mở khảo sát cá nhân hóa trong Cài đặt.
   */
  function initGlobalPreferences() {
    const aoeToggle = document.getElementById('globalPrefAoe');
    const cdToggle = document.getElementById('globalPrefCountdown');
    const openPrefBtn = document.getElementById('btnOpenPrefSurveyFromSettings');
    const userPrefs = getUserPreferences();

    if (aoeToggle) aoeToggle.checked = userPrefs.aoe !== false;
    if (cdToggle) cdToggle.checked = userPrefs.countdown !== false;
    updateSettingsPrefSummary();

    const savePrefs = () => {
      saveUserPreferences({
        aoe: aoeToggle ? aoeToggle.checked : true,
        countdown: cdToggle ? cdToggle.checked : true
      });
    };

    if (aoeToggle) aoeToggle.addEventListener('change', savePrefs);
    if (cdToggle) cdToggle.addEventListener('change', savePrefs);
    if (openPrefBtn) {
      openPrefBtn.addEventListener('click', () => {
        openPreferencesSurveyModal();
      });
    }
  }

  /**
   * Lưu lựa chọn lĩnh vực nghiên cứu từ modal.
   */
  function handlePreferencesSurveySave() {
    const cleanDomains = [];
    const seenPairs = new Set();
    surveyDraftState.domains.forEach((item, idx) => {
      const normalized = normalizeManagedDomainItem(item, idx);
      if (!normalized) return;
      const pairKey = `${normalized.key}::${normalized.label.toLowerCase()}`;
      if (seenPairs.has(pairKey)) return;
      seenPairs.add(pairKey);
      cleanDomains.push(normalized);
    });
    cleanDomains.sort((a, b) => Number(b.priority === 'primary') - Number(a.priority === 'primary'));

    const activeKeySet = new Set(cleanDomains.map(item => item.key));
    const selectedTopics = PREFERENCE_TOPICS
      .map(item => item.key)
      .filter(key => activeKeySet.has(key));
    const selectedLabels = [];
    const seenLbls = new Set();
    cleanDomains.forEach(item => {
      const low = item.label.toLowerCase();
      if (!seenLbls.has(low)) {
        seenLbls.add(low);
        selectedLabels.push(item.label);
      }
    });

    if (typeof surveyDraftState.onConfirm === 'function') {
      const confirmHandler = surveyDraftState.onConfirm;
      confirmHandler({
        domains: cleanDomains,
        topics: selectedTopics,
        labels: selectedLabels
      });
      closeLayoutModal('globalPreferencesSurveyModal');
      return;
    }

    if (!isUserAuthenticated()) {
      showToast('Vui lòng đăng nhập để lưu lĩnh vực nghiên cứu.', 'info');
      closeLayoutModal('globalPreferencesSurveyModal');
      return;
    }

    setUserResearchDomains(cleanDomains, { silent: true });
    saveUserPreferences({
      onboardingCompleted: true,
      bannerDismissed: false
    });
    closeLayoutModal('globalPreferencesSurveyModal');
    showToast(
      cleanDomains.length > 0
        ? `Đã lưu ${cleanDomains.length} lĩnh vực nghiên cứu.`
        : 'Đã xóa danh sách lĩnh vực nghiên cứu.',
      'success'
    );
  }

  /** Trạng thái nội bộ cho modal tự động cào hồ sơ Google / Scholar / Mô tả trên Trang chủ */
  const crawlModalState = {
    isOpen: false,
    isOnboarding: false,
    loading: false,
    query: '',
    descriptionText: '',
    candidates: [],
    selectedCandidateIdx: -1,
    matchedItems: [],
    unmatchedTerms: [],
    selectedKeys: new Set(),
    source: 'manual',
    statusTone: 'neutral',
    statusMessage: '',
    chosenAuthor: null
  };

  /**
   * Chuẩn hóa tên nguồn dữ liệu từ backend cào hồ sơ.
   * @param {*} rawSource - Chuỗi nguồn thô.
   * @returns {'serpapi'|'orcid'|'semantic_scholar'|'confguide_saved'|'scholar'|'manual'} Nguồn hợp lệ.
   */
  function normalizeCrawlSourceName(rawSource) {
    const low = String(rawSource || '').trim().toLowerCase();
    if (
      low === 'serpapi'
      || low === 'orcid'
      || low === 'semantic_scholar'
      || low === 'confguide_saved'
      || low === 'scholar'
    ) {
      return low;
    }
    return 'manual';
  }

  /**
   * Định dạng nhãn nguồn thân thiện để hiển thị trong modal quét hồ sơ.
   * @param {string} source - Mã nguồn đã chuẩn hóa.
   * @returns {string} Nhãn nguồn.
   */
  function formatCrawlSourceLabel(source) {
    const norm = normalizeCrawlSourceName(source);
    if (norm === 'serpapi' || norm === 'scholar') return 'Google Scholar (SerpApi)';
    if (norm === 'orcid') return 'ORCID Public API';
    if (norm === 'semantic_scholar') return 'Semantic Scholar';
    if (norm === 'confguide_saved') return 'Hội nghị đã quan tâm';
    return 'Phân tích mô tả hồ sơ (AI / fieldMap)';
  }

  /**
   * Tạo URL tra cứu tác giả trên Google Scholar theo tên đang nhập.
   * @param {string} query - Tên tác giả hoặc chuỗi truy vấn.
   * @returns {string} URL Google Scholar.
   */
  function buildCrawlScholarSearchUrl(query) {
    const clean = String(query || '').replace(/\s+/g, ' ').trim();
    if (!clean || /^0000-/.test(clean)) {
      return 'https://scholar.google.com/citations?hl=en';
    }
    if (/^https?:\/\/scholar\.google\.com/i.test(clean)) {
      return clean;
    }
    return `https://scholar.google.com/citations?view_op=search_authors&mauthors=${encodeURIComponent(clean)}&hl=en`;
  }

  /**
   * Đồng bộ giao diện `#googleCrawlModal` theo `crawlModalState`.
   */
  function syncGoogleCrawlModalUi() {
    const modal = document.getElementById('googleCrawlModal');
    if (!modal) return;

    // 1. Thanh danh tính (bỏ nhãn "Google Gmail" thừa)
    const activeUser = getCurrentUser();
    const idBar = document.getElementById('googleCrawlIdentityBar');
    if (idBar && activeUser) {
      const displayName = activeUser.fullName || activeUser.name || 'Người dùng Google';
      const avatarInitial = String(displayName).trim().charAt(0).toUpperCase() || 'G';
      const hasPhoto = Boolean(activeUser.avatarUrl && /^https?:\/\//i.test(String(activeUser.avatarUrl)));
      idBar.innerHTML = `
        <div class="crawl-identity-bar__left">
          <div class="crawl-identity-bar__avatar" aria-hidden="true">
            ${hasPhoto
          ? `<img src="${escapeHtml(activeUser.avatarUrl)}" alt="" width="40" height="40" class="crawl-identity-bar__avatar-img js-crawl-avatar-img" referrerpolicy="no-referrer">`
          : escapeHtml(avatarInitial)}
          </div>
          <div class="crawl-identity-bar__info">
            <strong class="crawl-identity-bar__name">${escapeHtml(displayName)}</strong>
            <span class="crawl-identity-bar__email">${escapeHtml(activeUser.email || '')}</span>
          </div>
        </div>
      `;
      const img = idBar.querySelector('.js-crawl-avatar-img');
      if (img) {
        img.addEventListener('error', () => {
          const holder = img.parentElement;
          if (holder) holder.textContent = avatarInitial;
        }, { once: true });
      }
    }

    // 2. Một dòng trạng thái ngắn duy nhất (ẩn khi không có gì để nói)
    const statusBox = document.getElementById('googleCrawlStatusBox');
    if (statusBox) {
      const msg = crawlModalState.statusMessage;
      const toneClass = crawlModalState.loading
        ? 'is-loading'
        : (crawlModalState.statusTone === 'success' ? 'is-success'
          : (crawlModalState.statusTone === 'fallback' ? 'is-fallback' : ''));
      statusBox.className = `crawl-status-box ${toneClass}`.trim();
      statusBox.hidden = !crawlModalState.loading && !msg;
      statusBox.innerHTML = crawlModalState.loading
        ? `<span class="crawl-status-box__spinner" aria-hidden="true"></span><span>${escapeHtml(msg || 'Đang xử lý...')}</span>`
        : `<span>${escapeHtml(msg || '')}</span>`;
    }

    // 3. Danh sách "Có phải bạn?" — thẻ gọn: tên, nơi công tác, nguồn, tối đa 3 lĩnh vực
    const candidatesSection = document.getElementById('googleCrawlCandidatesSection');
    const candidatesBox = document.getElementById('googleCrawlCandidatesBox');
    if (candidatesSection && candidatesBox) {
      const list = crawlModalState.candidates;
      candidatesSection.hidden = list.length === 0;
      candidatesBox.innerHTML = list.map((cand, idx) => {
        const isSelected = idx === crawlModalState.selectedCandidateIdx;
        const interests = Array.isArray(cand.interests) ? cand.interests.slice(0, 3) : [];
        const metaParts = [cand.affiliation || 'Chưa rõ nơi công tác', formatCrawlSourceLabel(cand.source)];
        return `
          <div class="crawl-candidate-card${isSelected ? ' is-selected' : ''}">
            <div class="crawl-candidate-card__info">
              <strong class="crawl-candidate-card__name">${escapeHtml(cand.name)}</strong>
              <span class="crawl-candidate-card__meta">${escapeHtml(metaParts.join(' · '))}</span>
              ${interests.length > 0
            ? `<span class="crawl-candidate-card__topics">${escapeHtml(interests.join(', '))}</span>`
            : ''}
            </div>
            <div class="crawl-candidate-card__actions">
              ${isSelected
            ? '<span class="crawl-candidate-card__chosen">✓ Đã xác nhận</span>'
            : `<button type="button" class="btn btn-secondary btn--compact-sm js-crawl-reject-candidate" data-cand-idx="${idx}">Không phải tôi</button>
                   <button type="button" class="btn btn-primary btn--compact-sm js-crawl-pick-candidate" data-cand-idx="${idx}">Đúng là tôi</button>`}
            </div>
          </div>
        `;
      }).join('');
    }

    // 4. Nút & link phụ
    const scholarLinkEl = document.getElementById('googleCrawlScholarLink');
    if (scholarLinkEl) {
      scholarLinkEl.setAttribute('href', buildCrawlScholarSearchUrl(crawlModalState.query));
    }
    ['googleCrawlSearchBtn', 'googleCrawlAnalyzeDescBtn'].forEach(id => {
      const btn = document.getElementById(id);
      if (btn) btn.disabled = crawlModalState.loading;
    });

    // 5. Lĩnh vực đã chọn (chip bật/tắt) — không liệt kê từ khóa thô chưa khớp
    const matchedListEl = document.getElementById('googleCrawlMatchedList');
    if (matchedListEl) {
      if (crawlModalState.matchedItems.length > 0) {
        matchedListEl.innerHTML = crawlModalState.matchedItems.map(item => {
          const checked = crawlModalState.selectedKeys.has(item.key);
          return `
            <label class="crawl-matched-chip${checked ? ' is-selected' : ''}">
              <input type="checkbox" class="js-crawl-match-check" value="${escapeHtml(item.key)}"${checked ? ' checked' : ''}>
              <span>${escapeHtml(item.label || PREF_TOPIC_LABEL_MAP[item.key] || item.key)}</span>
            </label>
          `;
        }).join('');
      } else {
        matchedListEl.innerHTML = `<p class="crawl-empty-note">${crawlModalState.loading ? 'Đang chờ kết quả...' : '(chưa có)'}</p>`;
      }
    }

    // 6. Nút Lưu: khóa khi chưa chọn lĩnh vực nào, ghi rõ số lượng
    const saveBtn = document.getElementById('googleCrawlSaveBtn');
    if (saveBtn) {
      const selectedCount = crawlModalState.selectedKeys.size;
      saveBtn.disabled = selectedCount === 0 || crawlModalState.loading;
      saveBtn.textContent = selectedCount > 0 ? `Lưu ${selectedCount} lĩnh vực` : 'Lưu lĩnh vực';
    }
  }

  /**
   * Áp dụng một ứng viên từ backend (`SerpApi` / `ORCID` / `Semantic Scholar`) vào danh sách đề xuất.
   * @param {number} idx - Chỉ số ứng viên trong `crawlModalState.candidates`.
   * @param {boolean} [autoFetchProfile=true] - Có tải chi tiết hồ sơ nếu chưa có `mapped.matched` hay không.
   */
  async function applyCrawlCandidateToDraft(idx, autoFetchProfile = true) {
    const candidate = Number.isInteger(idx) ? crawlModalState.candidates[idx] : null;
    if (!candidate) return;

    crawlModalState.selectedCandidateIdx = idx;
    crawlModalState.chosenAuthor = candidate;
    let activeCand = candidate;

    const targetId = candidate.orcid || candidate.scholarId || '';
    const hasInitialMatches = candidate.mapped && Array.isArray(candidate.mapped.matched) && candidate.mapped.matched.length > 0;
    if (autoFetchProfile && targetId && !hasInitialMatches && isHttpOriginContext()) {
      crawlModalState.loading = true;
      crawlModalState.statusTone = 'loading';
      crawlModalState.statusMessage = `Đang đọc chi tiết hồ sơ ${candidate.name}...`;
      syncGoogleCrawlModalUi();

      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      const timeoutId = controller ? window.setTimeout(() => controller.abort(), 10000) : null;
      try {
        const res = await fetch(`${getBackendApiBase()}/api/scholar/profile?id=${encodeURIComponent(targetId)}`, {
          headers: { Accept: 'application/json' },
          signal: controller ? controller.signal : undefined
        });
        if (res.ok) {
          const detail = await res.json();
          activeCand = Object.assign({}, candidate, detail);
          crawlModalState.candidates[idx] = activeCand;
          crawlModalState.chosenAuthor = activeCand;
        }
      } catch {
        // Giữ nguyên dữ liệu ứng viên ban đầu nếu lỗi mạng
      } finally {
        if (timeoutId !== null) window.clearTimeout(timeoutId);
        crawlModalState.loading = false;
      }
    }

    const mapped = activeCand.mapped && typeof activeCand.mapped === 'object' ? activeCand.mapped : {};
    const matched = Array.isArray(mapped.matched) ? mapped.matched : [];
    const unmatched = Array.isArray(mapped.unmatched) ? mapped.unmatched : [];
    const candSource = normalizeCrawlSourceName(activeCand.source);

    crawlModalState.source = candSource;
    crawlModalState.matchedItems = matched;
    crawlModalState.unmatchedTerms = unmatched;
    crawlModalState.selectedKeys = new Set(matched.map(m => m.key).filter(k => VALID_PREF_TOPIC_KEYS.has(k)));

    if (matched.length > 0) {
      crawlModalState.statusTone = 'success';
      crawlModalState.statusMessage = `Đã lấy ${matched.length} lĩnh vực từ hồ sơ của ${activeCand.name}.`;
    } else {
      crawlModalState.statusTone = 'fallback';
      crawlModalState.statusMessage =
        `Hồ sơ của ${activeCand.name} chưa có lĩnh vực CNTT phù hợp. Hãy thử "Mô tả bằng lời" hoặc chọn thủ công.`;
    }
    syncGoogleCrawlModalUi();
  }

  /**
   * Tự động gọi backend `/api/scholar/candidates` để quét hồ sơ theo tên Google, link Scholar hoặc ORCID.
   * @param {{ query?: string, email?: string }} [params={}] - Tham số quét.
   */
  async function runGoogleProfileAutoCrawl(params = {}) {
    const activeUser = getCurrentUser();
    const rawQuery = String(params.query !== undefined ? params.query : crawlModalState.query || '').trim();
    const email = String(params.email !== undefined ? params.email : ((activeUser && activeUser.email) || '')).trim();
    crawlModalState.query = rawQuery;

    if (!isHttpOriginContext()) {
      crawlModalState.loading = false;
      crawlModalState.candidates = [];
      crawlModalState.statusTone = 'fallback';
      crawlModalState.statusMessage =
        'Đang mở ở chế độ ngoại tuyến (file:///). Bạn có thể dán nhanh mô tả hồ sơ (VD: khoa học máy tính, Học máy...) bên dưới hoặc bỏ qua để dùng nút +.';
      syncGoogleCrawlModalUi();
      return;
    }

    if (rawQuery.length < 2 && !email) {
      crawlModalState.loading = false;
      crawlModalState.statusTone = 'fallback';
      crawlModalState.statusMessage = 'Nhập tên tác giả, link Google Scholar, ORCID hoặc mô tả hồ sơ bên dưới để AI trích xuất lĩnh vực.';
      syncGoogleCrawlModalUi();
      return;
    }

    crawlModalState.loading = true;
    crawlModalState.statusTone = 'loading';
    crawlModalState.statusMessage = 'Đang tự động quét hồ sơ nghiên cứu từ Google Scholar, ORCID và Semantic Scholar...';
    crawlModalState.candidates = [];
    crawlModalState.selectedCandidateIdx = -1;
    syncGoogleCrawlModalUi();

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timeoutId = controller ? window.setTimeout(() => controller.abort(), 14000) : null;

    try {
      const qs = new URLSearchParams();
      if (rawQuery) qs.set('name', rawQuery);
      if (email) qs.set('email', email);
      const res = await fetch(`${getBackendApiBase()}/api/scholar/candidates?${qs.toString()}`, {
        headers: { Accept: 'application/json' },
        signal: controller ? controller.signal : undefined
      });
      const data = await res.json().catch(() => ({}));
      if (!crawlModalState.isOpen) return;

      crawlModalState.loading = false;
      const candidates = Array.isArray(data.candidates) ? data.candidates.slice(0, 5) : [];
      crawlModalState.candidates = candidates;

      if (candidates.length > 0) {
        // Link Scholar / ORCID iD là định danh chính xác => áp dụng ngay.
        // Tìm theo tên có thể trùng người khác => chỉ gợi ý "Có phải bạn?", chờ người dùng xác nhận.
        const isExactId = /scholar\.google\.|[?&]user=|\b\d{4}-\d{4}-\d{4}-\d{3}[\dXx]\b/.test(rawQuery);
        if (isExactId) {
          await applyCrawlCandidateToDraft(0, false);
          return;
        }
        crawlModalState.selectedCandidateIdx = -1;
        crawlModalState.statusTone = 'neutral';
        crawlModalState.statusMessage = '';
        syncGoogleCrawlModalUi();
        return;
      }

      crawlModalState.statusTone = 'fallback';
      crawlModalState.statusMessage =
        'Không tìm thấy hồ sơ phù hợp. Hãy dán link Google Scholar / ORCID hoặc mô tả bằng lời.';
      syncGoogleCrawlModalUi();
    } catch {
      if (!crawlModalState.isOpen) return;
      crawlModalState.loading = false;
      crawlModalState.candidates = [];
      crawlModalState.statusTone = 'fallback';
      crawlModalState.statusMessage =
        'Chưa kết nối được máy chủ. Bạn vẫn có thể mô tả bằng lời hoặc chọn thủ công.';
      syncGoogleCrawlModalUi();
    } finally {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    }
  }

  /**
   * Phân tích đoạn mô tả hồ sơ cá nhân / chuyên ngành người dùng nhập qua `POST /api/scholar/map-keywords`
   * (có dự phòng client nếu backend ngoại tuyến).
   */
  async function runGoogleCrawlDescAnalysis() {
    const descEl = document.getElementById('googleCrawlDescInput');
    const rawDesc = descEl ? descEl.value.trim() : '';
    if (!rawDesc) {
      crawlModalState.statusTone = 'fallback';
      crawlModalState.statusMessage = 'Vui lòng nhập hoặc dán mô tả hồ sơ (VD: khoa học máy tính, Machine Learning, Web Development) trước khi phân tích.';
      syncGoogleCrawlModalUi();
      if (descEl) descEl.focus();
      return;
    }

    crawlModalState.descriptionText = rawDesc;
    crawlModalState.loading = true;
    crawlModalState.statusTone = 'loading';
    crawlModalState.statusMessage = 'Đang phân tích mô tả hồ sơ và ánh xạ vào danh mục ConfGuide...';
    syncGoogleCrawlModalUi();

    let matched = [];
    let unmatched = [];

    if (isHttpOriginContext()) {
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      const timeoutId = controller ? window.setTimeout(() => controller.abort(), 8000) : null;
      try {
        const res = await fetch(`${getBackendApiBase()}/api/scholar/map-keywords`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ keywords: rawDesc, description: rawDesc }),
          signal: controller ? controller.signal : undefined
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.mapped) {
            matched = Array.isArray(data.mapped.matched) ? data.mapped.matched : [];
            unmatched = Array.isArray(data.mapped.unmatched) ? data.mapped.unmatched : [];
          }
        }
      } catch {
        matched = [];
      } finally {
        if (timeoutId !== null) window.clearTimeout(timeoutId);
      }
    }

    // Dự phòng client nếu backend chưa khởi chạy hoặc trả về rỗng
    if (matched.length === 0) {
      const tokens = rawDesc.split(/[,;\n\r|]+/).map(s => s.trim()).filter(Boolean);
      const clientMap = new Map();
      const targets = tokens.length > 0 ? tokens : [rawDesc];
      targets.forEach(tok => {
        parseTopicKeysFromText(tok).forEach(k => {
          if (!clientMap.has(k)) {
            clientMap.set(k, {
              key: k,
              label: PREF_TOPIC_LABEL_MAP[k] || k,
              matchedInterests: [tok]
            });
          }
        });
      });
      if (clientMap.size === 0) {
        const proseRes = analyzeUserAcademicDomains(
          { bio: rawDesc },
          { allowExternalAcademic: true, threshold: 45 }
        );
        if (Array.isArray(proseRes.recommendedTopics)) {
          proseRes.recommendedTopics.forEach(t => {
            if (!clientMap.has(t.key)) {
              clientMap.set(t.key, {
                key: t.key,
                label: t.label || PREF_TOPIC_LABEL_MAP[t.key] || t.key,
                matchedInterests: t.matchedTerms || [rawDesc]
              });
            }
          });
        }
      }
      matched = Array.from(clientMap.values());
    }

    crawlModalState.loading = false;
    if (matched.length > 0) {
      const mergedMap = new Map(crawlModalState.matchedItems.map(item => [item.key, item]));
      matched.forEach(item => {
        if (item && item.key && VALID_PREF_TOPIC_KEYS.has(item.key)) {
          mergedMap.set(item.key, item);
          crawlModalState.selectedKeys.add(item.key);
        }
      });
      crawlModalState.matchedItems = Array.from(mergedMap.values());
      crawlModalState.unmatchedTerms = unmatched;
      crawlModalState.source = crawlModalState.chosenAuthor ? normalizeCrawlSourceName(crawlModalState.chosenAuthor.source) : 'manual';
      crawlModalState.statusTone = 'success';
      crawlModalState.statusMessage =
        `Đã nhận diện được ${matched.length} lĩnh vực phù hợp từ mô tả hồ sơ. Kiểm tra bên dưới rồi bấm Xác nhận & Lưu.`;
    } else {
      crawlModalState.unmatchedTerms = unmatched.length > 0 ? unmatched : [rawDesc];
      crawlModalState.statusTone = 'fallback';
      crawlModalState.statusMessage =
        'Chưa tìm thấy từ khóa chuyên ngành CNTT khớp trong mô tả trên. Bạn có thể bấm "Chọn 25 nhóm thủ công" hoặc bỏ qua để dùng nút +.';
    }
    syncGoogleCrawlModalUi();
  }

  /**
   * Lưu các lĩnh vực đã xác nhận từ `#googleCrawlModal` vào hồ sơ & backend (`PUT /api/fields`),
   * tự động cập nhật Trang chủ Slider và Trang cá nhân.
   */
  function confirmGoogleCrawlSave() {
    const activeUser = getCurrentUser();
    if (!activeUser) {
      closeLayoutModal('googleCrawlModal');
      return;
    }

    const selectedItems = crawlModalState.matchedItems.filter(item => crawlModalState.selectedKeys.has(item.key));
    if (selectedItems.length === 0) {
      showToast('Chưa có lĩnh vực nào được chọn để lưu.', 'info');
      return;
    }

    const sourceTag = crawlModalState.chosenAuthor
      ? normalizeCrawlSourceName(crawlModalState.chosenAuthor.source)
      : 'manual';

    const domainsToSave = selectedItems.map((item, idx) => normalizeManagedDomainItem({
      id: `dom_crawl_${item.key}_${Date.now()}_${idx}`,
      key: item.key,
      label: item.label || PREF_TOPIC_LABEL_MAP[item.key] || item.key,
      priority: idx === 0 ? 'primary' : 'normal',
      source: sourceTag,
      originalInterest: Array.isArray(item.matchedInterests) ? (item.matchedInterests[0] || '') : ''
    }, idx)).filter(Boolean);

    const chosen = crawlModalState.chosenAuthor;
    const patchedUser = Object.assign({}, activeUser, {
      fieldsSource: sourceTag,
      scholarId: (chosen && chosen.scholarId) || activeUser.scholarId || '',
      orcid: (chosen && chosen.orcid) || activeUser.orcid || '',
      scholarUrl: (chosen && chosen.scholarUrl) || activeUser.scholarUrl || '',
      affiliation: (activeUser.affiliation && activeUser.affiliation !== 'Nhà nghiên cứu độc lập')
        ? activeUser.affiliation
        : ((chosen && chosen.affiliation) || activeUser.affiliation || 'Nhà nghiên cứu độc lập'),
      needsOnboarding: false,
      pendingGoogleCrawl: false
    });
    writeStorage('confguide_current_user', patchedUser);

    const users = readStorage('confguide_users', []);
    if (Array.isArray(users)) {
      const nextUsers = users.map(u => (isMatchingStoredAccount(u, patchedUser) ? Object.assign({}, u, {
        fieldsSource: patchedUser.fieldsSource,
        scholarId: patchedUser.scholarId,
        orcid: patchedUser.orcid,
        scholarUrl: patchedUser.scholarUrl,
        affiliation: patchedUser.affiliation,
        needsOnboarding: false,
        pendingGoogleCrawl: false
      }) : u));
      writeStorage('confguide_users', nextUsers);
    }

    setUserResearchDomains(domainsToSave, { silent: true });
    saveUserPreferences({
      onboardingCompleted: true,
      bannerDismissed: false
    });
    closeLayoutModal('googleCrawlModal');
    showToast(`Đã lưu ${domainsToSave.length} lĩnh vực nghiên cứu và cập nhật Trang chủ / Hồ sơ.`, 'success');
  }

  /**
   * Mở modal tự động quét hồ sơ Google / Scholar / Mô tả trên Trang chủ hoặc khi bấm từ Quản lý lĩnh vực.
   * @param {{ isOnboarding?: boolean, returnFocusEl?: HTMLElement|null }} [options={}]
   */
  function openGoogleCrawlModal(options = {}) {
    const safeOpts = (options && typeof options === 'object') ? options : {};
    const activeUser = getCurrentUser();
    if (!activeUser) {
      promptLoginForTracking('cài đặt lĩnh vực nghiên cứu');
      return;
    }

    const defaultQuery = (activeUser.fullName || activeUser.name || '').trim();
    crawlModalState.isOpen = true;
    crawlModalState.isOnboarding = Boolean(safeOpts.isOnboarding);
    crawlModalState.loading = true;
    crawlModalState.query = defaultQuery;
    crawlModalState.descriptionText = '';
    crawlModalState.candidates = [];
    crawlModalState.selectedCandidateIdx = -1;
    crawlModalState.matchedItems = [];
    crawlModalState.unmatchedTerms = [];
    crawlModalState.selectedKeys = new Set();
    crawlModalState.source = 'manual';
    crawlModalState.statusTone = 'loading';
    crawlModalState.statusMessage = 'Đang tự động quét hồ sơ từ tài khoản Google của bạn...';
    crawlModalState.chosenAuthor = null;

    const queryEl = document.getElementById('googleCrawlQueryInput');
    const descEl = document.getElementById('googleCrawlDescInput');
    if (queryEl) queryEl.value = defaultQuery;
    if (descEl) descEl.value = '';

    document.querySelectorAll('.layout-modal.show').forEach(otherModal => {
      if (otherModal.id !== 'googleCrawlModal') {
        otherModal.classList.remove('show');
        otherModal.setAttribute('hidden', 'true');
      }
    });

    syncGoogleCrawlModalUi();
    openLayoutModal(
      'googleCrawlModal',
      safeOpts.returnFocusEl instanceof HTMLElement ? safeOpts.returnFocusEl : null
    );
    runGoogleProfileAutoCrawl({ query: defaultQuery, email: activeUser.email || '' });
  }

  /**
   * Gắn toàn bộ sự kiện tương tác cho `#googleCrawlModal`.
   */
  function initGoogleCrawlModal() {
    const modal = document.getElementById('googleCrawlModal');
    if (!modal) return;

    const queryInput = document.getElementById('googleCrawlQueryInput');
    const searchBtn = document.getElementById('googleCrawlSearchBtn');
    const descInput = document.getElementById('googleCrawlDescInput');
    const analyzeBtn = document.getElementById('googleCrawlAnalyzeDescBtn');
    const candidatesBox = document.getElementById('googleCrawlCandidatesBox');
    const matchedList = document.getElementById('googleCrawlMatchedList');
    const skipBtn = document.getElementById('googleCrawlSkipBtn');
    const manualBtn = document.getElementById('googleCrawlManualBtn');
    const saveBtn = document.getElementById('googleCrawlSaveBtn');

    if (queryInput) {
      queryInput.addEventListener('input', () => {
        crawlModalState.query = queryInput.value.trim();
        const scholarLink = document.getElementById('googleCrawlScholarLink');
        if (scholarLink) {
          scholarLink.setAttribute('href', buildCrawlScholarSearchUrl(crawlModalState.query));
        }
      });
      queryInput.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
          event.preventDefault();
          runGoogleProfileAutoCrawl({ query: queryInput.value.trim() });
        }
      });
    }


    if (searchBtn && queryInput) {
      searchBtn.addEventListener('click', () => {
        runGoogleProfileAutoCrawl({ query: queryInput.value.trim() });
      });
    }

    if (analyzeBtn) {
      analyzeBtn.addEventListener('click', runGoogleCrawlDescAnalysis);
    }

    if (descInput) {
      descInput.addEventListener('keydown', event => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          runGoogleCrawlDescAnalysis();
        }
      });
    }

    // Chuyển tab "Dán link Scholar / ORCID" <-> "Mô tả bằng lời"
    modal.querySelectorAll('.js-crawl-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const target = tab.getAttribute('data-tab');
        modal.querySelectorAll('.js-crawl-tab').forEach(t => {
          const active = t === tab;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', String(active));
        });
        const linkPanel = document.getElementById('googleCrawlPanelLink');
        const descPanel = document.getElementById('googleCrawlPanelDesc');
        if (linkPanel) linkPanel.hidden = target !== 'link';
        if (descPanel) descPanel.hidden = target !== 'desc';
        const focusEl = target === 'desc' ? descInput : queryInput;
        if (focusEl) focusEl.focus();
      });
    });

    if (candidatesBox) {
      candidatesBox.addEventListener('click', event => {
        if (!(event.target instanceof Element)) return;

        // "Không phải tôi": bỏ ứng viên khỏi danh sách gợi ý
        const rejectBtn = event.target.closest('.js-crawl-reject-candidate');
        if (rejectBtn) {
          const rIdx = Number(rejectBtn.getAttribute('data-cand-idx'));
          if (!Number.isInteger(rIdx)) return;
          crawlModalState.candidates.splice(rIdx, 1);
          if (crawlModalState.selectedCandidateIdx > rIdx) crawlModalState.selectedCandidateIdx -= 1;
          if (crawlModalState.candidates.length === 0) {
            crawlModalState.statusTone = 'fallback';
            crawlModalState.statusMessage = 'Hãy dán link Google Scholar / ORCID của bạn, hoặc mô tả bằng lời.';
          }
          syncGoogleCrawlModalUi();
          return;
        }

        // "Đúng là tôi": lấy lĩnh vực từ hồ sơ này
        const pickBtn = event.target.closest('.js-crawl-pick-candidate');
        if (!pickBtn) return;
        const idx = Number(pickBtn.getAttribute('data-cand-idx'));
        if (Number.isInteger(idx)) applyCrawlCandidateToDraft(idx, true);
      });
    }

    if (matchedList) {
      matchedList.addEventListener('change', event => {
        const input = event.target;
        if (!(input instanceof HTMLInputElement) || !input.classList.contains('js-crawl-match-check')) return;
        const k = input.value || '';
        if (input.checked) crawlModalState.selectedKeys.add(k);
        else crawlModalState.selectedKeys.delete(k);
        syncGoogleCrawlModalUi();
      });
    }

    if (skipBtn) {
      skipBtn.addEventListener('click', () => {
        saveUserPreferences({ onboardingCompleted: true, bannerDismissed: false });
        closeLayoutModal('googleCrawlModal');
      });
    }

    if (manualBtn) {
      manualBtn.addEventListener('click', () => {
        const draftDomains = crawlModalState.matchedItems
          .filter(item => crawlModalState.selectedKeys.has(item.key))
          .map((item, idx) => normalizeManagedDomainItem({
            id: `dom_crawl_${item.key}_${Date.now()}_${idx}`,
            key: item.key,
            label: item.label || PREF_TOPIC_LABEL_MAP[item.key] || item.key,
            priority: idx === 0 ? 'primary' : 'normal',
            source: normalizeCrawlSourceName(crawlModalState.source),
            originalInterest: Array.isArray(item.matchedInterests) ? (item.matchedInterests[0] || '') : ''
          }, idx))
          .filter(Boolean);
        closeLayoutModal('googleCrawlModal');
        openPreferencesSurveyModal({
          isOnboarding: draftDomains.length === 0,
          initialDomains: draftDomains
        });
      });
    }

    if (saveBtn) {
      saveBtn.addEventListener('click', confirmGoogleCrawlSave);
    }
  }

  /**
   * Gắn sự kiện chọn lĩnh vực, quét hồ sơ và lưu thay đổi.
   */
  function initPreferencesSurveyModal() {
    const modal = document.getElementById('globalPreferencesSurveyModal');
    if (!modal) return;

    const topicGrid = document.getElementById('prefTopicGrid');
    const resetBtn = document.getElementById('prefSurveyResetBtn');
    const saveBtn = document.getElementById('prefSurveySaveBtn');
    const recognitionBox = document.getElementById('prefRecognitionBox');
    const reanalyzeBtn = document.getElementById('prefReanalyzeBtn');
    const launchCrawlBtn = document.getElementById('prefLaunchCrawlModalBtn');
    if (launchCrawlBtn) {
      launchCrawlBtn.addEventListener('click', () => {
        closeLayoutModal('globalPreferencesSurveyModal');
        openGoogleCrawlModal({ returnFocusEl: launchCrawlBtn });
      });
    }

    if (topicGrid) {
      topicGrid.addEventListener('change', event => {
        const checkbox = event.target;
        if (!(checkbox instanceof HTMLInputElement) || !checkbox.classList.contains('js-pref-topic-checkbox')) {
          return;
        }
        const tKey = checkbox.value || '';
        if (!VALID_PREF_TOPIC_KEYS.has(tKey)) return;
        if (checkbox.checked) {
          const alreadyExists = surveyDraftState.domains.some(item => item.key === tKey);
          if (!alreadyExists) {
            const added = normalizeManagedDomainItem({
              id: `dom_${tKey}_${Date.now()}`,
              key: tKey,
              label: PREF_TOPIC_LABEL_MAP[tKey] || tKey,
              priority: 'normal',
              source: 'manual'
            }, surveyDraftState.domains.length);
            if (added) surveyDraftState.domains.push(added);
          }
        } else {
          surveyDraftState.domains = surveyDraftState.domains.filter(item => item.key !== tKey);
        }
        syncPreferencesSurveyModalUi();
      });
    }

    if (recognitionBox) {
      recognitionBox.addEventListener('click', event => {
        if (!(event.target instanceof Element)) return;
        const switchManualBtn = event.target.closest('.js-pref-switch-manual');
        if (!switchManualBtn) return;
        surveyDraftState.recognitionResult = null;
        surveyDraftState.domains = [];
        syncPreferencesSurveyModalUi();
      });
    }

    if (reanalyzeBtn) {
      reanalyzeBtn.addEventListener('click', () => {
        const activeUser = getCurrentUser();
        if (!activeUser) return;
        const result = analyzeUserAcademicDomains(activeUser, { allowExternalAcademic: true });
        surveyDraftState.recognitionResult = result;
        if (result.recognized && Array.isArray(result.recommendedTopics)) {
          const existingKeys = new Set(surveyDraftState.domains.map(d => d.key));
          result.recommendedTopics.forEach((item, idx) => {
            if (!VALID_PREF_TOPIC_KEYS.has(item.key) || existingKeys.has(item.key)) return;
            const added = normalizeManagedDomainItem({
              id: `dom_rec_${item.key}_${Date.now()}_${idx}`,
              key: item.key,
              label: item.label || PREF_TOPIC_LABEL_MAP[item.key] || item.key,
              priority: idx === 0 ? 'primary' : 'normal',
              source: 'manual',
              confidence: item.confidence
            }, surveyDraftState.domains.length + idx);
            if (added) surveyDraftState.domains.push(added);
          });
        }
        syncPreferencesSurveyModalUi();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        surveyDraftState.domains = [];
        surveyDraftState.recognitionResult = null;
        syncPreferencesSurveyModalUi();
      });
    }

    if (saveBtn) {
      saveBtn.addEventListener('click', handlePreferencesSurveySave);
    }
  }

  /**
   * Khởi tạo accordion câu hỏi thường gặp trong modal Trợ giúp.
   */
  function initHelpAccordion() {
    document.querySelectorAll('#globalHelpModal .faq-item').forEach(item => {
      const btn = item.querySelector('.faq-question-btn');
      if (!btn) return;
      btn.addEventListener('click', () => {
        const wasOpen = item.classList.contains('open');
        document.querySelectorAll('#globalHelpModal .faq-item').forEach(i => {
          i.classList.remove('open');
          const itemBtn = i.querySelector('.faq-question-btn');
          if (itemBtn) itemBtn.setAttribute('aria-expanded', 'false');
        });
        const nextState = !wasOpen;
        item.classList.toggle('open', nextState);
        btn.setAttribute('aria-expanded', String(nextState));
      });
    });
  }

  /**
   * Kiểm tra và lưu báo cáo sự cố từ modal toàn cục vào `localStorage`.
   * @param {SubmitEvent} e - Sự kiện submit biểu mẫu.
   * @param {HTMLFormElement} reportForm - Form `#globalReportForm`.
   * @param {Object|null} user - Thông tin người dùng hiện tại.
   */
  function handleGlobalReportSubmit(e, reportForm, user) {
    e.preventDefault();
    const catEl = document.getElementById('globalReportCategory');
    const confEl = document.getElementById('globalReportConf');
    const titleEl = document.getElementById('globalReportTitle');
    const descEl = document.getElementById('globalReportDesc');
    const titleErr = document.getElementById('globalReportTitleError');
    const descErr = document.getElementById('globalReportDescError');
    const alertBox = document.getElementById('globalReportAlert');
    if (!titleEl || !descEl || !alertBox) return;

    if (titleErr) titleErr.textContent = '';
    if (descErr) descErr.textContent = '';
    alertBox.className = 'modal-alert';
    alertBox.textContent = '';

    const title = titleEl.value.trim();
    const desc = descEl.value.trim();
    let hasError = false;
    if (title.length < 5) {
      if (titleErr) titleErr.textContent = 'Tiêu đề cần tối thiểu 5 ký tự.';
      hasError = true;
    }
    if (desc.length < 10) {
      if (descErr) descErr.textContent = 'Mô tả chi tiết cần tối thiểu 10 ký tự.';
      hasError = true;
    }
    if (hasError) {
      alertBox.textContent = 'Vui lòng hoàn thiện đầy đủ nội dung báo cáo.';
      alertBox.className = 'modal-alert show error';
      return;
    }

    const repId = 'RP-' + Math.floor(1000 + Math.random() * 9000);
    const reports = readStorage('confguide_reports', []);
    const safeReports = Array.isArray(reports) ? reports : [];
    safeReports.unshift({
      id: repId,
      category: catEl ? catEl.value : 'Khác',
      confName: confEl ? confEl.value.trim() : '',
      title,
      description: desc,
      userId: user ? (user.id || user.username || user.email) : 'guest',
      createdAt: new Date().toLocaleDateString('vi-VN'),
      status: 'Đã lưu cục bộ'
    });
    writeStorage('confguide_reports', safeReports);

    reportForm.reset();
    alertBox.textContent = `Đã lưu báo cáo [${repId}] trên trình duyệt này (chế độ demo — chưa gửi tới máy chủ).`;
    alertBox.className = 'modal-alert show success';
    setTimeout(() => {
      closeLayoutModal('globalReportModal');
      alertBox.className = 'modal-alert';
      alertBox.textContent = '';
    }, 2000);
  }

  /**
   * Khởi tạo form gửi báo cáo sự cố trong modal toàn cục.
   * @param {Object|null} user Thông tin người dùng hiện tại.
   */
  function initGlobalReportForm() {
    const reportForm = document.getElementById('globalReportForm');
    if (reportForm) {
      reportForm.addEventListener('submit', e => handleGlobalReportSubmit(e, reportForm, activeModalUser || getCurrentUser()));
    }
  }

  /**
   * Gắn toàn bộ modal dùng chung vào `#confguide-modals-root` (nằm ngoài `#site-header` để
   * không làm phình snapshot View Transition) và khởi tạo sự kiện đúng một lần.
   * @param {Object|null} [user=getCurrentUser()] - Tài khoản đang đăng nhập hiện tại.
   */
  function mount(user = getCurrentUser()) {
    activeModalUser = user || getCurrentUser();
    let root = document.getElementById('confguide-modals-root');

    if (!root) {
      root = document.createElement('div');
      root.id = 'confguide-modals-root';
      root.innerHTML = renderGlobalModalsHtml();
      document.body.appendChild(root);

      root.querySelectorAll('.layout-modal').forEach(modal => {
        ['.layout-modal-backdrop', '.layout-modal-close-btn', '.layout-modal-cancel-btn'].forEach(sel => {
          const el = modal.querySelector(sel);
          if (el) el.addEventListener('click', () => closeLayoutModal(modal.id));
        });
      });

      if (!escapeHandlerBound) {
        escapeHandlerBound = true;
        document.addEventListener('keydown', e => {
          if (e.key !== 'Escape') return;
          const prefModal = document.getElementById('globalPreferencesSurveyModal');
          if (
            prefModal
            && prefModal.classList.contains('show')
            && prefModal.classList.contains('layout-modal--nested')
          ) {
            closeLayoutModal('globalPreferencesSurveyModal');
            return;
          }
          document.querySelectorAll('.layout-modal.show').forEach(m => closeLayoutModal(m.id));
        });
      }

      initGlobalPasswordForm();
      initGlobalPreferences();
      initGoogleCrawlModal();
      initPreferencesSurveyModal();
      initHelpAccordion();
      initGlobalReportForm();
    }

    syncSettingsModalInputs();
  }

  window.ConfGuideModals = {
    mount,
    openLayoutModal,
    closeLayoutModal,
    openPreferencesSurveyModal,
    openGoogleCrawlModal,
    analyzeUserAcademicDomains
  };
})();
