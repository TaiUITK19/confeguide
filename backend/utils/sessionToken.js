/**
 * Tiện ích ký và xác thực token phiên HMAC-SHA256 ngắn hạn cho đồng bộ hồ sơ theo email
 * (backend/utils/sessionToken.js)
 * Dùng để bảo vệ `/api/fields` khỏi truy cập hoặc ghi đè trái phép khi chỉ truyền email trần.
 */

'use strict';

const crypto = require('node:crypto');

const DEFAULT_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Mã hóa chuỗi/Buffer theo Base64URL an toàn cho HTTP header.
 * @param {string|Buffer} input - Dữ liệu đầu vào.
 * @returns {string} Chuỗi Base64URL.
 */
function toBase64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

/**
 * Giải mã chuỗi Base64URL thành Buffer.
 * @param {string} encoded - Chuỗi Base64URL.
 * @returns {Buffer} Buffer đã giải mã.
 */
function fromBase64Url(encoded) {
  const normalized = String(encoded || '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  return Buffer.from(padded, 'base64');
}

/**
 * Ký token phiên gắn chặt với email đã xác thực qua Google OAuth.
 * @param {string} email - Email đã được backend xác minh.
 * @param {string} secret - Khóa bí mật `AUTH_SESSION_SECRET`.
 * @param {number} [ttlMs=86400000] - Thời gian sống của token (mặc định 24 giờ).
 * @returns {string} Chuỗi token `payload.signature` hoặc chuỗi rỗng nếu thiếu tham số.
 */
function signFieldsSessionToken(email, secret, ttlMs = DEFAULT_TOKEN_TTL_MS) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanSecret = String(secret || '').trim();
  if (!cleanEmail || !cleanSecret) return '';

  const payloadB64 = toBase64Url(JSON.stringify({
    email: cleanEmail,
    exp: Date.now() + ttlMs
  }));
  const signatureB64 = toBase64Url(
    crypto.createHmac('sha256', cleanSecret).update(payloadB64).digest()
  );
  return `${payloadB64}.${signatureB64}`;
}

/**
 * Xác thực chữ ký HMAC-SHA256 và hạn dùng của token phiên.
 * @param {string} token - Chuỗi token từ header `Authorization: Bearer <token>`.
 * @param {string} secret - Khóa bí mật `AUTH_SESSION_SECRET`.
 * @returns {string} Email đã xác thực (chữ thường) hoặc chuỗi rỗng nếu không hợp lệ / hết hạn.
 */
function verifyFieldsSessionToken(token, secret) {
  const cleanToken = String(token || '').trim();
  const cleanSecret = String(secret || '').trim();
  if (!cleanToken || !cleanSecret || !cleanToken.includes('.')) return '';

  const parts = cleanToken.split('.');
  if (parts.length !== 2) return '';
  const [payloadB64, providedSigB64] = parts;
  if (!payloadB64 || !providedSigB64) return '';

  try {
    const expectedSig = crypto.createHmac('sha256', cleanSecret).update(payloadB64).digest();
    const providedSig = fromBase64Url(providedSigB64);
    if (expectedSig.length !== providedSig.length || !crypto.timingSafeEqual(expectedSig, providedSig)) {
      return '';
    }
    const payload = JSON.parse(fromBase64Url(payloadB64).toString('utf8'));
    if (!payload || typeof payload.email !== 'string' || !Number.isFinite(payload.exp)) {
      return '';
    }
    if (Date.now() > payload.exp) return '';
    return payload.email.trim().toLowerCase();
  } catch {
    return '';
  }
}

module.exports = {
  signFieldsSessionToken,
  verifyFieldsSessionToken
};
