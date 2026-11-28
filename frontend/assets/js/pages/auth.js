/**
 * ConfGuide — Hệ thống Xác thực & Quản lý Người dùng (assets/js/pages/auth.js)
 * Trang sử dụng: login.html, register.html
 * Phụ thuộc: Không (hoạt động độc lập; hỗ trợ đồng bộ với assets/js/core/layout.js qua Storage)
 * Chức năng: Xử lý đăng nhập, đăng ký, băm mật khẩu SHA-256, chuẩn bị tài khoản demo và chuyển đổi mềm giữa login.html / register.html qua History API.
 */

(function () {
  'use strict';

  const { escapeHtml: escapeAuthHtml, readStorage: readJsonStorage, writeStorage: writeJsonStorage } = window.ConfGuideUtils;

  /* ================= 1. HẰNG SỐ & CẤU HÌNH ================= */

  const REMEMBERED_EMAIL_KEY = 'confGuideRememberedEmail';
  const USERS_STORAGE_KEY = 'confguide_users';
  const CURRENT_USER_KEY = 'confguide_current_user';
  const REG_NOTICE_KEY = 'confGuideRegistrationNotice';

  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,}$/;
  const MIN_LOGIN_PASSWORD_LEN = 6;
  const AUTH_REDIRECT_DELAY_MS = 500;

  const PASSWORD_RULES = {
    length: value => value.length >= 8,
    upper: value => /[A-Z]/.test(value),
    lower: value => /[a-z]/.test(value),
    number: value => /[0-9]/.test(value)
  };

  // Một tài khoản mẫu công khai, dùng được cả khi mở frontend tĩnh.
  const DEMO_USER = Object.freeze({
    "id": "usr_01",
    "username": "user1",
    "email": "user1@gmail.com",
    "name": "User 1",
    "role": "user",
    "passwordHash": "b9e53582d056cfbd012e904a2d67180d7720b84894b1ef18d030fa3f16a448c5",
    "createdAt": "2026-10-09T08:00:00.000Z"
  });

  let googleModalLastFocus = null;
  let googleModalBound = false;

  /* ================= 2. HÀM HỖ TRỢ STORAGE, BẢO MẬT & VALIDATE ================= */

  /**
   * Đọc chuỗi thô từ một Storage (localStorage hoặc sessionStorage).
   * @param {Storage} storage - Đối tượng Storage.
   * @param {string} key - Khóa cần đọc.
   * @returns {string|null} Chuỗi đã lưu hoặc null.
   */
  function readTextStorage(storage, key) {
    try {
      return storage.getItem(key);
    } catch {
      return null;
    }
  }

  /**
   * Ghi chuỗi hoặc dữ liệu vào một Storage có kiểm soát ngoại lệ.
   * @param {Storage} storage - Đối tượng Storage.
   * @param {string} key - Khóa lưu trữ.
   * @param {string} value - Giá trị chuỗi cần lưu.
   */
  function writeTextStorage(storage, key, value) {
    try {
      storage.setItem(key, value);
    } catch {
      // Bỏ qua khi trình duyệt chặn ghi Storage (Private mode / quota)
    }
  }

  /**
   * Xóa một khóa khỏi Storage an toàn.
   * @param {Storage} storage - Đối tượng Storage.
   * @param {string} key - Khóa cần xóa.
   */
  function removeStorageKey(storage, key) {
    try {
      storage.removeItem(key);
    } catch {
      // Bỏ qua lỗi Storage
    }
  }

  const VALID_REDIRECT_PAGES = new Set([
    '', 'index.html', 'search.html', 'detail.html', 'tracker.html',
    'profile.html', 'about.html', 'contact.html'
  ]);

  /**
   * Kiểm tra và lọc đường dẫn chuyển hướng nội bộ sau khi đăng nhập để tránh open-redirect và kẹt lỗi 404.
   * @param {string|null} rawRedirect - Tham số redirect lấy từ query string.
   * @returns {string} Đường dẫn hợp lệ trên cùng nguồn (mặc định 'index.html').
   */
  function resolveSafeRedirect(rawRedirect) {
    if (!rawRedirect) return 'index.html';
    try {
      const decoded = decodeURIComponent(rawRedirect).trim();
      if (!decoded || /^(?:https?:)?\/\//i.test(decoded) || /^\s*javascript:/i.test(decoded)) {
        return 'index.html';
      }
      const parsed = new URL(decoded, window.location.href);
      const lastSeg = (parsed.pathname.split('/').pop() || 'index.html').toLowerCase();
      if (lastSeg === '404.html') return 'index.html';
      if (!VALID_REDIRECT_PAGES.has(lastSeg)) {
        return `404.html?reason=invalid-redirect&from=${encodeURIComponent(decoded)}`;
      }
      return decoded;
    } catch {
      return 'index.html';
    }
  }

  /**
   * Băm mật khẩu bằng SHA-256 thông qua Web Crypto API (kèm dự phòng khi môi trường không hỗ trợ).
   * @param {string} plainText - Mật khẩu dạng văn bản thuần.
   * @returns {Promise<string>} Chuỗi mã băm dạng hex hoặc chuỗi fallback.
   */
  async function hashPassword(plainText) {
    if (!plainText) return '';
    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(plainText);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    } catch {
      // Web Crypto không khả dụng: dùng hàm băm dự phòng tương thích ngoại tuyến
      let hash = 0;
      for (let i = 0; i < plainText.length; i++) {
        hash = (hash << 5) - hash + plainText.charCodeAt(i);
        hash |= 0;
      }
      return String(Math.abs(hash));
    }
  }

  /** Thêm tài khoản demo vào trình duyệt mới, giữ nguyên các tài khoản đã có. */
  function seedDemoUser() {
    const storedUsers = readJsonStorage(USERS_STORAGE_KEY, []);
    const users = Array.isArray(storedUsers) ? storedUsers : [];
    if (!users.some(user => isDemoAccount(user) || user?.email?.toLowerCase() === DEMO_USER.email || user?.username?.toLowerCase() === DEMO_USER.username)) {
      writeJsonStorage(USERS_STORAGE_KEY, [...users, DEMO_USER]);
    }
  }

  function isDemoAccount(user) {
    return user?.id === DEMO_USER.id && user.email === DEMO_USER.email && user.passwordHash === DEMO_USER.passwordHash;
  }

  /* ================= 3. HÀM TIỆN ÍCH GIAO DIỆN FORM ================= */

  /**
   * Gắn trạng thái lỗi và `aria-invalid` cho một ô nhập biểu mẫu.
   * @param {HTMLElement|null} input - Ô nhập cần cập nhật.
   * @param {HTMLElement|null} element - Phần tử hiển thị thông báo lỗi.
   * @param {string} text - Nội dung lỗi (chuỗi rỗng nếu hợp lệ).
   * @returns {boolean} True nếu không có lỗi.
   */
  function setAuthFieldError(input, element, text) {
    if (element) element.textContent = text;
    if (input) input.setAttribute('aria-invalid', String(Boolean(text)));
    return !text;
  }

  /**
   * Bật/tắt chế độ hiển thị mật khẩu cho một nút điều khiển và ô nhập tương ứng.
   * @param {HTMLElement|null} button - Nút chuyển đổi hiển thị mật khẩu.
   * @param {HTMLInputElement|null} target - Ô nhập mật khẩu mục tiêu.
   */
  function bindPasswordToggleButton(button, target) {
    if (!button || !target) return;
    button.addEventListener('click', () => {
      const show = target.type === 'password';
      target.type = show ? 'text' : 'password';
      button.setAttribute('aria-pressed', String(show));
      button.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
    });
  }

  /**
   * Kiểm tra Họ và tên tiếng Việt/Unicode có ít nhất 2 từ hợp lệ.
   * @param {string} value - Chuỗi họ tên cần kiểm tra.
   * @returns {boolean} True nếu họ tên hợp lệ.
   */
  function isValidFullName(value) {
    const words = value.trim().split(/\s+/u);
    return words.length >= 2 && words.every(word => /^(?:\p{L}\p{M}*)+(?:[-’'](?:\p{L}\p{M}*)+)*$/u.test(word));
  }

  /**
   * Cập nhật trạng thái từng điều kiện độ mạnh mật khẩu trên trang Đăng ký.
   * @param {string} value - Giá trị mật khẩu hiện tại.
   */
  function updatePasswordChecklist(value) {
    document.querySelectorAll('[data-rule]').forEach(item => {
      const ruleFn = PASSWORD_RULES[item.dataset.rule];
      const passed = typeof ruleFn === 'function' ? ruleFn(value) : false;
      item.classList.toggle('passed', passed);
      const iconSpan = item.querySelector('span');
      if (iconSpan) iconSpan.textContent = passed ? '✓' : '○';
    });
  }

  /* ================= 4. LUỒNG XỬ LÝ ĐĂNG NHẬP ================= */

  /**
   * Tìm tài khoản khớp email/username và đối chiếu mật khẩu (SHA-256 hoặc mật khẩu demo ngắn).
   * @param {string} identifier - Email hoặc tên đăng nhập đã viết thường.
   * @param {string} rawPassword - Mật khẩu người dùng nhập.
   * @returns {Promise<Object|null>} Bản ghi người dùng nếu hợp lệ, ngược lại trả về null.
   */
  async function authenticateLocalUser(identifier, rawPassword) {
    const hashedInput = await hashPassword(rawPassword);
    const parsedUsers = readJsonStorage(USERS_STORAGE_KEY, []);
    const users = Array.isArray(parsedUsers) ? parsedUsers : [];
    const matchedUser = users.find(u =>
      (u.email && u.email.toLowerCase() === identifier) ||
      (u.username && u.username.toLowerCase() === identifier)
    );
    if (!matchedUser) return null;

    const isDemoCred = isDemoAccount(matchedUser) && rawPassword === 'user1@';
    const isPasswordValid = matchedUser.passwordHash === hashedInput || isDemoCred;
    return isPasswordValid ? matchedUser : null;
  }

  /**
   * Lưu phiên đăng nhập an toàn (đã lược bỏ passwordHash) và tùy chọn ghi nhớ email.
   * @param {Object} matchedUser - Bản ghi tài khoản vừa xác thực.
   * @param {boolean} shouldRemember - Có ghi nhớ email đăng nhập hay không.
   */
  function persistLoginSession(matchedUser, shouldRemember) {
    if (shouldRemember) {
      writeTextStorage(localStorage, REMEMBERED_EMAIL_KEY, matchedUser.email);
    } else {
      removeStorageKey(localStorage, REMEMBERED_EMAIL_KEY);
    }

    const { passwordHash: _omitPasswordHash, ...safeMatchedProfile } = matchedUser;
    const sessionUser = Object.assign({}, safeMatchedProfile, {
      id: matchedUser.id,
      username: matchedUser.username,
      email: matchedUser.email,
      name: matchedUser.name,
      role: matchedUser.role || 'user',
      needsOnboarding: Boolean(matchedUser.needsOnboarding),
      loggedInAt: new Date().toISOString()
    });
    writeJsonStorage(CURRENT_USER_KEY, sessionUser);
  }

  /**
   * Xử lý sự kiện gửi biểu mẫu Đăng nhập và xác thực người dùng.
   * @param {SubmitEvent} event - Sự kiện submit của form.
   * @param {Object} refs - Tập tham chiếu các phần tử DOM của form Đăng nhập.
   * @returns {Promise<void>}
   */
  async function handleLoginSubmit(event, refs) {
    event.preventDefault();
    const {
      emailInput, passwordInput, rememberInput,
      submitButton, message, validateIdentifier, validatePassword
    } = refs;

    message.className = 'form-message';
    message.textContent = '';

    if (!validateIdentifier()) { emailInput.focus(); return; }
    if (!validatePassword()) { passwordInput.focus(); return; }
    if (submitButton.disabled) return;

    const labelEl = submitButton.querySelector('.button-label');
    submitButton.disabled = true;
    submitButton.setAttribute('aria-busy', 'true');
    if (labelEl) labelEl.textContent = 'Đang kiểm tra...';


    const identifier = emailInput.value.trim().toLowerCase();
    const matchedUser = await authenticateLocalUser(identifier, passwordInput.value);

    if (!matchedUser) {
      message.className = 'form-message form-message--error';
      message.textContent = 'Email/Tên đăng nhập hoặc mật khẩu không chính xác.';
      submitButton.disabled = false;
      submitButton.removeAttribute('aria-busy');
      if (labelEl) labelEl.textContent = 'Đăng nhập';
      return;
    }

    persistLoginSession(matchedUser, Boolean(rememberInput && rememberInput.checked));

    message.className = 'form-message success';
    message.textContent = `Đăng nhập thành công! Xin chào ${matchedUser.name}.`;
    if (labelEl) labelEl.textContent = 'Đang chuyển hướng...';

    setTimeout(() => {
      const redirectParam = new URLSearchParams(window.location.search).get('redirect');
      window.location.assign(resolveSafeRedirect(redirectParam));
    }, AUTH_REDIRECT_DELAY_MS);
  }

  /**
   * Tạo cặp hàm kiểm tra hợp lệ Email/Username và Mật khẩu cho form Đăng nhập.
   * @param {Object} els - Các phần tử input và error của form Đăng nhập.
   * @returns {{ validateIdentifier: Function, validatePassword: Function }}
   */
  function createLoginValidators({ emailInput, emailError, passwordInput, passwordError }) {
    const validateIdentifier = () => {
      const value = emailInput.value.trim();
      const error = !value
        ? 'Vui lòng nhập email hoặc tên đăng nhập.'
        : (!EMAIL_PATTERN.test(value) && !USERNAME_PATTERN.test(value))
          ? 'Email hoặc tên đăng nhập không hợp lệ.'
          : '';
      return setAuthFieldError(emailInput, emailError, error);
    };

    const validatePassword = () => {
      const value = passwordInput.value;
      const error = !value
        ? 'Vui lòng nhập mật khẩu.'
        : value.length < MIN_LOGIN_PASSWORD_LEN
          ? `Mật khẩu phải có ít nhất ${MIN_LOGIN_PASSWORD_LEN} ký tự.`
          : '';
      return setAuthFieldError(passwordInput, passwordError, error);
    };

    return { validateIdentifier, validatePassword };
  }

  /**
   * Khởi tạo validation, nhớ email, gợi ý đăng nhập và sự kiện submit cho trang login.html.
   */
  function initLoginForm() {
    const loginForm = document.getElementById('loginForm');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const rememberInput = document.getElementById('rememberMe');
    const submitButton = document.getElementById('loginSubmit');
    const message = document.getElementById('formMessage');
    if (!loginForm || !emailInput || !passwordInput || !submitButton || !message) return;

    const emailError = document.getElementById('emailError');
    const passwordError = document.getElementById('passwordError');
    const { validateIdentifier, validatePassword } = createLoginValidators({
      emailInput, emailError, passwordInput, passwordError
    });

    emailInput.addEventListener('input', () => { validateIdentifier(); message.textContent = ''; });
    emailInput.addEventListener('blur', validateIdentifier);
    passwordInput.addEventListener('input', () => { validatePassword(); message.textContent = ''; });
    passwordInput.addEventListener('blur', validatePassword);

    const rememberedEmail = readTextStorage(localStorage, REMEMBERED_EMAIL_KEY);
    if (rememberedEmail) {
      emailInput.value = rememberedEmail;
      if (rememberInput) rememberInput.checked = true;
    }

    bindPasswordToggleButton(document.getElementById('passwordToggle'), passwordInput);

    loginForm.addEventListener('submit', event => handleLoginSubmit(event, {
      emailInput, passwordInput, rememberInput,
      submitButton, message, validateIdentifier, validatePassword
    }));

    const googleBtn = document.getElementById('googleLogin');
    if (googleBtn) {
      googleBtn.addEventListener('click', () => openGoogleAuthModal(googleBtn, message));
    }

    const forgotBtn = document.getElementById('forgotPassword');
    if (forgotBtn) {
      forgotBtn.addEventListener('click', () => {
        message.className = 'form-message form-message--muted';
        message.textContent =
          'Dùng nút Vào chế độ Demo hoặc đăng nhập user1 với mật khẩu User1@2026.';
      });
    }

    const demoBtn = document.getElementById('demoQuickLogin');
    if (demoBtn) {
      demoBtn.addEventListener('click', () => triggerDemoQuickLogin(message));
    }

    const notice = readTextStorage(sessionStorage, REG_NOTICE_KEY);
    if (notice) {
      message.className = 'form-message success';
      message.textContent = notice;
      removeStorageKey(sessionStorage, REG_NOTICE_KEY);
    }
  }

  /* ================= 5. LUỒNG XỬ LÝ ĐĂNG KÝ ================= */

  /**
   * Xử lý sự kiện gửi biểu mẫu Đăng ký tài khoản mới.
   * @param {SubmitEvent} event - Sự kiện submit của form đăng ký.
   * @param {Object} refs - Tập tham chiếu DOM và hàm cập nhật nút submit.
   * @returns {Promise<void>}
   */
  async function handleRegisterSubmit(event, refs) {
    event.preventDefault();
    const { nameField, emailField, passwordField, submitButton, message, updateButton } = refs;
    if (submitButton.disabled) return;

    message.className = 'form-message';
    message.textContent = '';

    const labelEl = submitButton.querySelector('.button-label');
    submitButton.disabled = true;
    submitButton.setAttribute('aria-busy', 'true');
    if (labelEl) labelEl.textContent = 'Đang tạo tài khoản...';

    try {

      const emailTrimmed = emailField.value.trim().toLowerCase();
      const parsedUsers = readJsonStorage(USERS_STORAGE_KEY, []);
      const users = Array.isArray(parsedUsers) ? parsedUsers : [];

      if (users.some(u => u.email && u.email.toLowerCase() === emailTrimmed)) {
        throw new Error('Email này đã được sử dụng. Vui lòng chọn email khác.');
      }

      const hashed = await hashPassword(passwordField.value);
      const rawUsername = emailTrimmed.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '');
      users.push({
        id: `usr_${Date.now()}`,
        username: rawUsername || `user_${users.length + 1}`,
        email: emailField.value.trim(),
        name: nameField.value.trim(),
        role: 'user',
        passwordHash: hashed,
        needsOnboarding: true,
        createdAt: new Date().toISOString()
      });
      writeJsonStorage(USERS_STORAGE_KEY, users);

      writeTextStorage(
        sessionStorage,
        REG_NOTICE_KEY,
        'Tài khoản đã được tạo thành công! Bạn có thể đăng nhập ngay bây giờ.'
      );
      await navigateAuthPage('login.html');
    } catch (error) {
      message.className = 'form-message form-message--error';
      message.textContent = (error && error.message) || 'Không thể tạo tài khoản lúc này. Vui lòng thử lại.';
      submitButton.disabled = false;
      submitButton.removeAttribute('aria-busy');
      if (labelEl) labelEl.textContent = 'Tạo tài khoản';
      updateButton();
    }
  }

  /**
   * Tạo bộ hàm kiểm tra hợp lệ các trường form Đăng ký và cập nhật trạng thái nút Submit.
   * @param {Object} els - Tham chiếu các phần tử input và lỗi của form Đăng ký.
   * @returns {Object} Bộ hàm validator cho từng trường và hàm cập nhật nút Submit.
   */
  function createRegisterValidators(els) {
    const validateName = () => setAuthFieldError(
      els.nameField,
      els.errors.name,
      !els.nameField.value.trim()
        ? 'Vui lòng nhập họ và tên.'
        : (!isValidFullName(els.nameField.value) ? 'Vui lòng nhập họ và tên hợp lệ (ít nhất 2 từ).' : '')
    );

    const validateEmail = () => setAuthFieldError(
      els.emailField,
      els.errors.email,
      !els.emailField.value.trim()
        ? 'Vui lòng nhập email.'
        : (!EMAIL_PATTERN.test(els.emailField.value.trim()) ? 'Email không hợp lệ.' : '')
    );

    const validatePassword = () => {
      const value = els.passwordField.value;
      const valid = Object.values(PASSWORD_RULES).every(rule => rule(value));
      setAuthFieldError(
        els.passwordField,
        els.errors.password,
        !value ? 'Vui lòng nhập mật khẩu.' : (!valid ? 'Mật khẩu chưa đáp ứng đủ các yêu cầu.' : '')
      );
      updatePasswordChecklist(value);
      return valid;
    };

    const validateConfirm = () => setAuthFieldError(
      els.confirmField,
      els.errors.confirm,
      !els.confirmField.value
        ? 'Vui lòng xác nhận mật khẩu.'
        : (els.confirmField.value !== els.passwordField.value ? 'Mật khẩu xác nhận không khớp.' : '')
    );

    const updateButton = () => {
      const valid = isValidFullName(els.nameField.value)
        && EMAIL_PATTERN.test(els.emailField.value.trim())
        && Object.values(PASSWORD_RULES).every(rule => rule(els.passwordField.value))
        && Boolean(els.confirmField.value)
        && els.confirmField.value === els.passwordField.value
        && els.termsField.checked;
      els.submitButton.disabled = !valid;
    };

    return { validateName, validateEmail, validatePassword, validateConfirm, updateButton };
  }

  /**
   * Gắn sự kiện input/blur theo thời gian thực cho các trường nhập trên form Đăng ký.
   * @param {Object} els - Các phần tử input, checkbox điều khoản và message thông báo.
   * @param {Object} validators - Các hàm kiểm tra hợp lệ trả về từ createRegisterValidators.
   */
  function bindRegisterFieldListeners(els, validators) {
    const { nameField, emailField, passwordField, confirmField, termsField, termsError, message } = els;
    const { validateName, validateEmail, validatePassword, validateConfirm, updateButton } = validators;

    [
      [nameField, validateName],
      [emailField, validateEmail],
      [passwordField, validatePassword],
      [confirmField, validateConfirm]
    ].forEach(([input, validate]) => {
      input.addEventListener('input', () => {
        validate();
        if (input === passwordField && confirmField.value) validateConfirm();
        updateButton();
        message.textContent = '';
      });
      input.addEventListener('blur', () => {
        validate();
        updateButton();
      });
    });

    termsField.addEventListener('change', () => {
      if (termsError) {
        termsError.textContent = termsField.checked ? '' : 'Vui lòng đồng ý với các điều khoản để tiếp tục.';
      }
      updateButton();
      message.textContent = '';
    });
  }

  /**
   * Khởi tạo validation thời gian thực, thanh quy tắc mật khẩu và sự kiện đăng ký cho register.html.
   */
  function initRegisterForm() {
    const registerForm = document.getElementById('registerForm');
    const nameField = document.getElementById('fullName');
    const emailField = document.getElementById('registerEmail');
    const passwordField = document.getElementById('registerPassword');
    const confirmField = document.getElementById('confirmPassword');
    const termsField = document.getElementById('termsAccepted');
    const submitButton = document.getElementById('registerSubmit');
    const message = document.getElementById('registerMessage');
    if (
      !registerForm || !nameField || !emailField || !passwordField
      || !confirmField || !termsField || !submitButton || !message
    ) {
      return;
    }

    const errors = {
      name: document.getElementById('nameError'),
      email: document.getElementById('registerEmailError'),
      password: document.getElementById('registerPasswordError'),
      confirm: document.getElementById('confirmPasswordError'),
      terms: document.getElementById('termsError')
    };

    const validators = createRegisterValidators({
      nameField, emailField, passwordField, confirmField, termsField, submitButton, errors
    });
    bindRegisterFieldListeners(
      { nameField, emailField, passwordField, confirmField, termsField, termsError: errors.terms, message },
      validators
    );

    document.querySelectorAll('[data-password-target]').forEach(button => {
      bindPasswordToggleButton(button, document.getElementById(button.dataset.passwordTarget));
    });

    registerForm.addEventListener('submit', event => handleRegisterSubmit(event, {
      nameField, emailField, passwordField, submitButton, message, updateButton: validators.updateButton
    }));

    const googleRegBtn = document.getElementById('googleRegister');
    if (googleRegBtn) {
      googleRegBtn.addEventListener('click', () => openGoogleAuthModal(googleRegBtn, message));
    }

    validators.updateButton();
  }

  /* ================= 5B. ĐĂNG NHẬP GOOGLE CHÍNH THỨC (CHUYỂN THẲNG TRANG CHỦ) ================= */

  /**
   * Chuẩn hóa nguồn dữ liệu lĩnh vực hợp lệ (serpapi | orcid | semantic_scholar | confguide_saved | custom | manual).
   * @param {*} rawSource - Chuỗi nguồn thô.
   * @returns {string} Tên nguồn hợp lệ.
   */
  function normalizeResearchSource(rawSource) {
    const low = String(rawSource || '').trim().toLowerCase();
    if (
      low === 'serpapi'
      || low === 'orcid'
      || low === 'semantic_scholar'
      || low === 'confguide_saved'
      || low === 'custom'
      || low === 'manual'
    ) {
      return low;
    }
    if (low === 'scholar') return 'serpapi';
    return 'manual';
  }

  /**
   * Chuẩn hóa mảng lĩnh vực khôi phục từ backend hoặc localStorage, loại bỏ mọi nhãn nguồn cũ không còn dùng.
   * @param {Array<Object>} rawList - Danh sách lĩnh vực thô.
   * @returns {Array<Object>} Danh sách lĩnh vực sạch.
   */
  function sanitizeRestoredDomains(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const cleaned = [];
    rawList.forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const key = String(item.key || '').trim();
      const label = String(item.label || key).trim();
      if (!key || !label) return;
      const pairKey = `${key}::${label.toLowerCase()}`;
      if (seen.has(pairKey)) return;
      seen.add(pairKey);
      cleaned.push({
        id: String(item.id || `dom_${key}_${idx}`).trim(),
        key,
        label,
        priority: item.priority === 'primary' ? 'primary' : 'normal',
        source: normalizeResearchSource(item.source),
        originalInterest: String(item.originalInterest || '').trim(),
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : ''
      });
    });
    return cleaned;
  }

  /**
   * Khởi tạo phần tử DOM `#googleAuthModal` (hộp thoại đăng nhập Google gọn một bước).
   * @returns {HTMLElement} Phần tử gốc của modal đăng nhập Google.
   */
  function ensureGoogleAuthModalDom() {
    let modal = document.getElementById('googleAuthModal');
    if (modal) return modal;

    const googleLogoSvg = `
      <svg class="google-auth-modal__logo" viewBox="0 0 48 48" width="22" height="22" aria-hidden="true">
        <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15Z"/>
        <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.7-5.1c-1.9 1.3-4.1 2-6.8 2-5.2 0-9.6-3.5-11.2-8.2H5.9v5.3A20 20 0 0 0 24 44Z"/>
        <path fill="#FBBC05" d="M12.8 27.9a12 12 0 0 1 0-7.7v-5.3H5.9a20 20 0 0 0 0 18.3l6.9-5.3Z"/>
        <path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3.1l5.9-5.9A19.7 19.7 0 0 0 24 4 20 20 0 0 0 5.9 14.9l6.9 5.3C14.4 15.5 18.8 12 24 12Z"/>
      </svg>
    `;

    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <div class="layout-modal google-auth-modal" id="googleAuthModal" role="dialog"
        aria-modal="true" aria-labelledby="googleAuthModalTitle" hidden>
        <div class="layout-modal-backdrop js-google-modal-close"></div>
        <div class="layout-modal-box google-auth-modal__box">
          <div class="layout-modal-header">
            <div class="google-auth-modal__brand">
              ${googleLogoSvg}
              <h2 class="layout-modal-title" id="googleAuthModalTitle">Đăng nhập bằng tài khoản Google</h2>
            </div>
            <button type="button" class="layout-modal-close-btn js-google-modal-close"
              id="googleAuthCloseBtn" aria-label="Đóng cửa sổ đăng nhập Google">&times;</button>
          </div>
          <div class="layout-modal-body google-auth-modal__body">
            <div class="google-signin-panel">
              <p class="google-signin-panel__desc">Đăng nhập để nhận gợi ý hội nghị theo lĩnh vực nghiên cứu của bạn.</p>
              <div class="google-real-box__gsi-slot google-real-box__gsi-slot--center" id="googleGsiButtonSlot"></div>
              <p class="google-env-banner" id="googleEnvBanner" role="status"></p>
              <p class="google-origin-note" id="googleOriginNote" hidden></p>
              <div class="google-setup-guide" id="googleSetupGuide" hidden></div>
              <button type="button" class="btn btn-secondary btn--compact-sm" id="googleRetryConfigBtn" hidden>
                Kiểm tra lại kết nối
              </button>
            </div>
            <p class="form-message" id="googleModalStatus" role="status" aria-live="polite"></p>
          </div>
        </div>
      </div>
    `;
    modal = wrapper.firstElementChild;
    document.body.appendChild(modal);
    bindGoogleAuthModalEvents(modal);
    return modal;
  }

  /**
   * Đóng hộp thoại đăng nhập Google và trả lại tiêu điểm bàn phím cho nút kích hoạt trước đó.
   */
  function closeGoogleAuthModal() {
    const modal = document.getElementById('googleAuthModal');
    if (!modal || modal.hasAttribute('hidden')) return;
    modal.classList.remove('show');
    document.body.classList.remove('modal-open');
    setTimeout(() => {
      modal.setAttribute('hidden', 'true');
      if (googleModalLastFocus && typeof googleModalLastFocus.focus === 'function') {
        googleModalLastFocus.focus();
      }
      googleModalLastFocus = null;
    }, 180);
  }

  /**
   * Đặt thông báo trạng thái cho modal đăng nhập Google.
   * @param {string} text - Nội dung thông báo.
   * @param {'neutral'|'success'|'error'|'muted'} [tone='neutral'] - Kiểu trạng thái.
   */
  function setGoogleModalStatus(text, tone = 'neutral') {
    const statusEl = document.getElementById('googleModalStatus');
    if (!statusEl) return;
    if (!text) {
      statusEl.className = 'form-message';
      statusEl.textContent = '';
      return;
    }
    const cls = tone === 'success'
      ? 'form-message success'
      : (tone === 'error' ? 'form-message form-message--error' : 'form-message form-message--muted');
    statusEl.className = cls;
    statusEl.textContent = text;
  }

  /**
   * Tạo HTML hướng dẫn khắc phục nhanh khi cổng đăng nhập Google chưa sẵn sàng (thiếu Client ID hoặc sai origin).
   * @param {'file'|'offline'|'missing-id'|'invalid-id'|'gis-failed'} mode - Trạng thái lỗi hiện tại.
   * @param {string} currentOrigin - Origin hiện tại của trình duyệt.
   * @param {string} apiBase - URL gốc của backend đang gọi.
   * @returns {string} Chuỗi HTML an toàn để hiển thị trong `#googleSetupGuide`.
   */
  function buildGoogleSetupGuideHtml(mode, currentOrigin, apiBase) {
    const loc = window.location || {};
    const isIpLoopback = loc.hostname === '127.0.0.1' || loc.hostname === '[::1]';
    const localhostSamePort = isIpLoopback
      ? `http://localhost${loc.port ? `:${loc.port}` : ''}${loc.pathname || '/login.html'}`
      : '';
    const loopbackHint = isIpLoopback
      ? `<li>Bạn đang mở bằng IP <code class="google-setup-guide__code">${escapeAuthHtml(currentOrigin)}</code> — Google OAuth thường ưu tiên tên miền <code class="google-setup-guide__code">localhost</code>. Hãy thử mở trực tiếp qua <a class="google-setup-guide__link" href="${escapeAuthHtml(localhostSamePort)}">${escapeAuthHtml(localhostSamePort)}</a> hoặc <a class="google-setup-guide__link" href="http://localhost:3000/login.html">http://localhost:3000/login.html</a>.</li>`
      : '';

    if (mode === 'file') {
      return `
        <p class="google-setup-guide__title">Cách chạy cổng Google Sign-In đúng chuẩn:</p>
        <ol class="google-setup-guide__list">
          <li>Mở ConfGuide qua máy chủ web thay vì mở trực tiếp tệp <code class="google-setup-guide__code">file:///</code>.</li>
          <li>Chạy backend ở thư mục gốc (<code class="google-setup-guide__code">npm.cmd start</code>) rồi truy cập <a class="google-setup-guide__link" href="http://localhost:3000/login.html">http://localhost:3000/login.html</a>.</li>
        </ol>
      `;
    }

    if (mode === 'offline') {
      return `
        <p class="google-setup-guide__title">Kiểm tra kết nối Backend (${escapeAuthHtml(apiBase)}):</p>
        <ol class="google-setup-guide__list">
          <li>Nếu chạy trên máy cá nhân: mở terminal tại thư mục gốc dự án rồi chạy <code class="google-setup-guide__code">npm.cmd start</code>.</li>
          <li>Nếu đã đẩy lên Vercel: kiểm tra Deployment log của hàm <code class="google-setup-guide__code">/api/auth/config</code> và đảm bảo chưa ghi nhầm URL localhost vào bộ nhớ trình duyệt.</li>
          ${loopbackHint}
        </ol>
      `;
    }

    const originText = currentOrigin || 'http://localhost:3000';
    return `
      <p class="google-setup-guide__title">Hướng dẫn kích hoạt cổng Google Sign-In:</p>
      <ol class="google-setup-guide__list">
        <li>Tạo OAuth 2.0 Client ID (loại <strong>Web application</strong>) trên <strong>Google Cloud Console &rarr; Credentials</strong>.</li>
        <li>Trong mục <strong>Authorized JavaScript origins</strong>, thêm đúng origin hiện tại: <code class="google-setup-guide__code">${escapeAuthHtml(originText)}</code>${originText !== 'http://localhost:3000' ? ' và <code class="google-setup-guide__code">http://localhost:3000</code>' : ''} (không có dấu <code class="google-setup-guide__code">/</code> ở cuối).</li>
        <li>Dán Client ID vào biến <code class="google-setup-guide__code">GOOGLE_CLIENT_ID=...</code> trong <code class="google-setup-guide__code">backend/.env</code> (cục bộ) hoặc <strong>Project Settings &rarr; Environment Variables</strong> trên Vercel (rồi Redeploy), sau đó bấm <strong>Kiểm tra lại kết nối</strong>.</li>
        ${loopbackHint}
      </ol>
    `;
  }

  /**
   * Đăng nhập nhanh bằng tài khoản mẫu cục bộ (Demo) độc lập với cổng Google OAuth.
   * Không gán nhãn xác thực Google và không phụ thuộc kết nối backend.
   * @param {HTMLElement|null} statusEl - Phần tử hiển thị thông báo trạng thái hiện tại.
   */
  function triggerDemoQuickLogin(statusEl = null) {
    const users = readJsonStorage(USERS_STORAGE_KEY, []);
    const safeUsers = Array.isArray(users) ? users : [];
    const demoRecord = safeUsers.find(isDemoAccount) || DEMO_USER;

    const { passwordHash: _omitHash, ...safeDemo } = demoRecord;
    const demoSession = Object.assign({}, safeDemo, {
      id: demoRecord.id || 'usr_01',
      username: demoRecord.username || 'user1',
      email: demoRecord.email || 'user1@gmail.com',
      name: demoRecord.name || 'User 1',
      role: demoRecord.role || 'user',
      authProvider: 'demo',
      needsOnboarding: false,
      loggedInAt: new Date().toISOString()
    });
    writeJsonStorage(CURRENT_USER_KEY, demoSession);

    const targetEl = statusEl || document.querySelector('#formMessage, #registerMessage');
    if (targetEl) {
      targetEl.className = 'form-message success';
      targetEl.textContent = `Đã vào chế độ Demo với tài khoản ${demoSession.email}. Đang chuyển hướng...`;
    }

    setTimeout(() => {
      const redirectParam = new URLSearchParams(window.location.search).get('redirect');
      window.location.assign(resolveSafeRedirect(redirectParam));
    }, AUTH_REDIRECT_DELAY_MS);
  }

  /**
   * Tải danh sách lĩnh vực đã lưu của tài khoản từ backend (chỉ gọi khi có `fieldsToken` được cấp sau xác thực).
   * @param {string} email - Email Google đã xác thực.
   * @param {string} fieldsToken - Token phiên HMAC do backend cấp.
   * @returns {Promise<{ fields: Array<Object>, scholarId: string, source: string, updatedAt: string }|null>}
   */
  async function fetchSavedBackendFields(email, fieldsToken) {
    const protocol = window.location ? window.location.protocol : '';
    if (!email || !fieldsToken || (protocol !== 'http:' && protocol !== 'https:')) return null;

    const authSvc = window.ConfGuideGoogleAuth;
    const apiBase = authSvc && typeof authSvc.getBackendBaseUrl === 'function'
      ? authSvc.getBackendBaseUrl()
      : 'http://localhost:3000';
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timeoutId = controller ? window.setTimeout(() => controller.abort(), 2200) : null;

    try {
      const res = await fetch(`${apiBase}/api/fields?email=${encodeURIComponent(email)}`, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${fieldsToken}`
        },
        signal: controller ? controller.signal : undefined
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data || !Array.isArray(data.fields)) return null;
      return {
        fields: sanitizeRestoredDomains(data.fields),
        scholarId: String(data.scholarId || '').trim(),
        source: normalizeResearchSource(data.source),
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : ''
      };
    } catch {
      return null;
    } finally {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    }
  }

  /**
   * Lưu phiên đăng nhập Google và chuyển thẳng về Trang chủ ConfGuide (`index.html`).
   * Chỉ chấp nhận hồ sơ đã được backend (`POST /auth/google`) xác minh chữ ký ID Token.
   * @param {Object} realProfile - Hồ sơ Google trả về sau `POST /auth/google`.
   */
  async function completeDirectGoogleLogin(realProfile) {
    if (!realProfile || !realProfile.email) return;
    if (realProfile.verifiedByBackend !== true) {
      setGoogleModalStatus(
        'Phiên Google chưa được máy chủ xác minh chữ ký nên đã bị từ chối. Vui lòng dùng tài khoản mẫu (Demo) nếu đang ngoại tuyến.',
        'error'
      );
      return;
    }

    const displayName = realProfile.fullName || realProfile.name || realProfile.email.split('@')[0];
    setGoogleModalStatus(`Xác thực Google thành công (${displayName}). Đang vào Trang chủ...`, 'success');

    const users = readJsonStorage(USERS_STORAGE_KEY, []);
    const safeUsers = Array.isArray(users) ? users : [];
    const emailClean = realProfile.email.trim();
    const emailLower = emailClean.toLowerCase();
    const existingIdx = safeUsers.findIndex(u => u && u.email && u.email.toLowerCase() === emailLower);
    const existingRecord = existingIdx >= 0 ? safeUsers[existingIdx] : null;
    const baseAccount = existingRecord || {};

    const fieldsToken = typeof realProfile.fieldsToken === 'string' ? realProfile.fieldsToken : '';
    const backendData = await fetchSavedBackendFields(emailClean, fieldsToken);
    const localDomains = sanitizeRestoredDomains(baseAccount.researchDomains);
    let restoredDomains = localDomains;
    let resolvedScholarId = baseAccount.scholarId || '';
    let resolvedFieldsSource = normalizeResearchSource(baseAccount.fieldsSource);
    let resolvedUpdatedAt = baseAccount.fieldsUpdatedAt || '';

    if (backendData && backendData.fields.length > 0) {
      const srvMs = backendData.updatedAt ? Date.parse(backendData.updatedAt) : 0;
      const locMs = baseAccount.fieldsUpdatedAt ? Date.parse(baseAccount.fieldsUpdatedAt) : 0;
      if (localDomains.length === 0 || (Number.isFinite(srvMs) && srvMs >= (Number.isFinite(locMs) ? locMs : 0))) {
        restoredDomains = backendData.fields;
        resolvedScholarId = backendData.scholarId || resolvedScholarId;
        resolvedFieldsSource = backendData.source || resolvedFieldsSource;
        resolvedUpdatedAt = backendData.updatedAt || resolvedUpdatedAt;
      }
    } else if (backendData && backendData.scholarId && !resolvedScholarId) {
      resolvedScholarId = backendData.scholarId;
    }

    const seenLbls = new Set();
    const fieldsLabels = [];
    restoredDomains.forEach(item => {
      const low = String(item.label || '').trim().toLowerCase();
      if (low && !seenLbls.has(low)) {
        seenLbls.add(low);
        fieldsLabels.push(item.label.trim());
      }
    });
    const fieldsText = fieldsLabels.join(', ');
    const hasConfirmedFields = restoredDomains.length > 0;
    const nowIso = new Date().toISOString();

    const mergedUser = Object.assign({}, baseAccount, {
      id: baseAccount.id || `usr_google_${Date.now()}`,
      username: baseAccount.username
        || emailLower.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '')
        || `guser_${Date.now()}`,
      email: emailClean,
      name: realProfile.name || baseAccount.name || displayName,
      fullName: realProfile.fullName || baseAccount.fullName || displayName,
      avatarUrl: realProfile.avatarUrl || realProfile.picture || baseAccount.avatarUrl || '',
      role: 'user',
      authProvider: 'google',
      scholarId: resolvedScholarId,
      orcid: baseAccount.orcid || '',
      fieldsSource: resolvedFieldsSource,
      fieldsUpdatedAt: resolvedUpdatedAt || nowIso,
      affiliation: baseAccount.affiliation || 'Nhà nghiên cứu độc lập',
      scholarUrl: baseAccount.scholarUrl || '',
      researchDomains: restoredDomains,
      fieldsOfInterest: fieldsText,
      pendingGoogleCrawl: !hasConfirmedFields,
      needsOnboarding: !hasConfirmedFields
    });

    if (existingIdx >= 0) {
      safeUsers[existingIdx] = mergedUser;
    } else {
      mergedUser.createdAt = nowIso;
      safeUsers.push(mergedUser);
    }
    writeJsonStorage(USERS_STORAGE_KEY, safeUsers);

    const { passwordHash: _omitHash, ...safeUser } = mergedUser;
    writeJsonStorage(CURRENT_USER_KEY, { ...safeUser, fieldsSyncToken: fieldsToken, loggedInAt: nowIso });

    const prevPrefs = readJsonStorage('confguide_user_preferences', {});
    const safePrev = (prevPrefs && typeof prevPrefs === 'object' && !Array.isArray(prevPrefs)) ? prevPrefs : {};
    writeJsonStorage('confguide_user_preferences', {
      aoe: safePrev.aoe !== false,
      countdown: safePrev.countdown !== false,
      bannerDismissed: false,
      onboardingCompleted: hasConfirmedFields,
      updatedAt: nowIso
    });

    const pageMessageEl = document.querySelector('#formMessage, #registerMessage');
    if (pageMessageEl) {
      pageMessageEl.className = 'form-message success';
      pageMessageEl.textContent = `Đăng nhập Google thành công (${displayName}). Đang chuyển về Trang chủ...`;
    }

    setTimeout(() => {
      window.location.assign('index.html');
    }, AUTH_REDIRECT_DELAY_MS);
  }

  /**
   * Cập nhật trạng thái cấu hình Google OAuth Client ID và nút đăng nhập Google chính thức.
   */
  async function refreshGoogleEnvironmentUi() {
    const bannerEl = document.getElementById('googleEnvBanner');
    const originNoteEl = document.getElementById('googleOriginNote');
    const guideEl = document.getElementById('googleSetupGuide');
    const gsiSlot = document.getElementById('googleGsiButtonSlot');
    const retryBtn = document.getElementById('googleRetryConfigBtn');
    const authSvc = window.ConfGuideGoogleAuth;

    if (!authSvc || !bannerEl || !gsiSlot) return;

    const showGuide = html => {
      if (!guideEl) return;
      if (html) {
        const demoBridgeHtml = `
          <div class="google-setup-guide__demo-wrap">
            <span>Hoặc dùng thử nhanh bằng tài khoản mẫu cục bộ (không cần kết nối Google):</span>
            <button type="button" class="btn btn-secondary btn--compact-sm" id="googleModalDemoBtn">
              Dùng thử với Tài khoản mẫu (Demo)
            </button>
          </div>
        `;
        guideEl.innerHTML = `${html}${demoBridgeHtml}`;
        guideEl.removeAttribute('hidden');
      } else {
        guideEl.innerHTML = '';
        guideEl.setAttribute('hidden', 'true');
      }
    };

    const setOriginNote = html => {
      if (!originNoteEl) return;
      if (html) {
        originNoteEl.innerHTML = html;
        originNoteEl.removeAttribute('hidden');
      } else {
        originNoteEl.innerHTML = '';
        originNoteEl.setAttribute('hidden', 'true');
      }
    };

    bannerEl.hidden = false;
    bannerEl.className = 'google-env-banner';
    bannerEl.textContent = 'Đang kiểm tra cấu hình backend và tải cổng đăng nhập Google...';
    gsiSlot.innerHTML = '';
    setOriginNote('');
    showGuide('');
    if (retryBtn) retryBtn.setAttribute('hidden', 'true');

    const cfgRes = typeof authSvc.fetchBackendAuthConfig === 'function'
      ? await authSvc.fetchBackendAuthConfig()
      : { backendReachable: false };
    const status = authSvc.getEnvironmentStatus();
    const apiBase = typeof authSvc.getBackendBaseUrl === 'function' ? authSvc.getBackendBaseUrl() : 'http://localhost:3000';
    const currentOrigin = status.origin || '';

    if (!status.supportedOrigin) {
      bannerEl.className = 'google-env-banner is-warning';
      bannerEl.textContent =
        'Đăng nhập Google yêu cầu mở qua HTTP/HTTPS (VD: http://localhost:3000/login.html hoặc Live Server), không chạy trực tiếp trên file:///.';
      showGuide(buildGoogleSetupGuideHtml('file', currentOrigin, apiBase));
      return;
    }

    if (!cfgRes.backendReachable && !status.hasClientId) {
      bannerEl.className = 'google-env-banner is-warning';
      bannerEl.textContent =
        `Không kết nối được tới backend (${apiBase}). Nếu chạy cục bộ, hãy mở terminal chạy "npm.cmd start" rồi bấm Kiểm tra lại.`;
      showGuide(buildGoogleSetupGuideHtml('offline', currentOrigin, apiBase));
      if (retryBtn) retryBtn.removeAttribute('hidden');
      return;
    }

    if (cfgRes.rawGoogleClientId && !cfgRes.clientIdValidFormat && !status.hasClientId) {
      bannerEl.className = 'google-env-banner is-warning';
      bannerEl.textContent =
        'Giá trị GOOGLE_CLIENT_ID trên backend chưa đúng định dạng Google OAuth Web Client ID (*.apps.googleusercontent.com).';
      showGuide(buildGoogleSetupGuideHtml('invalid-id', currentOrigin, apiBase));
      if (retryBtn) retryBtn.removeAttribute('hidden');
      return;
    }

    if (!status.hasClientId) {
      bannerEl.className = 'google-env-banner is-warning';
      bannerEl.textContent =
        `Đã kết nối backend (${apiBase}), nhưng GOOGLE_CLIENT_ID đang để trống nên nút đăng nhập Google chưa thể hiển thị.`;
      showGuide(buildGoogleSetupGuideHtml('missing-id', currentOrigin, apiBase));
      if (retryBtn) retryBtn.removeAttribute('hidden');
      return;
    }

    const rendered = await authSvc.renderOfficialGoogleButton(
      gsiSlot,
      realProfile => completeDirectGoogleLogin(realProfile),
      err => setGoogleModalStatus(err.message || 'Không thể đăng nhập Google.', 'error')
    );

    if (rendered) {
      bannerEl.hidden = true;
      bannerEl.textContent = '';
    } else {
      bannerEl.className = 'google-env-banner is-warning';
      bannerEl.textContent =
        'Không thể tải nút Google Sign-In từ accounts.google.com. Vui lòng kiểm tra kết nối mạng, trình chặn quảng cáo hoặc Authorized JavaScript origins.';
      showGuide(buildGoogleSetupGuideHtml('gis-failed', currentOrigin, apiBase));
      if (retryBtn) retryBtn.removeAttribute('hidden');
    }
  }

  /**
   * Gắn sự kiện tương tác cho hộp thoại đăng nhập Google.
   * @param {HTMLElement} modal - Phần tử `#googleAuthModal`.
   */
  function bindGoogleAuthModalEvents(modal) {
    if (googleModalBound) return;
    googleModalBound = true;

    modal.addEventListener('click', async event => {
      if (!(event.target instanceof Element)) return;

      if (event.target.closest('.js-google-modal-close')) {
        closeGoogleAuthModal();
        return;
      }

      if (event.target.closest('#googleRetryConfigBtn')) {
        setGoogleModalStatus('');
        await refreshGoogleEnvironmentUi();
        return;
      }

      if (event.target.closest('#googleModalDemoBtn')) {
        await triggerDemoQuickLogin(document.getElementById('googleModalStatus'));
      }
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !modal.hasAttribute('hidden')) {
        closeGoogleAuthModal();
      }
    });
  }

  /**
   * Mở hộp thoại đăng nhập Google (xác thực trực tiếp rồi chuyển thẳng về Trang chủ).
   * @param {HTMLElement} triggerBtn - Nút `#googleLogin` hoặc `#googleRegister` vừa nhấn.
   * @param {HTMLElement|null} pageMessageEl - Phần tử thông báo của form hiện tại.
   * @returns {Promise<void>}
   */
  async function openGoogleAuthModal(triggerBtn, pageMessageEl) {
    if (pageMessageEl) pageMessageEl.textContent = '';

    const modal = ensureGoogleAuthModalDom();
    setGoogleModalStatus('');
    refreshGoogleEnvironmentUi();

    googleModalLastFocus = triggerBtn;
    modal.removeAttribute('hidden');
    document.body.classList.add('modal-open');
    requestAnimationFrame(() => {
      modal.classList.add('show');
      const closeBtn = modal.querySelector('#googleAuthCloseBtn');
      if (closeBtn) closeBtn.focus();
    });
  }

  /**
   * Khởi tạo logic kiểm tra hợp lệ và xử lý biểu mẫu cho trang Đăng nhập hoặc Đăng ký.
   */
  function initializeAuthPage() {
    seedDemoUser();
    if (window.ConfGuideGoogleAuth && typeof window.ConfGuideGoogleAuth.fetchBackendAuthConfig === 'function') {
      window.ConfGuideGoogleAuth.fetchBackendAuthConfig();
    }
    initLoginForm();
    initRegisterForm();
  }

  /* ================= 6. CHUYỂN TRANG MỀM & KHỞI CHẠY ================= */

  /**
   * Chuyển đổi mềm không tải lại toàn trang giữa login.html và register.html qua History API.
   * @param {string} target - Đường dẫn đích (login.html hoặc register.html).
   * @param {Object} [options={}] - Tùy chọn chuyển trang.
   * @param {boolean} [options.replace=false] - Ghi đè lịch sử thay vì đẩy mới.
   * @returns {Promise<void>}
   */
  async function navigateAuthPage(target, { replace = false } = {}) {
    const url = new URL(target, window.location.href);
    if (url.origin !== window.location.origin || !/\/(?:login|register)\.html$/.test(url.pathname)) return;

    const response = await fetch(url.href);
    if (!response.ok) throw new Error('Không tải được trang tài khoản.');
    const html = await response.text();
    const nextDocument = new DOMParser().parseFromString(html, 'text/html');
    const nextCard = nextDocument.querySelector('main.auth-main .login-card');
    const currentCard = document.querySelector('main.auth-main .login-card');
    if (!nextCard || !currentCard) throw new Error('Không tìm thấy khung tài khoản.');

    currentCard.replaceWith(document.importNode(nextCard, true));
    document.title = nextDocument.title;
    if (replace) history.replaceState({ authPage: true }, '', url.href);
    else history.pushState({ authPage: true }, '', url.href);
    initializeAuthPage();
  }

  /**
   * Điểm khởi chạy các thành phần trang Xác thực khi DOM đã sẵn sàng.
   */
  function bootstrapAuth() {
    initializeAuthPage();

    document.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (!link || !link.matches('.register-prompt a')) return;
      const url = new URL(link.href, window.location.href);
      if (!/\/(?:login|register)\.html$/.test(url.pathname)) return;
      event.preventDefault();
      navigateAuthPage(url.href).catch(() => {
        window.location.assign(url.href);
      });
    });

    window.addEventListener('popstate', () => {
      if (/\/(?:login|register)\.html$/.test(window.location.pathname)) {
        navigateAuthPage(window.location.href, { replace: true }).catch(() => {
          const message = document.querySelector('#formMessage, #registerMessage');
          if (message) {
            message.className = 'form-message form-message--error';
            message.textContent = 'Không thể chuyển trang lúc này. Hãy mở ConfGuide qua Live Server rồi thử lại.';
          }
        });
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrapAuth);
  } else {
    bootstrapAuth();
  }
})();
