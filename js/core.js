/* ============================================================
   ADWATI Core Engine — shared processing layer
   Pure, UI-independent, testable in browser + Node.
   No network. No global mutable state (except resource registry).
   ============================================================ */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.Core = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  /* ---------- Error engine ---------- */
  const ERR = {
    INVALID_INPUT: 'مدخل غير صالح', INVALID_FILE: 'ملف غير صالح',
    UNSUPPORTED_FORMAT: 'تنسيق غير مدعوم', PARSE_ERROR: 'تعذر تحليل البيانات',
    VALIDATION_ERROR: 'فشل التحقق', PROCESSING_ERROR: 'تعذرت المعالجة',
    MEMORY_LIMIT: 'تجاوز حد الذاكرة', FILE_TOO_LARGE: 'الملف كبير جدًا',
    TIMEOUT: 'انتهت مهلة المعالجة', CANCELLED: 'أُلغيت العملية',
    WORKER_ERROR: 'خطأ في عامل المعالجة', BROWSER_UNSUPPORTED: 'المتصفح لا يدعم هذه العملية',
    OUTPUT_ERROR: 'تعذر إنتاج النتيجة', UNKNOWN_ERROR: 'حدث خطأ غير متوقع'
  };
  class ToolError extends Error {
    constructor(code, userMessage, context) {
      super(userMessage || ERR[code] || ERR.UNKNOWN_ERROR);
      this.name = 'ToolError'; this.code = ERR[code] ? code : 'UNKNOWN_ERROR';
      this.userMessage = this.message; this.context = context || null;
      this.recoverable = !['MEMORY_LIMIT', 'BROWSER_UNSUPPORTED'].includes(this.code);
    }
  }
  const fail = (code, msg, ctx) => { throw new ToolError(code, msg, ctx); };

  /* ---------- Input normalization ---------- */
  const AR_DIACRITICS = /[ً-ٰٟ]/g, TATWEEL = /ـ/g;
  const normalize = {
    // Search-only normalization: never applied to user content itself.
    forSearch(s) {
      return String(s ?? '').toLowerCase()
        .replace(AR_DIACRITICS, '').replace(TATWEEL, '')
        .replace(/[إأآا]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
        .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
        .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
        .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
        .replace(/[​-‏‪-‮﻿]/g, '')
        .replace(/\s+/g, ' ').trim();
    },
    unicode(s, form) { return String(s ?? '').normalize(form || 'NFC'); },
    stripBOM(s) { return String(s ?? '').replace(/^﻿/, ''); },
    lineEndings(s) { return String(s ?? '').replace(/\r\n?/g, '\n'); },
    // Explicit, opt-in Arabic cleanup for tools whose job is cleanup.
    arabicClean(s, opts) {
      opts = opts || {}; let out = String(s ?? '');
      if (opts.diacritics) out = out.replace(AR_DIACRITICS, '');
      if (opts.tatweel) out = out.replace(TATWEEL, '');
      if (opts.digits) out = out.replace(/[٠-٩۰-۹]/g, d => {
        const a = '٠١٢٣٤٥٦٧٨٩'.indexOf(d); return a >= 0 ? a : '۰۱۲۳۴۵۶۷۸۹'.indexOf(d);
      });
      return out;
    }
  };

  /* ---------- Validation engine ---------- */
  const LIMITS = { textChars: 5_000_000, fileBytes: 200 * 1024 * 1024, jsonDepth: 200, csvRows: 1_000_000, zipEntries: 10_000, zipTotalBytes: 500 * 1024 * 1024, zipRatio: 200 };
  const validate = {
    required(v, field) { if (v === null || v === undefined || v === '') fail('VALIDATION_ERROR', `الحقل «${field}» مطلوب`, { field }); return v; },
    text(s, field) {
      if (typeof s !== 'string') fail('INVALID_INPUT', `«${field || 'النص'}» يجب أن يكون نصًا`);
      if (s.length > LIMITS.textChars) fail('FILE_TOO_LARGE', 'النص أطول من الحد المسموح');
      return s;
    },
    number(v, field, min, max) {
      if (v === null || v === undefined || (typeof v === 'string' && v.trim() === '')) fail('INVALID_INPUT', `«${field}» يجب أن يكون رقمًا صالحًا`, { field });
      const n = typeof v === 'number' ? v : Number(String(v).trim());
      if (!Number.isFinite(n)) fail('INVALID_INPUT', `«${field}» يجب أن يكون رقمًا صالحًا`, { field });
      if (min !== undefined && n < min) fail('VALIDATION_ERROR', `«${field}» يجب ألا يقل عن ${min}`, { field });
      if (max !== undefined && n > max) fail('VALIDATION_ERROR', `«${field}» يجب ألا يزيد عن ${max}`, { field });
      return n;
    },
    file(file, opts) {
      opts = opts || {};
      if (!file || typeof file.size !== 'number') fail('INVALID_FILE', 'لم يتم اختيار ملف صالح');
      const max = opts.maxBytes || LIMITS.fileBytes;
      if (file.size > max) fail('FILE_TOO_LARGE', `حجم الملف يتجاوز الحد المسموح (${Math.round(max / 1048576)}MB)`);
      if (file.size === 0) fail('INVALID_FILE', 'الملف فارغ');
      return file;
    }
  };

  /* ---------- Parsing engine ---------- */
  // CSV: real state machine — quoted fields, escaped quotes, embedded newlines.
  function parseCSV(text, opts) {
    opts = opts || {};
    let src = normalize.stripBOM(String(text ?? ''));
    if (!src.trim()) return { headers: [], rows: [], delimiter: opts.delimiter || ',' };
    let delim = opts.delimiter;
    if (!delim) { // sniff from first line outside quotes
      const first = src.split(/\r\n|\r|\n/, 1)[0];
      const counts = [',', ';', '\t', '|'].map(d => {
        let n = 0, q = false;
        for (let i = 0; i < first.length; i++) {
          if (first[i] === '"') { if (q && first[i+1] === '"') i++; else q = !q; }
          else if (!q && first[i] === d) n++;
        }
        return [d, n];
      });
      counts.sort((a, b) => b[1] - a[1]);
      delim = counts[0][1] > 0 ? counts[0][0] : ',';
    }
    const rows = []; let row = [], field = '', inQ = false, i = 0;
    const pushField = () => { row.push(field); field = ''; };
    const pushRow = () => { pushField(); rows.push(row); row = []; };
    while (i < src.length) {
      const c = src[i];
      if (inQ) {
        if (c === '"') { if (src[i + 1] === '"') { field += '"'; i += 2; continue; } inQ = false; i++; continue; }
        field += c; i++; continue;
      }
      if (c === '"' && field === '') { inQ = true; i++; continue; }
      if (c === delim) { pushField(); i++; continue; }
      if (c === '\r') { if (src[i + 1] === '\n') i++; pushRow(); i++; continue; }
      if (c === '\n') { pushRow(); i++; continue; }
      field += c; i++;
      if (rows.length > LIMITS.csvRows) fail('MEMORY_LIMIT', 'عدد الصفوف يتجاوز الحد المسموح');
    }
    if (inQ) fail('PARSE_ERROR', 'علامة اقتباس غير مغلقة في ملف CSV');
    if (field !== '' || row.length) pushRow();
    while (rows.length && rows[rows.length - 1].every(v => v === '')) rows.pop();
    if (!rows.length) return { headers: [], rows: [], delimiter: delim };
    if (opts.headers === false) return { headers: rows[0].map((_, k) => 'col' + (k + 1)), rows, delimiter: delim };
    const headers = rows[0].map((h, k) => h.trim() || ('col' + (k + 1)));
    const body = rows.slice(1).map(r => { const o = {}; headers.forEach((h, k) => o[h] = r[k] ?? ''); return o; });
    return { headers, rows: body, delimiter: delim };
  }
  function stringifyCSV(headers, rows, opts) {
    opts = opts || {}; const delim = opts.delimiter || ',';
    const esc = v => {
      let s = v === null || v === undefined ? '' : String(v);
      // Formula-injection guard for spreadsheet export.
      if (opts.safeFormulas !== false && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return /["\n\r]/.test(s) || s.includes(delim) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const lines = [headers.map(esc).join(delim)];
    for (const r of rows) lines.push(headers.map(h => esc(Array.isArray(r) ? r[headers.indexOf(h)] : r[h])).join(delim));
    return (opts.bom ? '﻿' : '') + lines.join('\r\n');
  }
  // JSON with duplicate-key + depth detection (JSON.parse alone hides dup keys).
  function parseJSON(text, opts) {
    opts = opts || {};
    const src = normalize.stripBOM(String(text ?? '')).trim();
    if (!src) fail('PARSE_ERROR', 'JSON فارغ');
    let value;
    try { value = JSON.parse(src); }
    catch (e) { fail('PARSE_ERROR', 'JSON غير صالح: ' + e.message); }
    const dupKeys = []; let maxDepth = 0;
    (function walk(v, d) {
      maxDepth = Math.max(maxDepth, d);
      if (d > (opts.maxDepth || LIMITS.jsonDepth)) fail('PARSE_ERROR', 'تداخل JSON أعمق من الحد المسموح');
      if (Array.isArray(v)) v.forEach(x => walk(x, d + 1));
      else if (v && typeof v === 'object') Object.values(v).forEach(x => walk(x, d + 1));
    })(value, 0);
    if (opts.detectDuplicates) {
      // Token-level scan of object keys per nesting level.
      const stack = []; let i = 0;
      while (i < src.length) {
        const c = src[i];
        if (c === '"') {
          let j = i + 1, s = '';
          while (j < src.length && src[j] !== '"') {
            if (src[j] === '\\') {
              if (src[j + 1] === 'u' && /^[0-9a-fA-F]{4}$/.test(src.substr(j + 2, 4))) { s += String.fromCharCode(parseInt(src.substr(j + 2, 4), 16)); j += 6; }
              else { s += src[j + 1]; j += 2; }
            } else s += src[j++];
          }
          let k = j + 1; while (/\s/.test(src[k] || '')) k++;
          if (src[k] === ':' && stack.length && stack[stack.length - 1] instanceof Set) {
            const set = stack[stack.length - 1];
            if (set.has(s)) dupKeys.push(s); else set.add(s);
          }
          i = j + 1; continue;
        }
        if (c === '{') stack.push(new Set());
        else if (c === '[') stack.push(null);
        else if (c === '}' || c === ']') stack.pop();
        i++;
      }
    }
    return { value, duplicateKeys: dupKeys, maxDepth };
  }

  /* ---------- Encoding engine (UTF-8 safe) ---------- */
  const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: false });
  const bytesToB64 = bytes => {
    let bin = ''; const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(bin);
  };
  const b64ToBytes = s => {
    const bin = atob(s); const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };
  const encoding = {
    textToBase64(s) { return bytesToB64(enc.encode(String(s ?? ''))); },
    base64ToText(s) {
      try { return dec.decode(b64ToBytes(String(s).replace(/\s/g, ''))); }
      catch (e) { fail('PARSE_ERROR', 'Base64 غير صالح'); }
    },
    textToBase64Url(s) { return encoding.textToBase64(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
    base64UrlToText(s) {
      let b = String(s).replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      return encoding.base64ToText(b);
    },
    bytesToHex(bytes) { return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(''); },
    hexToBytes(hex) {
      const h = String(hex).replace(/[\s:]/g, '');
      if (!/^[0-9a-fA-F]*$/.test(h) || h.length % 2) fail('PARSE_ERROR', 'Hex غير صالح');
      const out = new Uint8Array(h.length / 2);
      for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
      return out;
    },
    textToHex(s) { return encoding.bytesToHex(enc.encode(String(s ?? ''))); },
    hexToText(h) { return dec.decode(encoding.hexToBytes(h)); },
    htmlEscape(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
    htmlUnescape(s) {
      return String(s ?? '').replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, e) => {
        if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) && n >= 0 && n <= 0x10FFFF ? String.fromCodePoint(n) : m; }
        return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[e] ?? m;
      });
    }
  };

  /* ---------- Hashing engine (Web Crypto; MD5/SHA-1 not offered) ---------- */
  const hashing = {
    async digest(algo, data) {
      const bytes = typeof data === 'string' ? enc.encode(data) : data;
      const subtle = (typeof crypto !== 'undefined' && crypto.subtle) || null;
      if (!subtle) fail('BROWSER_UNSUPPORTED', 'Web Crypto غير متاح في هذا السياق');
      const buf = await subtle.digest(algo, bytes);
      return encoding.bytesToHex(new Uint8Array(buf));
    },
    sha256(d) { return hashing.digest('SHA-256', d); },
    sha384(d) { return hashing.digest('SHA-384', d); },
    sha512(d) { return hashing.digest('SHA-512', d); },
    async fileSha256(file, onProgress, signal) {
      // Chunked read; digest itself is one-shot in Web Crypto.
      validate.file(file);
      const chunks = []; let read = 0; const CH = 4 * 1024 * 1024;
      for (let off = 0; off < file.size; off += CH) {
        if (signal && signal.aborted) fail('CANCELLED');
        chunks.push(new Uint8Array(await file.slice(off, off + CH).arrayBuffer()));
        read += chunks[chunks.length - 1].length;
        if (onProgress) onProgress(read / file.size);
      }
      const all = new Uint8Array(read); let p = 0;
      for (const c of chunks) { all.set(c, p); p += c.length; }
      return hashing.sha256(all);
    },
    constantTimeEqual(a, b) {
      const x = String(a), y = String(b); let diff = x.length ^ y.length;
      for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x.charCodeAt(i) || 0) ^ (y.charCodeAt(i) || 0);
      return diff === 0;
    }
  };

  /* ---------- Comparison engine ---------- */
  const compare = {
    // Levenshtein, O(min(n,m)) space when only distance is needed.
    levenshtein(a, b) {
      a = String(a); b = String(b);
      if (a === b) return 0;
      if (a.length < b.length) [a, b] = [b, a];
      let prev = Array.from({ length: b.length + 1 }, (_, i) => i), cur = new Array(b.length + 1);
      for (let i = 1; i <= a.length; i++) {
        cur[0] = i;
        for (let j = 1; j <= b.length; j++)
          cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        [prev, cur] = [cur, prev];
      }
      return prev[b.length];
    },
    similarity(a, b) {
      const m = Math.max(String(a).length, String(b).length);
      return m === 0 ? 1 : 1 - compare.levenshtein(a, b) / m;
    },
    jaroWinkler(a, b) {
      a = String(a); b = String(b);
      if (a === b) return 1; if (!a.length || !b.length) return 0;
      const range = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
      const aHit = new Array(a.length).fill(false), bHit = new Array(b.length).fill(false);
      let matches = 0;
      for (let i = 0; i < a.length; i++)
        for (let j = Math.max(0, i - range); j < Math.min(b.length, i + range + 1); j++)
          if (!bHit[j] && a[i] === b[j]) { aHit[i] = bHit[j] = true; matches++; break; }
      if (!matches) return 0;
      let t = 0, k = 0;
      for (let i = 0; i < a.length; i++) if (aHit[i]) { while (!bHit[k]) k++; if (a[i] !== b[k]) t++; k++; }
      const jaro = (matches / a.length + matches / b.length + (matches - t / 2) / matches) / 3;
      let prefix = 0; while (prefix < Math.min(4, a.length, b.length) && a[prefix] === b[prefix]) prefix++;
      return jaro + prefix * 0.1 * (1 - jaro);
    },
    // Myers O(ND) line diff — efficient when differences are small.
    diffLines(aText, bText) {
      const a = normalize.lineEndings(aText).split('\n'), b = normalize.lineEndings(bText).split('\n');
      const n = a.length, m = b.length, max = n + m;
      if (max > 20000) fail('MEMORY_LIMIT', 'النص كبير جدًا للمقارنة سطرًا بسطر');
      const trace = []; let v = new Map([[1, 0]]); let found = -1;
      outer: for (let d = 0; d <= max; d++) {
        trace.push(new Map(v));
        for (let k = -d; k <= d; k += 2) {
          let x = (k === -d || (k !== d && (v.get(k - 1) || 0) < (v.get(k + 1) || 0))) ? (v.get(k + 1) || 0) : (v.get(k - 1) || 0) + 1;
          let y = x - k;
          while (x < n && y < m && a[x] === b[y]) { x++; y++; }
          v.set(k, x);
          if (x >= n && y >= m) { found = d; break outer; }
        }
      }
      const ops = []; let x = n, y = m;
      for (let d = found; d > 0; d--) {
        const prev = trace[d], k = x - y;
        const prevK = (k === -d || (k !== d && (prev.get(k - 1) || 0) < (prev.get(k + 1) || 0))) ? k + 1 : k - 1;
        const prevX = prev.get(prevK) || 0, prevY = prevX - prevK;
        while (x > prevX && y > prevY) { ops.push({ type: 'same', text: a[x - 1] }); x--; y--; }
        if (x === prevX) { ops.push({ type: 'add', text: b[y - 1] }); y--; }
        else { ops.push({ type: 'del', text: a[x - 1] }); x--; }
      }
      while (x > 0 && y > 0) { ops.push({ type: 'same', text: a[x - 1] }); x--; y--; }
      return ops.reverse();
    },
    deepEqual(a, b) {
      if (Object.is(a, b)) return true;
      if (typeof a !== typeof b || !a || !b || typeof a !== 'object') return false;
      if (a instanceof Date || b instanceof Date) return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
      if (a instanceof RegExp || b instanceof RegExp) return String(a) === String(b);
      if (a instanceof Map || b instanceof Map) return a instanceof Map && b instanceof Map && a.size === b.size && [...a].every(([k, v]) => b.has(k) && compare.deepEqual(v, b.get(k)));
      if (a instanceof Set || b instanceof Set) return a instanceof Set && b instanceof Set && a.size === b.size && [...a].every(v => b.has(v));
      if (Array.isArray(a) !== Array.isArray(b)) return false;
      const ka = Object.keys(a), kb = Object.keys(b);
      return ka.length === kb.length && ka.every(k => Object.prototype.hasOwnProperty.call(b, k) && compare.deepEqual(a[k], b[k]));
    }
  };

  /* ---------- Search engine (Arabic-aware + fuzzy ranking) ---------- */
  function trigrams(s) { const out = new Set(); const p = '  ' + s + ' '; for (let i = 0; i < p.length - 2; i++) out.add(p.substr(i, 3)); return out; }
  const search = {
    score(query, fields) { // fields: [{text, weight}]
      const q = normalize.forSearch(query); if (!q) return 0;
      const qTokens = q.split(' '); let best = 0;
      for (const f of fields) {
        const t = normalize.forSearch(f.text); if (!t) continue;
        let s = 0;
        if (t === q) s = 100;
        else if (t.startsWith(q)) s = 85;
        else if (t.includes(q)) s = 70;
        else {
          const tTokens = t.split(' ');
          const hit = qTokens.filter(qt => tTokens.some(tt => tt.startsWith(qt) || tt.includes(qt))).length;
          if (hit) s = 40 + 30 * (hit / qTokens.length);
          else {
            const jw = Math.max(...tTokens.map(tt => compare.jaroWinkler(q, tt)), 0);
            if (jw > 0.82) s = 30 * jw;
            else {
              const qt = trigrams(q), tt = trigrams(t);
              let inter = 0; qt.forEach(g => { if (tt.has(g)) inter++; });
              const sim = inter / Math.max(1, Math.min(qt.size, tt.size));
              if (sim > 0.45) s = 25 * sim;
            }
          }
        }
        best = Math.max(best, s * (f.weight || 1));
      }
      return best;
    },
    rank(query, items, fieldsOf, limit) {
      return items.map(item => ({ item, score: search.score(query, fieldsOf(item)) }))
        .filter(r => r.score > 0).sort((a, b) => b.score - a.score)
        .slice(0, limit === undefined ? 50 : limit).map(r => r.item);
    }
  };

  /* ---------- File detection (magic bytes, not extension) ---------- */
  const SIGNATURES = [
    ['pdf', [0x25, 0x50, 0x44, 0x46]], ['png', [0x89, 0x50, 0x4E, 0x47]],
    ['jpeg', [0xFF, 0xD8, 0xFF]], ['gif', [0x47, 0x49, 0x46, 0x38]],
    ['zip', [0x50, 0x4B, 0x03, 0x04]], ['gzip', [0x1F, 0x8B]],
    ['webp', [0x52, 0x49, 0x46, 0x46]], ['bmp', [0x42, 0x4D]],
    ['mp3', [0x49, 0x44, 0x33]], ['wav', [0x52, 0x49, 0x46, 0x46]],
    ['ole', [0xD0, 0xCF, 0x11, 0xE0]], ['rar', [0x52, 0x61, 0x72, 0x21]],
    ['7z', [0x37, 0x7A, 0xBC, 0xAF]], ['elf', [0x7F, 0x45, 0x4C, 0x46]]
  ];
  const files = {
    detect(bytes) {
      const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
      for (const [type, sig] of SIGNATURES)
        if (sig.every((v, i) => b[i] === v)) {
          if (type === 'webp' && !(b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50)) continue;
          if (type === 'wav' && !(b[8] === 0x57 && b[9] === 0x41 && b[10] === 0x56 && b[11] === 0x45)) continue;
          return type;
        }
      const head = dec.decode(b.subarray(0, 512)).trimStart();
      if (head.startsWith('{') || head.startsWith('[')) return 'json';
      if (/^<\?xml|^<svg/i.test(head)) return 'xml/svg';
      if (/^<!doctype html|^<html/i.test(head)) return 'html';
      return 'unknown';
    },
    async detectFile(file) {
      validate.file(file);
      return files.detect(new Uint8Array(await file.slice(0, 512).arrayBuffer()));
    },
    async assertType(file, allowed, label) {
      const type = await files.detectFile(file);
      if (!allowed.includes(type))
        fail('UNSUPPORTED_FORMAT', `الملف ليس ${label || allowed.join('/')} فعليًا (المحتوى: ${type})`, { detected: type });
      return type;
    },
    safeName(name) {
      return String(name || 'file').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^\.+/, '').slice(0, 180) || 'file';
    },
    // ZIP safety: entry count, total uncompressed size, ratio, path traversal.
    validateZipEntries(entries) {
      if (entries.length > LIMITS.zipEntries) fail('MEMORY_LIMIT', 'عدد ملفات الأرشيف يتجاوز الحد المسموح');
      let total = 0;
      for (const e of entries) {
        const name = String(e.name || '');
        if (name.split(/[\\/]/).includes('..') || name.startsWith('/') || name.startsWith('\\') || /^[a-zA-Z]:/.test(name))
          fail('INVALID_FILE', `مسار غير آمن داخل الأرشيف: ${name}`);
        const size = e.uncompressedSize ?? e._data?.uncompressedSize ?? 0;
        const comp = e.compressedSize ?? e._data?.compressedSize ?? 0;
        total += size;
        if (comp > 0 && size / comp > LIMITS.zipRatio) fail('INVALID_FILE', 'نسبة ضغط مشبوهة (ZIP bomb محتملة)');
      }
      if (total > LIMITS.zipTotalBytes) fail('FILE_TOO_LARGE', 'الحجم بعد فك الضغط يتجاوز الحد المسموح');
      return { entries: entries.length, totalBytes: total };
    },
    async chunks(file, chunkSize, onChunk, signal) {
      validate.file(file);
      const size = chunkSize || 4 * 1024 * 1024; let done = 0;
      for (let off = 0; off < file.size; off += size) {
        if (signal && signal.aborted) fail('CANCELLED');
        const buf = await file.slice(off, off + size).arrayBuffer();
        done += buf.byteLength;
        await onChunk(new Uint8Array(buf), done / file.size);
      }
    }
  };

  /* ---------- Resource management ---------- */
  const resources = {
    _urls: new Set(),
    objectUrl(blob) {
      const url = URL.createObjectURL(blob); resources._urls.add(url); return url;
    },
    revoke(url) { if (resources._urls.delete(url)) URL.revokeObjectURL(url); },
    revokeAll() { resources._urls.forEach(u => URL.revokeObjectURL(u)); resources._urls.clear(); },
    download(blob, name) {
      const url = resources.objectUrl(blob);
      const a = document.createElement('a'); a.href = url; a.download = files.safeName(name);
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => resources.revoke(url), 4000);
    }
  };

  /* ---------- Execution engine ---------- */
  let jobSeq = 0;
  const execution = {
    STATES: ['IDLE', 'QUEUED', 'VALIDATING', 'PREPARING', 'RUNNING', 'FINALIZING', 'COMPLETED', 'FAILED', 'CANCELLED'],
    // run(taskFn, {onProgress,onState,timeoutMs}) — taskFn(ctx{signal,progress,state})
    async run(taskFn, opts) {
      opts = opts || {};
      const job = { id: ++jobSeq, status: 'QUEUED', startedAt: Date.now(), completedAt: null, progress: null, result: null, error: null, metrics: {} };
      const ctl = new AbortController();
      job.cancel = () => ctl.abort();
      const setState = s => { job.status = s; if (opts.onState) opts.onState(s, job); };
      let timer = null, timedOut = false;
      if (opts.timeoutMs) timer = setTimeout(() => { timedOut = true; ctl.abort(); }, opts.timeoutMs);
      const ctx = {
        signal: ctl.signal, job,
        state: setState,
        progress(frac, stage) { // real progress only; null = indeterminate
          job.progress = frac === null ? null : Math.min(1, Math.max(0, frac));
          if (opts.onProgress) opts.onProgress(job.progress, stage, job);
        },
        check() { if (ctl.signal.aborted) fail('CANCELLED'); }
      };
      try {
        setState('RUNNING');
        job.result = await taskFn(ctx);
        if (ctl.signal.aborted) fail('CANCELLED');
        setState('COMPLETED');
        return job;
      } catch (e) {
        job.error = timedOut ? new ToolError('TIMEOUT')
          : e instanceof ToolError ? e
          : new ToolError(ctl.signal.aborted ? 'CANCELLED' : 'PROCESSING_ERROR', ctl.signal.aborted ? undefined : (e && e.message));
        setState(job.error.code === 'CANCELLED' ? 'CANCELLED' : 'FAILED');
        throw job.error;
      } finally {
        if (timer) clearTimeout(timer);
        job.completedAt = Date.now();
        job.metrics.durationMs = job.completedAt - job.startedAt;
      }
    },
    // Bounded-concurrency batch with per-item error isolation.
    async batch(items, worker, opts) {
      opts = opts || {}; const limit = Math.max(1, Math.min(opts.concurrency || 3, 8));
      const results = new Array(items.length); let idx = 0, done = 0;
      async function lane() {
        while (idx < items.length) {
          const i = idx++;
          if (opts.signal && opts.signal.aborted) { results[i] = { ok: false, error: new ToolError('CANCELLED') }; continue; }
          try { results[i] = { ok: true, value: await worker(items[i], i) }; }
          catch (e) { results[i] = { ok: false, error: e }; }
          done++; if (opts.onProgress) opts.onProgress(done / items.length);
        }
      }
      await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
      return results;
    }
  };

  /* ---------- Worker manager (inline worker, reused) ---------- */
  const workers = {
    _worker: null, _pending: new Map(), _seq: 0,
    _source() {
      // Self-contained tasks: hash + heavy text ops off the main thread.
      return `onmessage=async e=>{const{id,task,payload}=e.data;try{
        let result;
        if(task==='sha256'){const b=await crypto.subtle.digest('SHA-256',payload);
          result=[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');}
        else if(task==='wordFreq'){const m=new Map();
          for(const w of payload.toLowerCase().split(/[^\\p{L}\\p{N}]+/u))if(w)m.set(w,(m.get(w)||0)+1);
          result=[...m.entries()].sort((a,b)=>b[1]-a[1]);}
        else throw new Error('unknown task');
        postMessage({id,ok:true,result});
      }catch(err){postMessage({id,ok:false,error:String(err&&err.message||err)});}};`;
    },
    available() { return typeof Worker !== 'undefined' && typeof Blob !== 'undefined'; },
    run(task, payload, transfer) {
      if (!workers.available()) fail('BROWSER_UNSUPPORTED', 'Web Workers غير متاحة');
      if (!workers._worker) {
        workers._worker = new Worker(URL.createObjectURL(new Blob([workers._source()], { type: 'text/javascript' })));
        workers._worker.onmessage = e => {
          const { id, ok, result, error } = e.data;
          const p = workers._pending.get(id); if (!p) return;
          workers._pending.delete(id);
          ok ? p.resolve(result) : p.reject(new ToolError('WORKER_ERROR', error));
        };
        workers._worker.onerror = () => {
          workers._pending.forEach(p => p.reject(new ToolError('WORKER_ERROR')));
          workers._pending.clear(); workers.terminate();
        };
      }
      const id = ++workers._seq;
      return new Promise((resolve, reject) => {
        workers._pending.set(id, { resolve, reject });
        workers._worker.postMessage({ id, task, payload }, transfer || []);
      });
    },
    terminate() { if (workers._worker) { workers._worker.terminate(); workers._worker = null; } }
  };

  /* ---------- Text engine ---------- */
  const text = {
    words(s, locale) {
      const src = String(s ?? '');
      if (typeof Intl !== 'undefined' && Intl.Segmenter) {
        const seg = new Intl.Segmenter(locale || 'ar', { granularity: 'word' });
        return [...seg.segment(src)].filter(x => x.isWordLike).map(x => x.segment);
      }
      return src.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || [];
    },
    count(s) {
      const src = String(s ?? '');
      return {
        chars: [...src].length, charsNoSpaces: [...src.replace(/\s/g, '')].length,
        words: text.words(src).length,
        lines: src === '' ? 0 : normalize.lineEndings(src).split('\n').length,
        sentences: (src.match(/[.!؟?。]+(?=\s|$)/g) || []).length,
        paragraphs: src.trim() ? src.trim().split(/\n\s*\n/).length : 0,
        bytes: enc.encode(src).length
      };
    },
    dedupeLines(s, opts) { // O(n) via Set, preserves first occurrence
      opts = opts || {};
      const key = l => opts.mode === 'trimmed' ? l.trim()
        : opts.mode === 'caseInsensitive' ? l.trim().toLowerCase() : l;
      const seen = new Set(), out = [];
      for (const line of normalize.lineEndings(s).split('\n')) {
        const k = key(line);
        if (!seen.has(k)) { seen.add(k); out.push(line); }
      }
      return out.join('\n');
    },
    sortLines(s, opts) {
      opts = opts || {};
      const collator = new Intl.Collator(opts.locale || 'ar', { numeric: true, sensitivity: 'base' });
      const lines = normalize.lineEndings(s).split('\n');
      lines.sort((a, b) => collator.compare(a, b) * (opts.desc ? -1 : 1));
      return lines.join('\n');
    },
    replace(s, find, replacement, opts) {
      opts = opts || {}; validate.text(String(s ?? ''));
      if (!opts.regex) {
        if (!find) fail('INVALID_INPUT', 'نص البحث فارغ');
        return opts.caseSensitive === false
          ? String(s).replace(new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), replacement)
          : String(s).split(find).join(replacement);
      }
      let re;
      try { re = new RegExp(find, (opts.flags || 'g').includes('g') ? opts.flags || 'g' : (opts.flags || '') + 'g'); }
      catch (e) { fail('PARSE_ERROR', 'تعبير نمطي غير صالح: ' + e.message); }
      if (String(s).length > 1_000_000) fail('FILE_TOO_LARGE', 'النص كبير جدًا لبحث Regex آمن');
      return String(s).replace(re, replacement);
    }
  };

  /* ---------- Math engine ---------- */
  const math = {
    // Decimal-safe add/sub/mul via BigInt scaling (exact for decimal inputs).
    decimal(op, a, b) {
      if (!['add','sub','mul'].includes(op)) fail('INVALID_INPUT', 'عملية عشرية غير مدعومة: ' + op);
      const parse = v => {
        const m = String(v).trim().match(/^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/);
        if (!m || (m[2] === '' && !m[3])) fail('INVALID_INPUT', 'رقم عشري غير صالح: ' + v);
        let digits = (m[2] + (m[3] || '')).replace(/^0+(?=\d)/, '');
        const exp = m[4] ? parseInt(m[4], 10) : 0;
        if (Math.abs(exp) > 1000) fail('INVALID_INPUT', 'أس الرقم خارج النطاق المدعوم');
        let scale = (m[3] || '').length - exp;
        if (scale < 0) { digits += '0'.repeat(-scale); scale = 0; }
        return { neg: m[1] === '-', int: BigInt(digits || '0'), scale };
      };
      const A = parse(a), B = parse(b);
      const fmt = (neg, int, scale) => {
        let s = int.toString().padStart(scale + 1, '0');
        if (scale) s = s.slice(0, -scale) + '.' + s.slice(-scale).replace(/0+$/, '');
        s = s.replace(/\.$/, '');
        return (neg && int !== 0n ? '-' : '') + s;
      };
      if (op === 'mul') return fmt(A.neg !== B.neg, A.int * B.int, A.scale + B.scale);
      const scale = Math.max(A.scale, B.scale);
      const ai = A.int * 10n ** BigInt(scale - A.scale) * (A.neg ? -1n : 1n);
      const bi = B.int * 10n ** BigInt(scale - B.scale) * (B.neg ? -1n : 1n);
      const r = op === 'add' ? ai + bi : ai - bi;
      return fmt(r < 0n, r < 0n ? -r : r, scale);
    },
    // Unit conversion with offset: base = x*factor + offset (temperature-safe).
    convertUnit(value, from, to) {
      if (from.dimension !== to.dimension) fail('VALIDATION_ERROR', 'لا يمكن التحويل بين وحدتين مختلفتي البعد');
      const base = value * from.factor + (from.offset || 0);
      return (base - (to.offset || 0)) / to.factor;
    },
    stats(values, opts) {
      opts = opts || {};
      const xs = values.filter(v => v !== null && v !== undefined && v !== '').map(Number).filter(Number.isFinite);
      if (!xs.length) fail('INVALID_INPUT', 'لا توجد قيم رقمية');
      // Welford: numerically stable mean/variance in one pass.
      let mean = 0, m2 = 0;
      xs.forEach((x, i) => { const d = x - mean; mean += d / (i + 1); m2 += d * (x - mean); });
      const sorted = [...xs].sort((a, b) => a - b);
      const q = p => { const pos = (sorted.length - 1) * p, lo = Math.floor(pos); return sorted[lo] + (sorted[Math.ceil(pos)] - sorted[lo]) * (pos - lo); };
      const freq = new Map(); xs.forEach(x => freq.set(x, (freq.get(x) || 0) + 1));
      const maxF = Math.max(...freq.values());
      const popVar = m2 / xs.length, sampleVar = xs.length > 1 ? m2 / (xs.length - 1) : 0;
      return {
        count: xs.length, sum: xs.reduce((a, b) => a + b, 0), mean,
        median: q(0.5), q1: q(0.25), q3: q(0.75),
        mode: [...freq.entries()].filter(([, f]) => f === maxF).map(([v]) => v),
        min: sorted[0], max: sorted[sorted.length - 1], range: sorted[sorted.length - 1] - sorted[0],
        populationVariance: popVar, sampleVariance: sampleVar,
        populationStd: Math.sqrt(popVar), sampleStd: Math.sqrt(sampleVar)
      };
    },
    round(n, places) { const f = 10 ** (places || 0); return Math.round((n + Number.EPSILON) * f) / f; }
  };

  /* ---------- Data engine ---------- */
  const data = {
    filter(rows, conditions) { // conditions: [{field,op,value}], AND-combined
      const test = (cell, { op, value }) => {
        const a = cell ?? '', na = Number(a), nv = Number(value);
        switch (op) {
          case 'eq': return String(a) === String(value);
          case 'neq': return String(a) !== String(value);
          case 'contains': return normalize.forSearch(a).includes(normalize.forSearch(value));
          case 'gt': return na > nv; case 'lt': return na < nv;
          case 'gte': return na >= nv; case 'lte': return na <= nv;
          case 'between': return na >= Number(value[0]) && na <= Number(value[1]);
          case 'empty': return String(a).trim() === '';
          case 'notEmpty': return String(a).trim() !== '';
          default: fail('VALIDATION_ERROR', 'عامل تصفية غير معروف: ' + op);
        }
      };
      return rows.filter(r => conditions.every(c => test(r[c.field], c)));
    },
    sort(rows, field, desc) {
      const collator = new Intl.Collator('ar', { numeric: true, sensitivity: 'base' });
      return [...rows].sort((a, b) => { // Array.sort is stable (ES2019+)
        const x = a[field] ?? '', y = b[field] ?? '';
        const nx = Number(x), ny = Number(y);
        const cmp = Number.isFinite(nx) && Number.isFinite(ny) && x !== '' && y !== ''
          ? nx - ny : collator.compare(String(x), String(y));
        return desc ? -cmp : cmp;
      });
    },
    aggregate(rows, field) {
      const xs = rows.map(r => Number(r[field])).filter(Number.isFinite);
      return xs.length ? math.stats(xs) : { count: 0 };
    },
    groupBy(rows, field) {
      const groups = new Map();
      for (const r of rows) { const k = String(r[field] ?? ''); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
      return groups;
    },
    dedupe(rows, fields) {
      const seen = new Set(), out = [];
      for (const r of rows) {
        const k = fields.map(f => String(r[f] ?? '')).join('\u0001');
        if (!seen.has(k)) { seen.add(k); out.push(r); }
      }
      return out;
    }
  };

  return {
    version: '1.0.0', ToolError, ERR, LIMITS,
    normalize, validate, parseCSV, stringifyCSV, parseJSON,
    encoding, hashing, compare, search, files, resources,
    execution, workers, text, math, data
  };
});
