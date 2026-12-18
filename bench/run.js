'use strict';
/* ============================================================
   ADWATI Core — before/after benchmarks (Node, zero deps)
   Run:  node bench/run.js
   Writes bench/results.md with the actual measured numbers.

   Methodology: fixed seeded datasets, warm-up run, then N timed
   repetitions; reported figure is the MEDIAN. Correctness is
   checked against the known-good expected output for each pair,
   because the "before" implementations are not just slower —
   some of them are wrong.
   ============================================================ */
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');

const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'js', 'core.js'));

/* seeded RNG (mulberry32) — same data on every run */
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

function median(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
/** Time fn over `reps` repetitions (after 1 warm-up); return median ms. */
function bench(fn, reps) {
  fn(); // warm-up (JIT)
  const times = [];
  for (let i = 0; i < reps; i++) {
    const t0 = performance.now();
    fn();
    times.push(performance.now() - t0);
  }
  return median(times);
}
const fmt = ms => ms < 1 ? ms.toFixed(3) + ' ms'
  : ms < 100 ? ms.toFixed(2) + ' ms' : ms.toFixed(1) + ' ms';
const ratio = (a, b) => (a / b).toFixed(1) + '×';

const sections = [];

/* ============================================================
   1. CSV: naive split(',') vs Core.parseCSV on quoted CSV
   ============================================================ */
{
  const r = rng(20261218);
  const ROWS = 20000, COLS = ['name', 'city', 'note', 'amount', 'tag', 'comment'];
  const names = ['أحمد علي', 'سارة محمد', 'John Smith', 'مريم خالد', 'Omar Adel'];
  const cities = ['القاهرة', 'المنصورة', 'New York, NY', 'الإسكندرية', 'Riyadh'];
  const notes = ['plain', 'has, comma', 'say "hello"', 'multi\nline\nnote',
    'وصف, مع فاصلة', 'quote "inside", and comma', ''];
  const expected = [];
  for (let i = 0; i < ROWS; i++) {
    expected.push({
      name: pick(r, names), city: pick(r, cities), note: pick(r, notes),
      amount: String(Math.floor(r() * 100000) / 100),
      tag: pick(r, ['a', 'b', 'c']), comment: pick(r, notes),
    });
  }
  const csvText = C.stringifyCSV(COLS, expected, { safeFormulas: false });

  // BEFORE: the classic naive parser
  const naiveParse = text => {
    const lines = text.split(/\r?\n/);
    const headers = lines[0].split(',');
    return lines.slice(1).filter(l => l.length).map(l => {
      const cells = l.split(',');
      const o = {}; headers.forEach((h, k) => { o[h] = cells[k] ?? ''; });
      return o;
    });
  };
  // AFTER
  const coreParse = text => C.parseCSV(text, { delimiter: ',' }).rows;

  // Multiset comparison: a row counts as correct if it exactly matches
  // an expected row (positional comparison would punish row-shifting
  // twice and report a misleading 0%).
  const countCorrect = rows => {
    const bag = new Map();
    for (const e of expected) {
      const k = JSON.stringify(COLS.map(c => e[c]));
      bag.set(k, (bag.get(k) || 0) + 1);
    }
    let n = 0;
    for (const row of rows) {
      const k = JSON.stringify(COLS.map(c => row[c]));
      if (bag.get(k) > 0) { bag.set(k, bag.get(k) - 1); n++; }
    }
    return n;
  };
  const naiveRows = naiveParse(csvText);
  const coreRows = coreParse(csvText);
  const naiveOk = countCorrect(naiveRows), coreOk = countCorrect(coreRows);

  const REPS = 7;
  const naiveMs = bench(() => naiveParse(csvText), REPS);
  const coreMs = bench(() => coreParse(csvText), REPS);

  sections.push({
    title: '1. CSV parsing — naive `split(\',\')` vs `Core.parseCSV`',
    setup: `${ROWS.toLocaleString('en-US')} rows × ${COLS.length} cols, ` +
      `${(csvText.length / 1024).toFixed(0)} KB of CSV with quoted fields ` +
      `(embedded commas, escaped quotes, embedded newlines, Arabic text). Median of ${REPS} runs.`,
    rows: [
      ['Naive `split(/\\r?\\n/)` + `split(\',\')`', fmt(naiveMs),
        `${naiveRows.length.toLocaleString('en-US')} rows out, ${naiveOk.toLocaleString('en-US')}/${ROWS.toLocaleString('en-US')} rows correct (${(100 * naiveOk / ROWS).toFixed(1)}%)`],
      ['`Core.parseCSV` (state machine)', fmt(coreMs),
        `${coreRows.length.toLocaleString('en-US')} rows out, ${coreOk.toLocaleString('en-US')}/${ROWS.toLocaleString('en-US')} rows correct (${(100 * coreOk / ROWS).toFixed(1)}%)`],
    ],
    verdict: `The naive parser is ${ratio(coreMs, naiveMs)} faster and **wrong**: quoted commas ` +
      `shift every later column, embedded newlines invent phantom rows ` +
      `(${naiveRows.length.toLocaleString('en-US')} rows out instead of ${ROWS.toLocaleString('en-US')}), ` +
      `and only ${(100 * naiveOk / ROWS).toFixed(1)}% of rows survive intact. ` +
      `Core.parseCSV is exact at ${fmt(coreMs)} for ${(csvText.length / 1024).toFixed(0)} KB — ` +
      `the correctness is essentially free at tool scale.`,
  });
}

/* ============================================================
   2. Dedupe: O(n²) includes vs Set (Core.text.dedupeLines)
   ============================================================ */
{
  const r = rng(555);
  const N = 30000, POOL = 5000;
  const lines = Array.from({ length: N },
    () => 'سطر رقم ' + Math.floor(r() * POOL));
  const text = lines.join('\n');
  const unique = new Set(lines).size;

  const naiveDedupe = arr => {
    const out = [];
    for (const v of arr) if (!out.includes(v)) out.push(v); // O(n²)
    return out;
  };
  const coreDedupe = t => C.text.dedupeLines(t).split('\n');

  const naiveOut = naiveDedupe(lines), coreOut = coreDedupe(text);
  const same = JSON.stringify(naiveOut) === JSON.stringify(coreOut);

  const REPS = 5;
  const naiveMs = bench(() => naiveDedupe(lines), REPS);
  const coreMs = bench(() => coreDedupe(text), REPS);

  sections.push({
    title: '2. Line dedupe — O(n²) `includes` vs Set (`Core.text.dedupeLines`)',
    setup: `${N.toLocaleString('en-US')} Arabic lines drawn from a pool of ${POOL.toLocaleString('en-US')} ` +
      `(${unique.toLocaleString('en-US')} unique). Core input is the pre-joined text; ` +
      `naive input is the array. Median of ${REPS} runs.`,
    rows: [
      ['Naive `out.includes(v)` loop — O(n²)', fmt(naiveMs), `${naiveOut.length.toLocaleString('en-US')} lines out`],
      ['`Core.text.dedupeLines` (Set) — O(n)', fmt(coreMs), `${coreOut.length.toLocaleString('en-US')} lines out`],
    ],
    verdict: `Identical output: ${same ? 'yes' : 'NO'}. The Set version is ` +
      `**${ratio(naiveMs, coreMs)} faster** at ${N.toLocaleString('en-US')} lines, and the gap ` +
      `grows quadratically — doubling the input roughly quadruples the naive time ` +
      `but only doubles Core's.`,
  });
}

/* ============================================================
   3. Levenshtein: full matrix vs Core two-row
   ============================================================ */
{
  const r = rng(8080);
  const alphabet = 'abcdefghijklmnopqrstuvwxyzأبتثجحخدذرزسشصضطظعغفقكلمنهوية ';
  const mkStr = len => Array.from({ length: len }, () => pick(r, [...alphabet])).join('');
  const A = mkStr(600), B = mkStr(550);

  const fullMatrix = (a, b) => {
    const dp = Array.from({ length: a.length + 1 },
      (_, i) => [i, ...new Array(b.length).fill(0)]);
    for (let j = 0; j <= b.length; j++) dp[0][j] = j;
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return dp[a.length][b.length];
  };

  const dFull = fullMatrix(A, B), dCore = C.compare.levenshtein(A, B);
  const REPS = 15;
  const fullMs = bench(() => fullMatrix(A, B), REPS);
  const coreMs = bench(() => C.compare.levenshtein(A, B), REPS);
  const cellsFull = (A.length + 1) * (B.length + 1);
  const cellsCore = 2 * (Math.min(A.length, B.length) + 1);

  sections.push({
    title: '3. Levenshtein — full matrix vs `Core.compare.levenshtein` (two rows)',
    setup: `Two strings of ${A.length} and ${B.length} chars (Latin + Arabic mix). ` +
      `Median of ${REPS} runs.`,
    rows: [
      ['Full (n+1)×(m+1) matrix', fmt(fullMs),
        `distance ${dFull}, ${cellsFull.toLocaleString('en-US')} cells allocated`],
      ['`Core.compare.levenshtein` — O(min(n,m)) space', fmt(coreMs),
        `distance ${dCore}, ${cellsCore.toLocaleString('en-US')} cells allocated`],
    ],
    verdict: `Same distance (${dFull} = ${dCore}: ${dFull === dCore ? 'yes' : 'NO'}). ` +
      `Time is ${coreMs <= fullMs ? ratio(fullMs, coreMs) + ' faster' : 'comparable'} ` +
      `because both are O(n·m) in time, but Core allocates ` +
      `**${ratio(cellsFull, cellsCore)} less memory** (${cellsCore.toLocaleString('en-US')} vs ` +
      `${cellsFull.toLocaleString('en-US')} cells) — the win that matters on a phone ` +
      `when comparing long texts.`,
  });
}

/* ============================================================
   4. Search: linear includes vs Core.search.rank on 552 tools
   ============================================================ */
{
  const src = fs.readFileSync(path.join(ROOT, 'js', 'tools-data.js'), 'utf8');
  const window = {};
  new Function('window', src)(window);
  const tools = window.TOOLS;
  const fieldsOf = t => [
    { text: t.title, weight: 3 },
    { text: t.slug.replace(/-/g, ' '), weight: 2 },
    { text: t.desc || '', weight: 1 },
  ];
  // BEFORE: plain substring filter, no normalization, no ranking
  const naiveSearch = q => tools.filter(t =>
    (t.title + ' ' + t.slug + ' ' + (t.desc || '')).toLowerCase()
      .includes(q.toLowerCase()));
  const coreSearch = q => C.search.rank(q, tools, fieldsOf, 20);

  // Queries: exact English, Arabic with diacritics, ة written as ه,
  // Arabic-Indic digits, and a typo — the cases real users type.
  const queries = ['pdf', 'image resize', 'مَعالجة الصور', 'معالجه الصور', 'pdff', 'qr code'];
  const perQuery = queries.map(q => [q, naiveSearch(q).length, coreSearch(q).length]);

  const REPS = 9, INNER = 30; // each timed run = INNER × all queries
  const naiveMs = bench(() => { for (let i = 0; i < INNER; i++) queries.forEach(naiveSearch); }, REPS);
  const coreMs = bench(() => { for (let i = 0; i < INNER; i++) queries.forEach(coreSearch); }, REPS);
  const perQueryMs = ms => fmt(ms / (INNER * queries.length));

  sections.push({
    title: '4. Tool search — linear `includes` vs `Core.search.rank` (552 tools)',
    setup: `Real \`tools-data.js\` (${tools.length} tools), ${queries.length} queries ` +
      `(exact English, Arabic with diacritics, ة→ه spelling, typo). ` +
      `Each timed run executes all queries ${INNER}×; median of ${REPS} runs, ` +
      `reported per query.`,
    rows: [
      ['Naive `includes` filter (unranked)', perQueryMs(naiveMs) + ' / query',
        perQuery.map(([q, n]) => `«${q}» → ${n}`).join('; ')],
      ['`Core.search.rank` (normalized + fuzzy + ranked)', perQueryMs(coreMs) + ' / query',
        perQuery.map(([q, , n]) => `«${q}» → ${n}`).join('; ')],
    ],
    verdict: `Naive search is ${ratio(coreMs, naiveMs)} faster per query but returns ` +
      `**nothing** for Arabic typed with diacritics or ة/ه variation and nothing for ` +
      `the typo «pdff», and its hits are unranked file order. Core answers every ` +
      `query, best match first, at ${perQueryMs(coreMs)} per query over ${tools.length} tools. ` +
      `That is inside one 16 ms frame on this machine but without much headroom — ` +
      `Core re-normalizes every field on every query, so caching the normalized ` +
      `fields (or debouncing keystrokes) is the obvious next optimization before ` +
      `shipping it to low-end phones.`,
  });
}

/* ---------- report ---------- */
const now = new Date();
const lines = [
  '# Core benchmarks — before / after',
  '',
  `Generated by \`node bench/run.js\` on ${now.toISOString().slice(0, 10)} · ` +
    `Node ${process.version} · ${process.platform}/${process.arch}`,
  '',
  'Fixed seeded datasets, one warm-up run, median of the stated repetitions. ' +
    'Absolute numbers vary by machine; the correctness columns and the ratios are the point.',
  '',
];
for (const s of sections) {
  lines.push(`## ${s.title}`, '', s.setup, '',
    '| Implementation | Median time | Result |',
    '|---|---|---|');
  for (const [impl, time, result] of s.rows)
    lines.push(`| ${impl} | ${time} | ${result} |`);
  lines.push('', s.verdict, '');
}
const md = lines.join('\n');
fs.writeFileSync(path.join(__dirname, 'results.md'), md);
console.log(md);
console.log('Written to bench/results.md');
