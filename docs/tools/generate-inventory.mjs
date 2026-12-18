// Generates docs/tools/tool-inventory.md from js/tools-data.js (single source of truth).
// Usage: node docs/tools/generate-inventory.mjs   (run from repo root)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const src = readFileSync(join(root, 'js/tools-data.js'), 'utf8');
const window = {};
new Function('window', src)(window);
const tools = window.TOOLS;
if (!Array.isArray(tools) || !tools.length) throw new Error('TOOLS not found in js/tools-data.js');

const countBy = key => {
  const m = new Map();
  for (const t of tools) m.set(t[key], (m.get(t[key]) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
};
const cats = countBy('cat'), kinds = countBy('kind');
const dupes = tools.length - new Set(tools.map(t => t.slug)).size;
const esc = s => String(s ?? '').replace(/\|/g, '\\|');

let out = `# جرد الأدوات (Tool Inventory)

> مولّد آليًا من \`js/tools-data.js\` بواسطة \`node docs/tools/generate-inventory.mjs\` — لا تحرّره يدويًا.
> آخر توليد: ${new Date().toISOString().slice(0, 10)} · الإجمالي: **${tools.length} أداة** · slugs مكررة: ${dupes}

كل أداة سجلّ \`{slug, title, cat, kind, desc}\`: \`cat\` هو التصنيف المعروض للمستخدم (12 تصنيفًا)،
و\`kind\` هو نوع المعالجة الذي يوجّه \`js/app.js\` إلى \`ENGINES[kind]\` في ملفات \`js/engines-*.js\` (14 نوعًا).
لاحظ أن \`desc\` حاليًا وصف عام واحد لكل تصنيف (12 قيمة مميزة فقط لـ${tools.length} أداة)، وليس وصفًا خاصًا بكل أداة.

## ملخص عددي — حسب التصنيف (cat)

| التصنيف | العدد | النسبة |
|---|---:|---:|
${cats.map(([c, n]) => `| ${c} | ${n} | ${(100 * n / tools.length).toFixed(1)}% |`).join('\n')}
| **الإجمالي** | **${tools.length}** | **100%** |

## ملخص عددي — حسب نوع المعالجة (kind)

| النوع (kind) | العدد | ملف المحرك |
|---|---:|---|
${kinds.map(([k, n]) => `| ${k} | ${n} | ${{
  image: 'engines-image.js', social: 'engines-image.js', dev: 'engines-dev.js',
  calc: 'engines-calc.js', unit: 'engines-calc.js', timer: 'engines-calc.js',
  text: 'engines-text.js', pdf: 'engines-pdf.js', media: 'engines-media.js',
  design: 'engines-design.js', privacy: 'engines-misc.js', business: 'engines-misc.js',
  data: 'engines-data.js', file: 'engines-file.js'
}[k] || '—'} |`).join('\n')}

## الجدول الكامل (${tools.length} أداة، بترتيب المصدر)

| # | slug | الاسم (title) | التصنيف (cat) | النوع (kind) |
|---:|---|---|---|---|
${tools.map((t, i) => `| ${i + 1} | \`${esc(t.slug)}\` | ${esc(t.title)} | ${esc(t.cat)} | ${esc(t.kind)} |`).join('\n')}
`;
writeFileSync(join(root, 'docs/tools/tool-inventory.md'), out);
console.log(`tool-inventory.md: ${tools.length} tools, ${cats.length} cats, ${kinds.length} kinds, dupes=${dupes}`);
