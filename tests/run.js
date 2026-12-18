'use strict';
/* ============================================================
   ADWATI Core — test suite (Node, zero dependencies)
   Run:  node tests/run.js        (exit code != 0 on any failure)

   Known bugs in js/core.js are encoded as `bugTest(...)`:
   the assertion describes the CORRECT expected behaviour.
   While the bug exists the test is reported as XFAIL (known bug)
   and does not fail the suite. If core.js gets fixed, the test
   turns XPASS and FAILS the suite on purpose, so the marker
   gets removed and it becomes a regular regression test.
   ============================================================ */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'js', 'core.js'));

/* ---------- tiny harness ---------- */
const results = { pass: 0, fail: 0, xfail: 0, xpass: 0, failures: [], bugs: [] };
const queue = [];
function test(name, fn) { queue.push({ name, fn, bug: false }); }
function bugTest(name, fn) { queue.push({ name, fn, bug: true }); }

/** Assert fn throws a ToolError with the given code. */
function throwsCode(fn, code) {
  assert.throws(fn, e => e instanceof C.ToolError && e.code === code,
    `expected ToolError(${code})`);
}
async function rejectsCode(promise, code) {
  await assert.rejects(promise, e => e instanceof C.ToolError && e.code === code,
    `expected rejection ToolError(${code})`);
}
const approx = (a, b, eps = 1e-9) =>
  assert.ok(Math.abs(a - b) <= eps, `expected ${a} ≈ ${b} (eps ${eps})`);

/* ---------- seeded RNG (mulberry32) for property tests ---------- */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

/* ============================================================
   ToolError / ERR / LIMITS
   ============================================================ */
test('ToolError: code, message, recoverable flags', () => {
  const e = new C.ToolError('PARSE_ERROR');
  assert.equal(e.name, 'ToolError');
  assert.equal(e.code, 'PARSE_ERROR');
  assert.equal(e.message, C.ERR.PARSE_ERROR);
  assert.equal(e.userMessage, e.message);
  assert.equal(e.recoverable, true);
  assert.ok(e instanceof Error);
  assert.equal(new C.ToolError('MEMORY_LIMIT').recoverable, false);
  assert.equal(new C.ToolError('BROWSER_UNSUPPORTED').recoverable, false);
});
test('ToolError: custom message + context, unknown code falls back', () => {
  const e = new C.ToolError('INVALID_FILE', 'رسالة مخصصة', { detected: 'png' });
  assert.equal(e.message, 'رسالة مخصصة');
  assert.deepEqual(e.context, { detected: 'png' });
  assert.equal(new C.ToolError('NO_SUCH_CODE').code, 'UNKNOWN_ERROR');
  assert.equal(new C.ToolError().code, 'UNKNOWN_ERROR');
});
test('ERR/LIMITS/version shape', () => {
  for (const k of ['INVALID_INPUT', 'PARSE_ERROR', 'CANCELLED', 'TIMEOUT'])
    assert.equal(typeof C.ERR[k], 'string');
  assert.ok(C.LIMITS.zipRatio > 0 && C.LIMITS.csvRows > 0 && C.LIMITS.jsonDepth > 0);
  assert.match(C.version, /^\d+\.\d+\.\d+$/);
});

/* ============================================================
   normalize
   ============================================================ */
test('normalize.forSearch: Arabic diacritics/tatweel/letter folding', () => {
  assert.equal(C.normalize.forSearch('مَرحَبًا'), 'مرحبا');
  assert.equal(C.normalize.forSearch('مرحبـــا'), 'مرحبا');
  assert.equal(C.normalize.forSearch('الإسلام'), 'الاسلام');
  assert.equal(C.normalize.forSearch('مدرسة'), 'مدرسه');
  assert.equal(C.normalize.forSearch('على'), 'علي');
  assert.equal(C.normalize.forSearch('مؤمن'), 'مومن');
  assert.equal(C.normalize.forSearch('سائل'), 'سايل');
});
test('normalize.forSearch: Arabic-Indic + Eastern digits, case, spacing', () => {
  assert.equal(C.normalize.forSearch('الأداة ١٢٣'), 'الاداه 123');
  assert.equal(C.normalize.forSearch('۴۵۶'), '456');
  assert.equal(C.normalize.forSearch('  PDF   Tools '), 'pdf tools');
  assert.equal(C.normalize.forSearch(''), '');
  assert.equal(C.normalize.forSearch(null), '');
  assert.equal(C.normalize.forSearch(undefined), '');
});
test('normalize: unicode NFC, stripBOM, lineEndings', () => {
  assert.equal(C.normalize.unicode('é'), 'é'); // e + combining acute -> é
  assert.equal(C.normalize.stripBOM('﻿abc'), 'abc');
  assert.equal(C.normalize.stripBOM('abc'), 'abc');
  assert.equal(C.normalize.lineEndings('a\r\nb\rc\nd'), 'a\nb\nc\nd');
});
test('normalize.arabicClean: opt-in only', () => {
  const s = 'مَرحَبـًا ١٢٣';
  assert.equal(C.normalize.arabicClean(s), s); // nothing without opts
  assert.equal(C.normalize.arabicClean(s, { diacritics: true }), 'مرحبـا ١٢٣');
  assert.equal(C.normalize.arabicClean(s, { diacritics: true, tatweel: true, digits: true }),
    'مرحبا 123');
});

/* ============================================================
   validate
   ============================================================ */
test('validate.required / text / number / file', () => {
  assert.equal(C.validate.required('x', 'الاسم'), 'x');
  assert.equal(C.validate.required(0, 'العدد'), 0);
  throwsCode(() => C.validate.required('', 'الاسم'), 'VALIDATION_ERROR');
  throwsCode(() => C.validate.required(null, 'الاسم'), 'VALIDATION_ERROR');
  assert.equal(C.validate.text('مرحبا'), 'مرحبا');
  throwsCode(() => C.validate.text(42), 'INVALID_INPUT');
  throwsCode(() => C.validate.text('x'.repeat(C.LIMITS.textChars + 1)), 'FILE_TOO_LARGE');
  assert.equal(C.validate.number(' 3.5 ', 'x'), 3.5);
  assert.equal(C.validate.number(-7, 'x', -10, 10), -7);
  throwsCode(() => C.validate.number('abc', 'x'), 'INVALID_INPUT');
  throwsCode(() => C.validate.number(Infinity, 'x'), 'INVALID_INPUT');
  throwsCode(() => C.validate.number(5, 'x', 10), 'VALIDATION_ERROR');
  throwsCode(() => C.validate.number(50, 'x', 0, 10), 'VALIDATION_ERROR');
  assert.equal(C.validate.file({ size: 10 }).size, 10);
  throwsCode(() => C.validate.file(null), 'INVALID_FILE');
  throwsCode(() => C.validate.file({ size: 0 }), 'INVALID_FILE');
  throwsCode(() => C.validate.file({ size: 100 }, { maxBytes: 10 }), 'FILE_TOO_LARGE');
});
// BUG: validate.number('') returns 0 because Number('') === 0 — an empty
// field silently becomes a valid zero instead of a validation error.
test('fixed: validate.number: empty string must be rejected, not 0', () => {
  throwsCode(() => C.validate.number('', 'x'), 'INVALID_INPUT');
  throwsCode(() => C.validate.number('   ', 'x'), 'INVALID_INPUT');
});

/* ============================================================
   CSV parse / stringify
   ============================================================ */
test('parseCSV: basic, headers, Arabic values', () => {
  const r = C.parseCSV('name,city\nأحمد,القاهرة\nسارة,المنصورة');
  assert.deepEqual(r.headers, ['name', 'city']);
  assert.deepEqual(r.rows, [
    { name: 'أحمد', city: 'القاهرة' },
    { name: 'سارة', city: 'المنصورة' },
  ]);
  assert.equal(r.delimiter, ',');
});
test('parseCSV: quoted commas, escaped quotes, embedded newlines', () => {
  const r = C.parseCSV('a,b\n"x,y","say ""hi"""\n"line1\nline2",z');
  assert.deepEqual(r.rows, [
    { a: 'x,y', b: 'say "hi"' },
    { a: 'line1\nline2', b: 'z' },
  ]);
});
test('parseCSV: CRLF, BOM, trailing newline, only-header, empty', () => {
  assert.deepEqual(C.parseCSV('﻿a,b\r\n1,2\r\n').rows, [{ a: '1', b: '2' }]);
  assert.deepEqual(C.parseCSV('a,b').rows, []);
  assert.deepEqual(C.parseCSV(''), { headers: [], rows: [], delimiter: ',' });
  assert.deepEqual(C.parseCSV('   \n '), { headers: [], rows: [], delimiter: ',' });
  assert.deepEqual(C.parseCSV(null).rows, []);
});
test('parseCSV: delimiter sniffing ; tab | and explicit delimiter', () => {
  assert.equal(C.parseCSV('a;b\n1;2').delimiter, ';');
  assert.equal(C.parseCSV('a\tb\n1\t2').delimiter, '\t');
  assert.equal(C.parseCSV('a|b\n1|2').delimiter, '|');
  assert.deepEqual(C.parseCSV('a;b\n1;2', { delimiter: ';' }).rows, [{ a: '1', b: '2' }]);
  assert.deepEqual(C.parseCSV('a,b\n1,2', { delimiter: ';' }).headers, ['a,b']);
});
test('parseCSV: headers:false, blank header names, ragged rows', () => {
  const r = C.parseCSV('1,2\n3,4', { headers: false });
  assert.deepEqual(r.headers, ['col1', 'col2']);
  assert.deepEqual(r.rows, [['1', '2'], ['3', '4']]);
  assert.deepEqual(C.parseCSV('a,,c\n1,2,3').headers, ['a', 'col2', 'c']);
  assert.deepEqual(C.parseCSV('a,b,c\n1,2').rows, [{ a: '1', b: '2', c: '' }]);
});
test('parseCSV: unclosed quote throws PARSE_ERROR', () => {
  throwsCode(() => C.parseCSV('a,b\n"unclosed,2'), 'PARSE_ERROR');
});
// BUG: delimiter sniffing counts delimiters inside quoted header fields,
// despite the code comment promising "first line outside quotes".
// '"a,b";c' is sniffed as comma-separated and parsed as one column.
test('fixed: parseCSV: sniffing must ignore delimiters inside quotes', () => {
  const r = C.parseCSV('"a,b";c\n1;2');
  assert.equal(r.delimiter, ';');
  assert.deepEqual(r.headers, ['a,b', 'c']);
  assert.deepEqual(r.rows, [{ 'a,b': '1', c: '2' }]);
});
test('stringifyCSV: quoting, CRLF, BOM, null/number cells, array rows', () => {
  assert.equal(C.stringifyCSV(['a', 'b'], [{ a: 'x,y', b: 'q"q' }, { a: null, b: 5 }]),
    'a,b\r\n"x,y","q""q"\r\n,5');
  assert.equal(C.stringifyCSV(['a'], [{ a: 'l1\nl2' }]), 'a\r\n"l1\nl2"');
  assert.ok(C.stringifyCSV(['a'], [{ a: '1' }], { bom: true }).startsWith('﻿'));
  assert.equal(C.stringifyCSV(['a', 'b'], [['1', '2']]), 'a,b\r\n1,2');
  assert.equal(C.stringifyCSV(['a', 'b'], [{ a: '1', b: '2' }], { delimiter: ';' }), 'a;b\r\n1;2');
});
test('stringifyCSV: formula-injection guard (+ opt-out)', () => {
  assert.equal(C.stringifyCSV(['a'], [{ a: '=1+1' }]), "a\r\n'=1+1");
  assert.equal(C.stringifyCSV(['a'], [{ a: '@SUM(A1)' }]), "a\r\n'@SUM(A1)");
  assert.equal(C.stringifyCSV(['a'], [{ a: '=1+1' }], { safeFormulas: false }), 'a\r\n=1+1');
});
// NOTE (design trade-off, not asserted as bug): the formula guard also
// prefixes negative numbers ('-5' -> "'-5"), so they no longer round-trip
// as numbers in spreadsheets. Documented in the QA report.

/* ============================================================
   JSON
   ============================================================ */
test('parseJSON: values, Arabic, BOM, depth, scalars', () => {
  assert.deepEqual(C.parseJSON('{"a":[1,2],"b":"مرحبا"}').value, { a: [1, 2], b: 'مرحبا' });
  assert.deepEqual(C.parseJSON('﻿{"a":1}').value, { a: 1 });
  assert.equal(C.parseJSON('42').value, 42);
  assert.equal(C.parseJSON('"نص"').value, 'نص');
  assert.equal(C.parseJSON('null').value, null);
  assert.equal(C.parseJSON('[[[1]]]').maxDepth, 3);
  assert.deepEqual(C.parseJSON('{"a":1}').duplicateKeys, []);
});
test('parseJSON: malformed input throws PARSE_ERROR', () => {
  for (const bad of ['', '   ', '{', '{"a":}', '{"a":1,}', "{'a':1}", 'undefined', '{"a":1} extra'])
    throwsCode(() => C.parseJSON(bad), 'PARSE_ERROR');
});
test('parseJSON: depth limit', () => {
  const deep = '['.repeat(250) + '1' + ']'.repeat(250);
  throwsCode(() => C.parseJSON(deep), 'PARSE_ERROR');
  throwsCode(() => C.parseJSON('[[[[1]]]]', { maxDepth: 2 }), 'PARSE_ERROR');
  assert.equal(C.parseJSON('[[1]]', { maxDepth: 5 }).maxDepth, 2);
});
test('parseJSON: duplicate-key detection (incl. braces inside strings)', () => {
  assert.deepEqual(
    C.parseJSON('{"a":1,"a":2}', { detectDuplicates: true }).duplicateKeys, ['a']);
  assert.deepEqual(
    C.parseJSON('{"a":{"b":1,"b":2}}', { detectDuplicates: true }).duplicateKeys, ['b']);
  assert.deepEqual(
    C.parseJSON('[{"a":1},{"a":2}]', { detectDuplicates: true }).duplicateKeys, []);
  assert.deepEqual(
    C.parseJSON('{"a":"}{","a":2}', { detectDuplicates: true }).duplicateKeys, ['a']);
  // detection is opt-in
  assert.deepEqual(C.parseJSON('{"a":1,"a":2}').duplicateKeys, []);
});
// BUG: duplicate detection compares raw key text, so an escaped key
// ("\u0061") is not recognised as the same key as "a".
test('fixed: parseJSON: duplicate detection must unescape \\uXXXX keys', () => {
  assert.deepEqual(
    C.parseJSON('{"a":1,"\\u0061":2}', { detectDuplicates: true }).duplicateKeys, ['a']);
});

/* ============================================================
   encoding
   ============================================================ */
test('encoding: base64 / base64url / hex known vectors + Arabic', () => {
  assert.equal(C.encoding.textToBase64('hello'), 'aGVsbG8=');
  assert.equal(C.encoding.base64ToText('aGVsbG8='), 'hello');
  assert.equal(C.encoding.base64ToText('aGVs bG8='), 'hello'); // whitespace tolerated
  assert.equal(C.encoding.textToBase64(''), '');
  assert.equal(C.encoding.base64ToText(''), '');
  const ar = 'مرحبًا بالعالم؟ 😀';
  assert.equal(C.encoding.base64ToText(C.encoding.textToBase64(ar)), ar);
  const url = C.encoding.textToBase64Url('þÿ?>'); // bytes that yield + and /
  assert.ok(!/[+/=]/.test(url), 'base64url must not contain + / =');
  assert.equal(C.encoding.base64UrlToText(url), 'þÿ?>');
  assert.equal(C.encoding.textToHex('AB'), '4142');
  assert.equal(C.encoding.hexToText('4142'), 'AB');
  assert.deepEqual([...C.encoding.hexToBytes('de:ad be:ef')], [0xde, 0xad, 0xbe, 0xef]);
  assert.equal(C.encoding.bytesToHex(new Uint8Array([0, 15, 255])), '000fff');
});
test('encoding: invalid base64/hex throws PARSE_ERROR', () => {
  throwsCode(() => C.encoding.base64ToText('!!!not-base64!!!'), 'PARSE_ERROR');
  throwsCode(() => C.encoding.hexToBytes('xyz'), 'PARSE_ERROR');
  throwsCode(() => C.encoding.hexToBytes('abc'), 'PARSE_ERROR'); // odd length
});
test('encoding: html escape/unescape', () => {
  assert.equal(C.encoding.htmlEscape('<a href="x">&\'</a>'),
    '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
  assert.equal(C.encoding.htmlUnescape('&lt;b&gt;&amp;&#x627;&#1575;&nbsp;end'),
    '<b>&اا end');
  assert.equal(C.encoding.htmlUnescape('&unknown;'), '&unknown;'); // left untouched
  const s = '<script>alert("x")</script> & مرحبا';
  assert.equal(C.encoding.htmlUnescape(C.encoding.htmlEscape(s)), s);
});
// BUG: htmlUnescape('&#99999999;') throws a raw RangeError from
// String.fromCodePoint instead of leaving the entity untouched /
// raising a ToolError like every other parse failure in Core.
test('fixed: encoding.htmlUnescape: out-of-range code point must not throw raw RangeError', () => {
  assert.equal(C.encoding.htmlUnescape('&#99999999;'), '&#99999999;');
});

/* ============================================================
   hashing (async, Web Crypto — available in Node >= 19)
   ============================================================ */
test('hashing: sha256/384/512 known vectors', async () => {
  assert.equal(await C.hashing.sha256('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(await C.hashing.sha256(''),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(await C.hashing.sha256('مرحبا'), await C.hashing.sha256(new TextEncoder().encode('مرحبا')));
  assert.equal((await C.hashing.sha384('abc')).length, 96);
  assert.equal((await C.hashing.sha512('abc')).length, 128);
  assert.notEqual(await C.hashing.sha256('abc'), await C.hashing.sha256('abd'));
});
test('hashing: fileSha256 with fake File + progress + abort', async () => {
  const data = new TextEncoder().encode('hello');
  const fake = { size: data.length, slice: (a, b) => ({ arrayBuffer: async () => data.slice(a, b).buffer }) };
  let lastProgress = 0;
  assert.equal(await C.hashing.fileSha256(fake, p => { lastProgress = p; }),
    '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824');
  assert.equal(lastProgress, 1);
  const ctl = new AbortController(); ctl.abort();
  await rejectsCode(C.hashing.fileSha256(fake, null, ctl.signal), 'CANCELLED');
  await rejectsCode(C.hashing.fileSha256({ size: 0 }), 'INVALID_FILE');
});
test('hashing.constantTimeEqual', () => {
  assert.equal(C.hashing.constantTimeEqual('abc', 'abc'), true);
  assert.equal(C.hashing.constantTimeEqual('abc', 'abd'), false);
  assert.equal(C.hashing.constantTimeEqual('abc', 'abcd'), false);
  assert.equal(C.hashing.constantTimeEqual('', ''), true);
});

/* ============================================================
   compare
   ============================================================ */
test('compare.levenshtein: known distances, empty, Arabic, emoji', () => {
  assert.equal(C.compare.levenshtein('kitten', 'sitting'), 3);
  assert.equal(C.compare.levenshtein('flaw', 'lawn'), 2);
  assert.equal(C.compare.levenshtein('', ''), 0);
  assert.equal(C.compare.levenshtein('', 'abc'), 3);
  assert.equal(C.compare.levenshtein('abc', ''), 3);
  assert.equal(C.compare.levenshtein('مرحبا', 'مرحبا'), 0);
  assert.equal(C.compare.levenshtein('كتاب', 'كتب'), 1);
  assert.equal(C.compare.levenshtein('😀', '😀'), 0);
  assert.ok(C.compare.levenshtein('😀', '😃') >= 1);
});
test('compare.similarity / jaroWinkler: known values and bounds', () => {
  assert.equal(C.compare.similarity('', ''), 1);
  assert.equal(C.compare.similarity('abc', 'abc'), 1);
  assert.equal(C.compare.similarity('abc', ''), 0);
  approx(C.compare.similarity('kitten', 'sitting'), 1 - 3 / 7);
  assert.equal(C.compare.jaroWinkler('same', 'same'), 1);
  assert.equal(C.compare.jaroWinkler('', 'x'), 0);
  assert.equal(C.compare.jaroWinkler('abc', 'xyz'), 0);
  approx(C.compare.jaroWinkler('MARTHA', 'MARHTA'), 0.9611, 1e-3);
  approx(C.compare.jaroWinkler('DIXON', 'DICKSONX'), 0.8133, 1e-3);
  const jw = C.compare.jaroWinkler('مرحبا', 'مرحبه');
  assert.ok(jw > 0.8 && jw <= 1, `arabic jw in range, got ${jw}`);
});
test('compare.diffLines: identical, add, delete, change, CRLF', () => {
  assert.deepEqual(C.compare.diffLines('a\nb', 'a\nb'),
    [{ type: 'same', text: 'a' }, { type: 'same', text: 'b' }]);
  assert.deepEqual(C.compare.diffLines('a\nc', 'a\nb\nc'),
    [{ type: 'same', text: 'a' }, { type: 'add', text: 'b' }, { type: 'same', text: 'c' }]);
  assert.deepEqual(C.compare.diffLines('a\nb\nc', 'a\nc'),
    [{ type: 'same', text: 'a' }, { type: 'del', text: 'b' }, { type: 'same', text: 'c' }]);
  assert.deepEqual(C.compare.diffLines('a\r\nb', 'a\nb'),
    [{ type: 'same', text: 'a' }, { type: 'same', text: 'b' }]);
  const ops = C.compare.diffLines('واحد\nاثنان\nثلاثة', 'واحد\nاثنين\nثلاثة\nأربعة');
  // reconstruction: same+del = source, same+add = target
  assert.equal(ops.filter(o => o.type !== 'add').map(o => o.text).join('\n'), 'واحد\nاثنان\nثلاثة');
  assert.equal(ops.filter(o => o.type !== 'del').map(o => o.text).join('\n'), 'واحد\nاثنين\nثلاثة\nأربعة');
});
test('compare.diffLines: size guard', () => {
  const big = Array.from({ length: 11000 }, (_, i) => 'line' + i).join('\n');
  throwsCode(() => C.compare.diffLines(big, big + '\nx'), 'MEMORY_LIMIT');
});
test('compare.deepEqual', () => {
  assert.equal(C.compare.deepEqual({ a: [1, { b: 'مرحبا' }] }, { a: [1, { b: 'مرحبا' }] }), true);
  assert.equal(C.compare.deepEqual({ a: 1 }, { a: 1, b: 2 }), false);
  assert.equal(C.compare.deepEqual([1, 2], { 0: 1, 1: 2 }), false);
  assert.equal(C.compare.deepEqual(null, null), true);
  assert.equal(C.compare.deepEqual(null, {}), false);
  assert.equal(C.compare.deepEqual({ a: NaN }, { a: NaN }), true); // Object.is
  assert.equal(C.compare.deepEqual('x', 'x'), true);
  assert.equal(C.compare.deepEqual(1, '1'), false);
});
// BUG: deepEqual compares only own enumerable keys, so any two Date
// (or Map/Set/RegExp) instances are "equal" regardless of value.
test('fixed: compare.deepEqual: different Dates must not be equal', () => {
  assert.equal(C.compare.deepEqual(new Date(0), new Date(999999)), false);
  assert.equal(C.compare.deepEqual({ d: new Date(0) }, { d: new Date(5) }), false);
});

/* ============================================================
   search
   ============================================================ */
test('search.score: exact > prefix > substring > token > fuzzy; empty query', () => {
  const f = t => [{ text: t, weight: 1 }];
  assert.equal(C.search.score('pdf', f('pdf')), 100);
  assert.equal(C.search.score('pdf', f('pdf tools')), 85);
  assert.equal(C.search.score('pdf', f('best pdf tools')), 70);
  assert.ok(C.search.score('tools pdf', f('pdf tools online')) > 0); // token match, any order
  assert.ok(C.search.score('pdff', f('pdf tools')) > 0);            // fuzzy typo
  assert.equal(C.search.score('', f('pdf')), 0);
  assert.equal(C.search.score('zzzzzz', f('pdf tools')), 0);
  assert.equal(C.search.score('pdf', [{ text: 'pdf', weight: 2 }]), 200); // weight applied
});
test('search: Arabic-aware (diacritics, ة/ه, ى/ي, digits)', () => {
  const items = [
    { t: 'مدرسة النور' }, { t: 'حاسبة على الإنترنت' }, { t: 'أداة 123' }, { t: 'something else' },
  ];
  const fieldsOf = i => [{ text: i.t, weight: 1 }];
  assert.equal(C.search.rank('مدرسه', items, fieldsOf)[0].t, 'مدرسة النور');
  assert.equal(C.search.rank('مَدرَسَة', items, fieldsOf)[0].t, 'مدرسة النور');
  assert.equal(C.search.rank('علي', items, fieldsOf)[0].t, 'حاسبة على الإنترنت');
  assert.equal(C.search.rank('١٢٣', items, fieldsOf)[0].t, 'أداة 123');
});
test('search.rank: ordering, limit, no-match, empty query', () => {
  const items = [{ t: 'best pdf tools' }, { t: 'pdf' }, { t: 'pdf tools' }, { t: 'unrelated' }];
  const fieldsOf = i => [{ text: i.t, weight: 1 }];
  assert.deepEqual(C.search.rank('pdf', items, fieldsOf).map(i => i.t),
    ['pdf', 'pdf tools', 'best pdf tools']);
  assert.equal(C.search.rank('pdf', items, fieldsOf, 2).length, 2);
  assert.deepEqual(C.search.rank('qqqqqq', items, fieldsOf), []);
  assert.deepEqual(C.search.rank('', items, fieldsOf), []);
});

/* ============================================================
   files: magic-byte detection, safeName, ZIP validation
   ============================================================ */
const bytes = (...a) => new Uint8Array(a);
const textBytes = s => new TextEncoder().encode(s);
test('files.detect: real signatures', () => {
  assert.equal(C.files.detect(bytes(0x25, 0x50, 0x44, 0x46, 0x2D)), 'pdf');
  assert.equal(C.files.detect(bytes(0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A)), 'png');
  assert.equal(C.files.detect(bytes(0xFF, 0xD8, 0xFF, 0xE0)), 'jpeg');
  assert.equal(C.files.detect(textBytes('GIF89a')), 'gif');
  assert.equal(C.files.detect(bytes(0x50, 0x4B, 0x03, 0x04)), 'zip');
  assert.equal(C.files.detect(bytes(0x1F, 0x8B, 0x08)), 'gzip');
  assert.equal(C.files.detect(bytes(0x42, 0x4D)), 'bmp');
  assert.equal(C.files.detect(textBytes('ID3\x03')), 'mp3');
  assert.equal(C.files.detect(bytes(0xD0, 0xCF, 0x11, 0xE0)), 'ole');
  assert.equal(C.files.detect(textBytes('Rar!')), 'rar');
  assert.equal(C.files.detect(bytes(0x37, 0x7A, 0xBC, 0xAF)), '7z');
  assert.equal(C.files.detect(bytes(0x7F, 0x45, 0x4C, 0x46)), 'elf');
  const riff = tag => new Uint8Array([...textBytes('RIFF'), 0x24, 0, 0, 0, ...textBytes(tag)]);
  assert.equal(C.files.detect(riff('WEBP')), 'webp');
  assert.equal(C.files.detect(riff('WAVE')), 'wav');
});
test('files.detect: text formats, wrong/truncated/empty signatures', () => {
  assert.equal(C.files.detect(textBytes('  {"a":1}')), 'json');
  assert.equal(C.files.detect(textBytes('[1,2,3]')), 'json');
  assert.equal(C.files.detect(textBytes('<svg xmlns="x"></svg>')), 'xml/svg');
  assert.equal(C.files.detect(textBytes('<?xml version="1.0"?>')), 'xml/svg');
  assert.equal(C.files.detect(textBytes('<!DOCTYPE html><html>')), 'html');
  assert.equal(C.files.detect(textBytes('just some plain text')), 'unknown');
  assert.equal(C.files.detect(bytes(0x89, 0x50)), 'unknown');          // truncated PNG
  assert.equal(C.files.detect(bytes(0x25, 0x50, 0x44, 0x00)), 'unknown'); // near-PDF
  assert.equal(C.files.detect(new Uint8Array([])), 'unknown');
  assert.equal(C.files.detect(null), 'unknown');
  // extension lies: PNG bytes in a ".pdf" are still PNG (detect ignores names)
  assert.equal(C.files.detect(bytes(0x89, 0x50, 0x4E, 0x47)), 'png');
});
// BUG: RIFF disambiguation checks only 2 of the 4 tag bytes
// ('WE' for WEBP, 'WA' for WAVE), so 'WEXX'/'WAXX' false-positive.
test('fixed: files.detect: full WEBP/WAVE tag must be checked', () => {
  const riff = tag => new Uint8Array([...textBytes('RIFF'), 0x24, 0, 0, 0, ...textBytes(tag)]);
  assert.equal(C.files.detect(riff('WEXX')), 'unknown');
  assert.equal(C.files.detect(riff('WAXX')), 'unknown');
});
test('files.detectFile / assertType with fake File', async () => {
  const mk = arr => ({ size: arr.length, slice: () => ({ arrayBuffer: async () => new Uint8Array(arr).buffer }) });
  assert.equal(await C.files.detectFile(mk([0x25, 0x50, 0x44, 0x46])), 'pdf');
  assert.equal(await C.files.assertType(mk([0x25, 0x50, 0x44, 0x46]), ['pdf'], 'PDF'), 'pdf');
  // a renamed text file must be rejected as PDF, with detected type in context
  await assert.rejects(
    C.files.assertType(mk([...textBytes('not a pdf')]), ['pdf'], 'PDF'),
    e => e instanceof C.ToolError && e.code === 'UNSUPPORTED_FORMAT' && e.context.detected === 'unknown');
});
test('files.safeName', () => {
  assert.equal(C.files.safeName('a/b\\c:d*e?f"g<h>i|j.txt'), 'a_b_c_d_e_f_g_h_i_j.txt');
  assert.equal(C.files.safeName('...hidden'), 'hidden');
  assert.equal(C.files.safeName(''), 'file');
  assert.equal(C.files.safeName(null), 'file');
  assert.equal(C.files.safeName('ملف تقرير.pdf'), 'ملف تقرير.pdf'); // Arabic kept
  assert.equal(C.files.safeName('x'.repeat(300)).length, 180);
});
test('files.validateZipEntries: ok entries, totals, _data fallback', () => {
  assert.deepEqual(
    C.files.validateZipEntries([
      { name: 'a.txt', uncompressedSize: 100, compressedSize: 50 },
      { name: 'dir/b.txt', _data: { uncompressedSize: 200, compressedSize: 100 } },
    ]), { entries: 2, totalBytes: 300 });
  assert.deepEqual(C.files.validateZipEntries([]), { entries: 0, totalBytes: 0 });
});
test('files.validateZipEntries: traversal / absolute / drive paths rejected', () => {
  const bad = name => () => C.files.validateZipEntries([{ name, uncompressedSize: 1, compressedSize: 1 }]);
  throwsCode(bad('../evil.txt'), 'INVALID_FILE');
  throwsCode(bad('a/../../evil.txt'), 'INVALID_FILE');
  throwsCode(bad('/etc/passwd'), 'INVALID_FILE');
  throwsCode(bad('C:\\evil.txt'), 'INVALID_FILE');
  throwsCode(bad('..\\evil.txt'), 'INVALID_FILE');
});
test('files.validateZipEntries: bomb ratio, entry count, total size', () => {
  throwsCode(() => C.files.validateZipEntries(
    [{ name: 'a', uncompressedSize: 1_000_000, compressedSize: 100 }]), 'INVALID_FILE'); // ratio 10000
  throwsCode(() => C.files.validateZipEntries(
    Array.from({ length: C.LIMITS.zipEntries + 1 }, (_, i) => ({ name: 'f' + i, uncompressedSize: 1, compressedSize: 1 }))),
    'MEMORY_LIMIT');
  throwsCode(() => C.files.validateZipEntries(
    [{ name: 'a', uncompressedSize: C.LIMITS.zipTotalBytes + 1, compressedSize: C.LIMITS.zipTotalBytes }]),
    'FILE_TOO_LARGE');
  // exactly at the ratio limit is allowed
  assert.equal(C.files.validateZipEntries(
    [{ name: 'a', uncompressedSize: 200 * 1000, compressedSize: 1000 }]).entries, 1);
});
// BUG: backslash-absolute path '\evil.txt' (Windows root-relative) is not
// rejected; only '/' and drive letters are checked.
test('fixed: files.validateZipEntries: backslash-absolute path must be rejected', () => {
  throwsCode(() => C.files.validateZipEntries(
    [{ name: '\\evil.txt', uncompressedSize: 1, compressedSize: 1 }]), 'INVALID_FILE');
});
// BUG (false positive): any name merely containing '..' is rejected,
// including the harmless 'my..file.txt'.
test('fixed: files.validateZipEntries: harmless "my..file.txt" must be allowed', () => {
  assert.equal(C.files.validateZipEntries(
    [{ name: 'my..file.txt', uncompressedSize: 10, compressedSize: 10 }]).entries, 1);
});
test('files.chunks: splits, progress, abort', async () => {
  const data = new Uint8Array(10).map((_, i) => i);
  const fake = { size: 10, slice: (a, b) => ({ arrayBuffer: async () => data.slice(a, b).buffer }) };
  const seen = [];
  await C.files.chunks(fake, 4, (chunk, frac) => seen.push([chunk.length, frac]));
  assert.deepEqual(seen.map(s => s[0]), [4, 4, 2]);
  assert.equal(seen[seen.length - 1][1], 1);
  const ctl = new AbortController(); ctl.abort();
  await rejectsCode(C.files.chunks(fake, 4, () => {}, ctl.signal), 'CANCELLED');
});

/* ============================================================
   execution.run / batch
   ============================================================ */
test('execution.run: success, states, progress clamping, metrics', async () => {
  const states = [], progress = [];
  const job = await C.execution.run(async ctx => {
    ctx.progress(0.5, 'half'); ctx.progress(2); ctx.progress(-1); ctx.progress(null);
    return 42;
  }, { onState: s => states.push(s), onProgress: p => progress.push(p) });
  assert.equal(job.status, 'COMPLETED');
  assert.equal(job.result, 42);
  assert.deepEqual(states, ['RUNNING', 'COMPLETED']);
  assert.deepEqual(progress, [0.5, 1, 0, null]);
  assert.equal(typeof job.metrics.durationMs, 'number');
  assert.ok(C.execution.STATES.includes(job.status));
});
test('execution.run: failure wraps error, ToolError passes through', async () => {
  await assert.rejects(C.execution.run(async () => { throw new Error('boom'); }),
    e => e instanceof C.ToolError && e.code === 'PROCESSING_ERROR' && e.message === 'boom');
  await rejectsCode(
    C.execution.run(async () => { throw new C.ToolError('PARSE_ERROR'); }), 'PARSE_ERROR');
});
test('execution.run: timeout -> TIMEOUT, manual cancel -> CANCELLED', async () => {
  await rejectsCode(C.execution.run(async ctx => {
    await new Promise(r => setTimeout(r, 60)); ctx.check(); return 1;
  }, { timeoutMs: 5 }), 'TIMEOUT');
  let cancel;
  const p = C.execution.run(async ctx => {
    cancel = ctx.job.cancel;
    await new Promise(r => setTimeout(r, 30)); ctx.check(); return 1;
  });
  cancel();
  await rejectsCode(p, 'CANCELLED');
});
test('execution.batch: order, per-item error isolation, progress', async () => {
  const progress = [];
  const res = await C.execution.batch([1, 2, 3, 4], async x => {
    if (x === 3) throw new Error('bad');
    return x * 2;
  }, { concurrency: 2, onProgress: p => progress.push(p) });
  assert.deepEqual(res.map(r => (r.ok ? r.value : 'ERR')), [2, 4, 'ERR', 8]);
  assert.equal(progress[progress.length - 1], 1);
  assert.deepEqual(await C.execution.batch([], async x => x), []);
});
test('execution.batch: concurrency cap respected, abort marks items', async () => {
  let cur = 0, max = 0;
  await C.execution.batch(Array.from({ length: 20 }, (_, i) => i), async () => {
    cur++; max = Math.max(max, cur);
    await new Promise(r => setTimeout(r, 5)); cur--;
  }, { concurrency: 3 });
  assert.equal(max, 3);
  const ctl = new AbortController(); ctl.abort();
  const res = await C.execution.batch([1, 2], async x => x, { signal: ctl.signal });
  assert.ok(res.every(r => !r.ok && r.error.code === 'CANCELLED'));
});
test('workers.available: false in Node (no Worker global)', () => {
  assert.equal(C.workers.available(), typeof Worker !== 'undefined');
});

/* ============================================================
   text
   ============================================================ */
test('text.words / count: Arabic + English + numbers, empty', () => {
  assert.deepEqual(C.text.words('مرحبًا بالعالم'), ['مرحبًا', 'بالعالم']);
  assert.deepEqual(C.text.words('hello, world! 123'), ['hello', 'world', '123']);
  assert.deepEqual(C.text.words(''), []);
  const c = C.text.count('مرحبًا بالعالم. كيف حالك؟');
  assert.equal(c.words, 4);
  assert.equal(c.sentences, 2);
  assert.equal(c.lines, 1);
  assert.equal(c.bytes, new TextEncoder().encode('مرحبًا بالعالم. كيف حالك؟').length);
  assert.deepEqual(C.text.count(''),
    { chars: 0, charsNoSpaces: 0, words: 0, lines: 0, sentences: 0, paragraphs: 0, bytes: 0 });
  const c2 = C.text.count('سطر أول\nسطر ثانٍ\n\nفقرة جديدة');
  assert.equal(c2.lines, 4);
  assert.equal(c2.paragraphs, 2);
  assert.equal(C.text.count('😀😀').chars, 2); // code points, not UTF-16 units
});
test('text.dedupeLines: modes, first occurrence kept, CRLF', () => {
  assert.equal(C.text.dedupeLines('a\nb\na\nc\nb'), 'a\nb\nc');
  assert.equal(C.text.dedupeLines('a\r\nb\r\na'), 'a\nb');
  assert.equal(C.text.dedupeLines(' a\na\nA', { mode: 'trimmed' }), ' a\nA');
  assert.equal(C.text.dedupeLines('Apple\napple\nAPPLE', { mode: 'caseInsensitive' }), 'Apple');
  assert.equal(C.text.dedupeLines(''), '');
  assert.equal(C.text.dedupeLines('واحد\nواحد\nاثنان'), 'واحد\nاثنان');
});
test('text.sortLines: numeric-aware, desc, Arabic', () => {
  assert.equal(C.text.sortLines('item10\nitem2\nitem1'), 'item1\nitem2\nitem10');
  assert.equal(C.text.sortLines('b\na\nc', { desc: true }), 'c\nb\na');
  const sorted = C.text.sortLines('موز\nتفاح\nبرتقال').split('\n');
  assert.equal(sorted.length, 3);
  assert.deepEqual([...sorted].sort(), ['برتقال', 'تفاح', 'موز'].sort());
});
test('text.replace: literal, case-insensitive, regex, errors', () => {
  assert.equal(C.text.replace('a.b axb a.b', 'a.b', 'X'), 'X axb X'); // dot is literal
  assert.equal(C.text.replace('Hello hello HELLO', 'hello', 'hi', { caseSensitive: false }),
    'hi hi hi');
  assert.equal(C.text.replace('abc123def456', '\\d+', '#', { regex: true }), 'abc#def#');
  assert.equal(C.text.replace('مرحبا مرحبا', 'مرحبا', 'أهلًا'), 'أهلًا أهلًا');
  throwsCode(() => C.text.replace('abc', '', 'x'), 'INVALID_INPUT');
  throwsCode(() => C.text.replace('abc', '(', 'x', { regex: true }), 'PARSE_ERROR');
});

/* ============================================================
   math: decimal / convertUnit / stats / round
   ============================================================ */
test('math.decimal: exact add/sub/mul (no float error)', () => {
  assert.equal(C.math.decimal('add', '0.1', '0.2'), '0.3');
  assert.equal(C.math.decimal('sub', '0.3', '0.1'), '0.2');
  assert.equal(C.math.decimal('mul', '1.1', '1.1'), '1.21');
  assert.equal(C.math.decimal('add', '99999999999999999999', '1'), '100000000000000000000');
  assert.equal(C.math.decimal('mul', '123456789', '987654321'), '121932631112635269');
  assert.equal(C.math.decimal('sub', '1', '2.5'), '-1.5');
  assert.equal(C.math.decimal('mul', '-1.5', '2'), '-3');
  assert.equal(C.math.decimal('mul', '-2', '-3'), '6');
  assert.equal(C.math.decimal('add', '.5', '.5'), '1');
  assert.equal(C.math.decimal('add', '1e3', '0.5'), '1000.5');
  assert.equal(C.math.decimal('add', '1.50', '0'), '1.5'); // trailing zeros trimmed
  assert.equal(C.math.decimal('add', '-0', '0'), '0');
  assert.equal(C.math.decimal('sub', '5', '5'), '0');
});
test('math.decimal: invalid input throws', () => {
  throwsCode(() => C.math.decimal('add', 'abc', '1'), 'INVALID_INPUT');
  throwsCode(() => C.math.decimal('add', '', '1'), 'INVALID_INPUT');
  throwsCode(() => C.math.decimal('add', '1.2.3', '1'), 'INVALID_INPUT');
});
// BUG: decimal() never validates `op`; anything that is not 'mul'/'add'
// silently falls through to subtraction: decimal('div','10','3') === '7',
// decimal('pow','2','3') === '-1'.
test('fixed: math.decimal: unknown op must throw, not silently subtract', () => {
  throwsCode(() => C.math.decimal('div', '10', '3'), 'INVALID_INPUT');
  throwsCode(() => C.math.decimal('pow', '2', '3'), 'INVALID_INPUT');
});
test('math.convertUnit: linear, temperature offset, dimension guard', () => {
  const m = { dimension: 'length', factor: 1 }, km = { dimension: 'length', factor: 1000 };
  const cm = { dimension: 'length', factor: 0.01 };
  assert.equal(C.math.convertUnit(1, km, m), 1000);
  assert.equal(C.math.convertUnit(250, cm, m), 2.5);
  const cel = { dimension: 'temp', factor: 1, offset: 0 };
  const fah = { dimension: 'temp', factor: 5 / 9, offset: -160 / 9 };
  const kel = { dimension: 'temp', factor: 1, offset: -273.15 };
  approx(C.math.convertUnit(100, cel, fah), 212, 1e-9);
  approx(C.math.convertUnit(32, fah, cel), 0, 1e-9);
  approx(C.math.convertUnit(-40, cel, fah), -40, 1e-9);
  approx(C.math.convertUnit(0, cel, kel), 273.15, 1e-9);
  throwsCode(() => C.math.convertUnit(1, m, { dimension: 'mass', factor: 1 }), 'VALIDATION_ERROR');
});
test('math.stats: known dataset, mode, quartiles, variance', () => {
  const s = C.math.stats([1, 2, 3, 4, 5]);
  assert.equal(s.count, 5); assert.equal(s.sum, 15); assert.equal(s.mean, 3);
  assert.equal(s.median, 3); assert.equal(s.q1, 2); assert.equal(s.q3, 4);
  assert.equal(s.min, 1); assert.equal(s.max, 5); assert.equal(s.range, 4);
  approx(s.populationVariance, 2); approx(s.sampleVariance, 2.5);
  approx(s.populationStd, Math.SQRT2); approx(s.sampleStd, Math.sqrt(2.5));
  assert.deepEqual(C.math.stats([1, 1, 2, 2, 3]).mode, [1, 2]);
  assert.equal(C.math.stats([5]).sampleVariance, 0);
  assert.equal(C.math.stats([-10, 0, 10]).mean, 0);
  // Welford stability: huge offset, tiny spread
  approx(C.math.stats([1e9 + 1, 1e9 + 2, 1e9 + 3]).populationVariance, 2 / 3, 1e-6);
  // numeric strings accepted, non-numeric filtered
  assert.equal(C.math.stats(['1', 'x', 2]).count, 2);
  throwsCode(() => C.math.stats([]), 'INVALID_INPUT');
  throwsCode(() => C.math.stats(['x', NaN]), 'INVALID_INPUT');
});
test('math.round', () => {
  assert.equal(C.math.round(2.675, 2), 2.68);
  assert.equal(C.math.round(2.5), 3);
  assert.equal(C.math.round(-2.5), -2); // Math.round: half toward +Infinity
  assert.equal(C.math.round(123.456, 1), 123.5);
  assert.equal(C.math.round(0.125, 2), 0.13);
});

/* ============================================================
   data: filter / sort / aggregate / groupBy / dedupe
   ============================================================ */
const ROWS = [
  { name: 'أحمد', city: 'القاهرة', age: '30' },
  { name: 'سارة', city: 'المنصورة', age: '25' },
  { name: 'أحمد', city: 'القاهرة', age: '30' },
  { name: 'خالد', city: '', age: '40' },
];
test('data.filter: ops incl. Arabic-normalized contains, AND-combination', () => {
  assert.equal(C.data.filter(ROWS, [{ field: 'city', op: 'eq', value: 'القاهرة' }]).length, 2);
  assert.equal(C.data.filter(ROWS, [{ field: 'city', op: 'neq', value: 'القاهرة' }]).length, 2);
  assert.equal(C.data.filter(ROWS, [{ field: 'age', op: 'gt', value: 26 }]).length, 3);
  assert.equal(C.data.filter(ROWS, [{ field: 'age', op: 'lte', value: 30 }]).length, 3);
  assert.equal(C.data.filter(ROWS, [{ field: 'age', op: 'between', value: [26, 35] }]).length, 2);
  assert.equal(C.data.filter(ROWS, [{ field: 'city', op: 'empty' }]).length, 1);
  assert.equal(C.data.filter(ROWS, [{ field: 'city', op: 'notEmpty' }]).length, 3);
  // contains is search-normalized: ة/ه and diacritics do not matter
  assert.equal(C.data.filter([{ n: 'مدرسة النور' }], [{ field: 'n', op: 'contains', value: 'مَدرسه' }]).length, 1);
  assert.equal(C.data.filter(ROWS, [
    { field: 'city', op: 'eq', value: 'القاهرة' },
    { field: 'age', op: 'gte', value: 30 },
  ]).length, 2);
  throwsCode(() => C.data.filter(ROWS, [{ field: 'age', op: 'nope', value: 1 }]), 'VALIDATION_ERROR');
});
test('data.sort: numeric strings numerically, desc, stable, non-mutating', () => {
  const rows = [{ v: '10' }, { v: '2' }, { v: '-1' }, { v: '2.5' }];
  assert.deepEqual(C.data.sort(rows, 'v').map(r => r.v), ['-1', '2', '2.5', '10']);
  assert.deepEqual(C.data.sort(rows, 'v', true).map(r => r.v), ['10', '2.5', '2', '-1']);
  assert.deepEqual(rows.map(r => r.v), ['10', '2', '-1', '2.5']); // original untouched
  const ties = [{ v: '1', id: 'a' }, { v: '1', id: 'b' }, { v: '0', id: 'c' }];
  assert.deepEqual(C.data.sort(ties, 'v').map(r => r.id), ['c', 'a', 'b']); // stable
  assert.deepEqual(C.data.sort([{ v: 'b' }, { v: 'a' }], 'v').map(r => r.v), ['a', 'b']);
});
test('data.aggregate / groupBy / dedupe', () => {
  const agg = C.data.aggregate(ROWS, 'age');
  assert.equal(agg.count, 4); approx(agg.mean, 31.25);
  assert.deepEqual(C.data.aggregate([{ v: 'x' }], 'v'), { count: 0 });
  const groups = C.data.groupBy(ROWS, 'city');
  assert.equal(groups.get('القاهرة').length, 2);
  assert.equal(groups.get('').length, 1);
  assert.equal(C.data.dedupe(ROWS, ['name', 'city', 'age']).length, 3);
  assert.equal(C.data.dedupe(ROWS, ['name']).length, 3);
  // separator safety: ('x y','z') and ('x','y z') are different rows
  assert.equal(C.data.dedupe([{ a: 'x y', b: 'z' }, { a: 'x', b: 'y z' }], ['a', 'b']).length, 2);
});

/* ============================================================
   Property-based tests (seeded RNG — deterministic)
   ============================================================ */
const ALPHABET = [...'abcXYZ012 ', ...'أبتثجحخدذرزسشصضطظعغفقكلمنهوية', 'ً', 'ّ', 'ـ', '😀', 'é', '\n', '\t'];
function randString(r, maxLen) {
  const n = Math.floor(r() * (maxLen + 1));
  let s = '';
  for (let i = 0; i < n; i++) s += pick(r, ALPHABET);
  return s;
}
test('property: encoding round-trips (base64, base64url, hex, html) x300', () => {
  const r = rng(0xC0FFEE);
  for (let i = 0; i < 300; i++) {
    const s = randString(r, 60);
    assert.equal(C.encoding.base64ToText(C.encoding.textToBase64(s)), s);
    assert.equal(C.encoding.base64UrlToText(C.encoding.textToBase64Url(s)), s);
    assert.equal(C.encoding.hexToText(C.encoding.textToHex(s)), s);
    assert.equal(C.encoding.htmlUnescape(C.encoding.htmlEscape(s)), s);
  }
});
test('property: CSV round-trip with hostile cell values x200', () => {
  const r = rng(12345);
  const cellPool = ['', 'plain', 'with,comma', 'with"quote', 'with\nnewline', 'with\r\ncrlf',
    'مرحبا, بالعالم', '  spaces  ', 'semi;colon', 'tab\there', '😀', '"', ',', '\n'];
  const headers = ['a', 'b', 'c'];
  for (let i = 0; i < 200; i++) {
    const nRows = 1 + Math.floor(r() * 8);
    const rows = Array.from({ length: nRows }, () => ({
      a: pick(r, cellPool), b: pick(r, cellPool), c: pick(r, cellPool),
    }));
    // trailing all-empty row is dropped by parseCSV (documented behaviour)
    if (rows[nRows - 1].a === '' && rows[nRows - 1].b === '' && rows[nRows - 1].c === '')
      rows[nRows - 1].a = 'x';
    const text = C.stringifyCSV(headers, rows, { safeFormulas: false });
    const back = C.parseCSV(text, { delimiter: ',' });
    assert.deepEqual(back.headers, headers);
    // embedded CRLF inside quoted cells survives verbatim; lone \n too
    assert.deepEqual(back.rows, rows);
  }
});
test('property: dedupe leaves no duplicates, keeps first occurrence x200', () => {
  const r = rng(777);
  for (let i = 0; i < 200; i++) {
    const pool = Array.from({ length: 6 }, (_, k) => 'v' + k);
    const lines = Array.from({ length: 40 }, () => pick(r, pool));
    const out = C.text.dedupeLines(lines.join('\n')).split('\n');
    assert.equal(new Set(out).size, out.length, 'dedupeLines left a duplicate');
    assert.deepEqual(out, [...new Set(lines)]); // first-occurrence order
    const rows = lines.map(v => ({ v }));
    const deduped = C.data.dedupe(rows, ['v']).map(x => x.v);
    assert.equal(new Set(deduped).size, deduped.length, 'data.dedupe left a duplicate');
    assert.deepEqual(deduped, [...new Set(lines)]);
  }
});
test('property: sort is ordered and a permutation of the input x200', () => {
  const r = rng(4242);
  for (let i = 0; i < 200; i++) {
    const nums = Array.from({ length: 50 }, () => Math.floor(r() * 2000) - 1000);
    const rows = nums.map(v => ({ v: String(v) }));
    const sorted = C.data.sort(rows, 'v').map(x => Number(x.v));
    for (let k = 1; k < sorted.length; k++)
      assert.ok(sorted[k - 1] <= sorted[k], 'data.sort output not ascending');
    assert.deepEqual([...sorted].sort((a, b) => a - b),
      [...nums].sort((a, b) => a - b), 'data.sort changed the multiset');
    const lines = nums.map(v => 'item' + Math.abs(v));
    const sortedLines = C.text.sortLines(lines.join('\n')).split('\n');
    assert.deepEqual([...sortedLines].sort(), [...lines].sort(),
      'sortLines changed the multiset');
  }
});
test('property: unit conversion round-trip within tolerance x500', () => {
  const r = rng(99);
  const units = [
    { dimension: 'length', factor: 1 }, { dimension: 'length', factor: 1000 },
    { dimension: 'length', factor: 0.01 }, { dimension: 'length', factor: 1609.344 },
    { dimension: 'length', factor: 0.0254 },
  ];
  const temps = [
    { dimension: 'temp', factor: 1, offset: 0 },
    { dimension: 'temp', factor: 5 / 9, offset: -160 / 9 },
    { dimension: 'temp', factor: 1, offset: -273.15 },
  ];
  for (let i = 0; i < 500; i++) {
    const from = pick(r, units), to = pick(r, units);
    const v = (r() - 0.5) * 2e6;
    const back = C.math.convertUnit(C.math.convertUnit(v, from, to), to, from);
    assert.ok(Math.abs(back - v) <= 1e-6 * Math.max(1, Math.abs(v)),
      `length round-trip drift: ${v} -> ${back}`);
    const tf = pick(r, temps), tt = pick(r, temps);
    const tv = (r() - 0.5) * 1000;
    const tback = C.math.convertUnit(C.math.convertUnit(tv, tf, tt), tt, tf);
    assert.ok(Math.abs(tback - tv) <= 1e-9 * Math.max(1, Math.abs(tv)),
      `temp round-trip drift: ${tv} -> ${tback}`);
  }
});
test('property: levenshtein symmetric, identity, bounds x300', () => {
  const r = rng(31337);
  for (let i = 0; i < 300; i++) {
    const a = randString(r, 14), b = randString(r, 14);
    const d = C.compare.levenshtein(a, b);
    assert.equal(d, C.compare.levenshtein(b, a), 'levenshtein not symmetric');
    assert.equal(C.compare.levenshtein(a, a), 0);
    assert.ok(d >= Math.abs(a.length - b.length), 'below length-difference bound');
    assert.ok(d <= Math.max(a.length, b.length), 'above max-length bound');
    const sim = C.compare.similarity(a, b);
    assert.ok(sim >= 0 && sim <= 1);
    const jw = C.compare.jaroWinkler(a, b);
    assert.ok(jw >= 0 && jw <= 1, `jaroWinkler out of [0,1]: ${jw}`);
  }
});
test('property: diffLines reconstruction + decimal add commutativity x200', () => {
  const r = rng(2024);
  for (let i = 0; i < 200; i++) {
    const pool = ['أ', 'ب', 'ج', 'د', 'هـ'];
    const a = Array.from({ length: Math.floor(r() * 10) }, () => pick(r, pool));
    const b = Array.from({ length: Math.floor(r() * 10) }, () => pick(r, pool));
    if (!a.length || !b.length) continue; // '' splits to [''] — covered in unit tests
    const ops = C.compare.diffLines(a.join('\n'), b.join('\n'));
    assert.deepEqual(ops.filter(o => o.type !== 'add').map(o => o.text), a);
    assert.deepEqual(ops.filter(o => o.type !== 'del').map(o => o.text), b);
    const x = (Math.floor(r() * 200000) - 100000) / 100;
    const y = (Math.floor(r() * 200000) - 100000) / 100;
    assert.equal(C.math.decimal('add', String(x), String(y)),
      C.math.decimal('add', String(y), String(x)));
    // decimal add agrees with float add at 2dp precision
    approx(Number(C.math.decimal('add', String(x), String(y))), x + y, 1e-9);
  }
});

/* ============================================================
   Regression: tools-data + syntax of every js/*.js
   ============================================================ */
function loadTools() {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'tools-data.js'), 'utf8');
  const window = {};
  // tools-data.js is `window.TOOLS=[...]` — evaluate against a stub window.
  new Function('window', src)(window);
  return window.TOOLS;
}
test('regression: tools-data has 552 tools, unique slugs, required fields', () => {
  const tools = loadTools();
  assert.ok(Array.isArray(tools));
  assert.equal(tools.length, 552);
  const slugs = tools.map(t => t.slug);
  assert.equal(new Set(slugs).size, slugs.length, 'duplicate slugs in tools-data');
  for (const t of tools) {
    assert.ok(t.slug && t.title && t.cat && t.kind, `missing fields: ${JSON.stringify(t)}`);
    assert.match(t.slug, /^[a-z0-9][a-z0-9-]*$/, `bad slug: ${t.slug}`);
  }
});
test('regression: search.rank over the real 552 tools finds known tools', () => {
  const tools = loadTools();
  const fieldsOf = t => [
    { text: t.title, weight: 3 }, { text: t.slug.replace(/-/g, ' '), weight: 2 },
    { text: t.desc || '', weight: 1 },
  ];
  const bySlug = C.search.rank(tools[0].slug.replace(/-/g, ' '), tools, fieldsOf);
  assert.ok(bySlug.length > 0);
  assert.equal(bySlug[0].slug, tools[0].slug);
});
test('regression: node --check passes for every js/*.js', () => {
  const files = fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js'));
  assert.ok(files.length >= 10, `expected the site js files, found ${files.length}`);
  for (const f of files)
    execFileSync(process.execPath, ['--check', path.join(ROOT, 'js', f)],
      { stdio: 'pipe' }); // throws (with stderr) on syntax error
});

/* ---------- runner ---------- */
(async () => {
  for (const { name, fn, bug } of queue) {
    try {
      await fn();
      if (bug) {
        results.xpass++;
        results.failures.push(`XPASS (bug fixed? remove bugTest marker): ${name}`);
      } else results.pass++;
    } catch (e) {
      if (bug) {
        results.xfail++;
        results.bugs.push(name);
      } else {
        results.fail++;
        results.failures.push(`${name}\n    ${String(e && e.message).split('\n').join('\n    ')}`);
      }
    }
  }
  const total = results.pass + results.fail + results.xfail + results.xpass;
  console.log(`\nCore test suite — ${total} tests`);
  console.log(`  passed:        ${results.pass}`);
  console.log(`  failed:        ${results.fail}`);
  console.log(`  known bugs (xfail): ${results.xfail}`);
  if (results.xpass) console.log(`  XPASS (fixed bugs, update markers): ${results.xpass}`);
  if (results.bugs.length) {
    console.log('\nKnown bugs in js/core.js (assertions encode correct behaviour):');
    for (const b of results.bugs) console.log('  - ' + b);
  }
  if (results.failures.length) {
    console.log('\nFAILURES:');
    for (const f of results.failures) console.log('  ✗ ' + f);
  }
  const bad = results.fail + results.xpass;
  console.log(bad ? '\nRESULT: FAIL' : '\nRESULT: PASS');
  process.exitCode = bad ? 1 : 0;
})();
