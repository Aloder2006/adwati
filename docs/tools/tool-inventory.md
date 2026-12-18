# جرد الأدوات (Tool Inventory)

> مولّد آليًا من `js/tools-data.js` بواسطة `node docs/tools/generate-inventory.mjs` — لا تحرّره يدويًا.
> آخر توليد: 2026-12-18 · الإجمالي: **552 أداة** · slugs مكررة: 0

كل أداة سجلّ `{slug, title, cat, kind, desc}`: `cat` هو التصنيف المعروض للمستخدم (12 تصنيفًا)،
و`kind` هو نوع المعالجة الذي يوجّه `js/app.js` إلى `ENGINES[kind]` في ملفات `js/engines-*.js` (14 نوعًا).
لاحظ أن `desc` حاليًا وصف عام واحد لكل تصنيف (12 قيمة مميزة فقط لـ552 أداة)، وليس وصفًا خاصًا بكل أداة.

## ملخص عددي — حسب التصنيف (cat)

| التصنيف | العدد | النسبة |
|---|---:|---:|
| Developer | 109 | 19.7% |
| Images | 101 | 18.3% |
| Utilities | 81 | 14.7% |
| PDF | 61 | 11.1% |
| Text | 50 | 9.1% |
| Data | 38 | 6.9% |
| Media | 35 | 6.3% |
| Design | 21 | 3.8% |
| Business | 20 | 3.6% |
| Social | 16 | 2.9% |
| Files | 12 | 2.2% |
| Privacy & Security | 8 | 1.4% |
| **الإجمالي** | **552** | **100%** |

## ملخص عددي — حسب نوع المعالجة (kind)

| النوع (kind) | العدد | ملف المحرك |
|---|---:|---|
| dev | 92 | engines-dev.js |
| image | 92 | engines-image.js |
| calc | 81 | engines-calc.js |
| text | 68 | engines-text.js |
| pdf | 63 | engines-pdf.js |
| media | 37 | engines-media.js |
| design | 29 | engines-design.js |
| privacy | 22 | engines-misc.js |
| data | 19 | engines-data.js |
| file | 13 | engines-file.js |
| social | 11 | engines-image.js |
| business | 10 | engines-misc.js |
| unit | 8 | engines-calc.js |
| timer | 7 | engines-calc.js |

## الجدول الكامل (552 أداة، بترتيب المصدر)

| # | slug | الاسم (title) | التصنيف (cat) | النوع (kind) |
|---:|---|---|---|---|
| 1 | `image-border` | Add Border & Frame | Images | image |
| 2 | `add-caption` | Add Caption to Image | Images | image |
| 3 | `add-text-to-image` | Add Text to Image | Images | image |
| 4 | `app-icon-generator` | App Icon Generator | Images | image |
| 5 | `avif-to-jpg` | AVIF to JPG | Images | image |
| 6 | `avif-to-png` | AVIF to PNG | Images | image |
| 7 | `background-generator` | Background Generator | Images | design |
| 8 | `batch-compress` | Batch Compressor | Images | image |
| 9 | `batch-convert` | Batch Converter | Images | image |
| 10 | `batch-crop` | Batch Crop to Ratio | Images | image |
| 11 | `batch-images` | Batch Image Processor | Images | image |
| 12 | `batch-resize` | Batch Resize | Images | image |
| 13 | `batch-rotate` | Batch Rotate | Images | image |
| 14 | `threshold-image` | Black & White Threshold | Images | image |
| 15 | `image-redact` | Blur & Redact | Images | image |
| 16 | `blur-image` | Blur Image | Images | image |
| 17 | `bmp-to-png` | BMP to PNG | Images | image |
| 18 | `browser-mockup` | Browser Mockup | Images | image |
| 19 | `circle-crop` | Circle Crop | Images | image |
| 20 | `image-color-blindness` | Color Blindness Check (Image) | Images | image |
| 21 | `color-blindness-simulator` | Color Blindness Simulator | Images | design |
| 22 | `color-extractor` | Color Extractor | Images | image |
| 23 | `colorize-image` | Colorize Image | Images | image |
| 24 | `contact-sheet` | Contact Sheet | Images | image |
| 25 | `css-pattern-generator` | CSS Pattern Generator | Images | design |
| 26 | `duotone-generator` | Duotone Effect | Images | design |
| 27 | `edge-detection` | Edge Detection | Images | image |
| 28 | `emboss-image` | Emboss Effect | Images | image |
| 29 | `pdf-images` | Extract PDF Images | Images | pdf |
| 30 | `favicon-generator` | Favicon Generator | Images | image |
| 31 | `film-grain` | Film Grain | Images | image |
| 32 | `gamma-correction` | Gamma Correction | Images | image |
| 33 | `gif-frames` | GIF Frame Extractor | Images | image |
| 34 | `gif-maker` | GIF Maker | Images | image |
| 35 | `gif-to-png` | GIF to PNG | Images | image |
| 36 | `grayscale-image` | Grayscale Image | Images | image |
| 37 | `green-screen-remover` | Green Screen Remover | Images | image |
| 38 | `halftone-generator` | Halftone Generator | Images | design |
| 39 | `heic-to-jpg` | HEIC to JPG | Images | image |
| 40 | `hue-shift` | Hue Shift | Images | image |
| 41 | `image-combine` | Image Combiner | Images | image |
| 42 | `image-compare` | Image Compare | Images | image |
| 43 | `image-compress` | Image Compressor | Images | image |
| 44 | `image-convert` | Image Converter | Images | image |
| 45 | `image-crop` | Image Cropper | Images | image |
| 46 | `image-dimensions` | Image Dimensions | Images | image |
| 47 | `image-effects` | Image Effects | Images | image |
| 48 | `image-filters` | Image Filters | Images | image |
| 49 | `image-flip` | Image Flipper | Images | image |
| 50 | `image-metadata` | Image Metadata | Images | image |
| 51 | `image-optimizer` | Image Optimizer | Images | image |
| 52 | `image-resize` | Image Resizer | Images | image |
| 53 | `image-rotate` | Image Rotator | Images | image |
| 54 | `image-split` | Image Splitter | Images | image |
| 55 | `image-to-ascii` | Image to ASCII Art | Images | image |
| 56 | `image-to-base64` | Image to Base64 | Images | image |
| 57 | `image-to-ico` | Image to ICO | Images | image |
| 58 | `image-viewer` | Image Viewer | Images | image |
| 59 | `image-watermark` | Image Watermark | Images | image |
| 60 | `images-to-pdf` | Images to PDF | Images | pdf |
| 61 | `invert-image` | Invert Colors | Images | image |
| 62 | `jpg-to-png` | JPG to PNG | Images | image |
| 63 | `jpg-to-webp` | JPG to WebP | Images | image |
| 64 | `laptop-mockup` | Laptop Mockup | Images | image |
| 65 | `text-favicon` | Letter / Emoji Favicon | Images | image |
| 66 | `macos-window-frame` | macOS Window Frame | Images | image |
| 67 | `meme-generator` | Meme Generator | Images | image |
| 68 | `mesh-gradient-generator` | Mesh Gradient Generator | Images | design |
| 69 | `noise-texture-generator` | Noise Texture Generator | Images | design |
| 70 | `image-palette` | Palette from Image | Images | image |
| 71 | `pattern-generator` | Pattern Generator | Images | design |
| 72 | `pdf-to-images` | PDF to Images | Images | pdf |
| 73 | `phone-mockup` | Phone Mockup | Images | image |
| 74 | `photo-editor` | Photo Editor | Images | image |
| 75 | `photo-to-sketch` | Photo to Pencil Sketch | Images | image |
| 76 | `image-pixelate` | Pixelate | Images | image |
| 77 | `pixel-art-maker` | Pixelate Image | Images | image |
| 78 | `placeholder-image` | Placeholder Image Generator | Images | design |
| 79 | `png-to-jpg` | PNG to JPG | Images | image |
| 80 | `png-to-webp` | PNG to WebP | Images | image |
| 81 | `posterize-image` | Posterize Image | Images | image |
| 82 | `remove-metadata` | Remove Metadata | Images | image |
| 83 | `remove-background` | Remove Solid Background | Images | image |
| 84 | `image-watermark-remover` | Remove Watermark from Image | Images | image |
| 85 | `remove-white-background` | Remove White Background | Images | image |
| 86 | `image-transform` | Rotate, Flip & Crop (Batch) | Images | image |
| 87 | `rounded-corners` | Rounded Corners | Images | image |
| 88 | `screenshot-studio` | Screenshot Studio | Images | image |
| 89 | `sepia-filter` | Sepia Filter | Images | image |
| 90 | `sharpen-image` | Sharpen Image | Images | image |
| 91 | `signature-extractor` | Signature Extractor | Images | image |
| 92 | `solarize-image` | Solarize | Images | image |
| 93 | `sprite-sheet-generator` | Sprite Sheet Generator | Images | image |
| 94 | `screenshot-stitch-horizontal` | Stitch Images (Side by Side) | Images | image |
| 95 | `screenshot-stitch-vertical` | Stitch Screenshots (Vertical) | Images | image |
| 96 | `svg-to-png` | SVG to PNG | Images | image |
| 97 | `vignette-effect` | Vignette | Images | image |
| 98 | `webcam-photo` | Webcam Photo | Images | image |
| 99 | `webp-to-jpg` | WebP to JPG | Images | image |
| 100 | `webp-to-png` | WebP to PNG | Images | image |
| 101 | `windows-window-frame` | Windows Window Frame | Images | image |
| 102 | `pdf-add-date` | Add Date to PDF | PDF | pdf |
| 103 | `pdf-margins` | Add Margins to PDF | PDF | pdf |
| 104 | `pdf-page-numbers` | Add Page Numbers | PDF | pdf |
| 105 | `pdf-watermark` | Add Watermark | PDF | pdf |
| 106 | `pdf-bates` | Bates Numbering | PDF | pdf |
| 107 | `pdf-change-password` | Change PDF Password | PDF | pdf |
| 108 | `pdf-compare` | Compare PDFs | PDF | pdf |
| 109 | `pdf-compress` | Compress PDF | PDF | pdf |
| 110 | `pdf-crop` | Crop PDF | PDF | pdf |
| 111 | `pdf-delete-pages` | Delete Pages | PDF | pdf |
| 112 | `pdf-duplicate` | Duplicate Pages | PDF | pdf |
| 113 | `xlsx-to-pdf` | Excel to PDF | PDF | pdf |
| 114 | `pdf-extract-odd-even` | Extract Odd or Even Pages | PDF | pdf |
| 115 | `pdf-extract` | Extract Pages | PDF | pdf |
| 116 | `pdf-flatten` | Flatten PDF Form | PDF | pdf |
| 117 | `html-to-pdf` | HTML to PDF | PDF | pdf |
| 118 | `latex-editor` | LaTeX Editor | PDF | dev |
| 119 | `markdown-to-pdf` | Markdown to PDF | PDF | pdf |
| 120 | `pdf-interleave` | Merge Front & Back Scans | PDF | pdf |
| 121 | `pdf-merge` | Merge PDF | PDF | pdf |
| 122 | `pdf-n-up` | N-up PDF (Pages per Sheet) | PDF | pdf |
| 123 | `pdf-organizer` | Page Organizer | PDF | pdf |
| 124 | `pdf-annotate` | PDF Annotator | PDF | pdf |
| 125 | `pdf-attachments` | PDF Attachment Extractor | PDF | pdf |
| 126 | `pdf-booklet` | PDF Booklet Maker | PDF | pdf |
| 127 | `pdf-color-space` | PDF Color Space Inspector | PDF | pdf |
| 128 | `pdf-editor` | PDF Editor | PDF | pdf |
| 129 | `pdf-fonts` | PDF Font Inspector | PDF | pdf |
| 130 | `pdf-header-footer` | PDF Header & Footer | PDF | pdf |
| 131 | `pdf-inspector` | PDF Metadata | PDF | pdf |
| 132 | `pdf-page-counter` | PDF Page Counter | PDF | pdf |
| 133 | `pdf-page-dimensions` | PDF Page Size & Orientation | PDF | pdf |
| 134 | `pdf-presentation` | PDF Presentation Mode | PDF | pdf |
| 135 | `pdf-screenshot` | PDF Screenshot | PDF | pdf |
| 136 | `pdf-size-analyzer` | PDF Size Analyzer | PDF | pdf |
| 137 | `pdf-structure` | PDF Structure Inspector | PDF | pdf |
| 138 | `pdf-studio` | PDF Studio | PDF | pdf |
| 139 | `pdf-to-html` | PDF to HTML | PDF | pdf |
| 140 | `pdf-to-jpg` | PDF to JPG | PDF | pdf |
| 141 | `pdf-to-png` | PDF to PNG | PDF | pdf |
| 142 | `pdf-to-text` | PDF to Text | PDF | pdf |
| 143 | `pdf-to-webp` | PDF to WebP | PDF | pdf |
| 144 | `pdf-version` | PDF Version Checker | PDF | pdf |
| 145 | `pdf-viewer` | PDF Viewer | PDF | pdf |
| 146 | `pdf-word-counter` | PDF Word Counter | PDF | pdf |
| 147 | `pptx-to-pdf` | PowerPoint to PDF | PDF | pdf |
| 148 | `pdf-protect` | Protect PDF | PDF | pdf |
| 149 | `pdf-redact` | Redact PDF (secure) | PDF | pdf |
| 150 | `pdf-delete-blank` | Remove Pages by Range | PDF | pdf |
| 151 | `pdf-remove-metadata` | Remove PDF Metadata | PDF | pdf |
| 152 | `pdf-watermark-remover` | Remove PDF Watermark | PDF | pdf |
| 153 | `pdf-reorder` | Reorder Pages | PDF | pdf |
| 154 | `pdf-resize` | Resize PDF Pages | PDF | pdf |
| 155 | `pdf-restrict` | Restrict PDF Permissions | PDF | pdf |
| 156 | `pdf-reverse` | Reverse Pages | PDF | pdf |
| 157 | `pdf-rotate` | Rotate Pages | PDF | pdf |
| 158 | `pdf-sign` | Sign PDF | PDF | pdf |
| 159 | `pdf-split` | Split PDF | PDF | pdf |
| 160 | `text-to-pdf` | Text to PDF | PDF | pdf |
| 161 | `pdf-unlock` | Unlock PDF | PDF | pdf |
| 162 | `docx-to-pdf` | Word to PDF | PDF | pdf |
| 163 | `csv-merge-columns` | Column Merger | Data | data |
| 164 | `csv-split-column` | Column Splitter | Data | data |
| 165 | `csv-analyzer` | CSV Analyzer | Data | data |
| 166 | `csv-chart` | CSV Charts | Data | data |
| 167 | `csv-cleaner` | CSV Cleaner | Data | data |
| 168 | `csv-delimiter-converter` | CSV Delimiter Converter | Data | data |
| 169 | `csv-formatter` | CSV Formatter | Data | data |
| 170 | `csv-studio` | CSV Studio | Data | data |
| 171 | `csv-to-json` | CSV to JSON | Data | data |
| 172 | `csv-to-sql` | CSV to SQL INSERT | Data | data |
| 173 | `csv-to-tsv` | CSV to TSV | Data | data |
| 174 | `csv-validator` | CSV Validator | Data | data |
| 175 | `csv-duplicates` | Duplicate Row Finder | Data | data |
| 176 | `json-diff` | JSON Diff | Data | dev |
| 177 | `json-escape` | JSON Escape | Data | dev |
| 178 | `json-flatten` | JSON Flatten | Data | dev |
| 179 | `json-formatter` | JSON Formatter | Data | dev |
| 180 | `json-minifier` | JSON Minifier | Data | dev |
| 181 | `json-schema` | JSON Schema Generator | Data | dev |
| 182 | `json-sort-keys` | JSON Sort Keys | Data | dev |
| 183 | `json-studio` | JSON Studio | Data | dev |
| 184 | `json-to-csv` | JSON to CSV | Data | data |
| 185 | `json-to-sql` | JSON to SQL INSERT | Data | dev |
| 186 | `json-to-typescript` | JSON to TypeScript | Data | dev |
| 187 | `json-unescape` | JSON Unescape | Data | dev |
| 188 | `json-unflatten` | JSON Unflatten | Data | dev |
| 189 | `json-validator` | JSON Validator | Data | dev |
| 190 | `json-viewer` | JSON Viewer | Data | dev |
| 191 | `json-path` | JSONPath Tester | Data | dev |
| 192 | `csv-missing` | Missing Value Analyzer | Data | data |
| 193 | `mock-csv` | Mock CSV Generator | Data | data |
| 194 | `mock-data-generator` | Mock Data Generator | Data | data |
| 195 | `percentile-calculator` | Percentile Calculator | Data | calc |
| 196 | `csv-sort-filter` | Sort & Filter Data | Data | data |
| 197 | `standard-deviation` | Standard Deviation Calculator | Data | calc |
| 198 | `statistics-calculator` | Statistics Calculator | Data | calc |
| 199 | `tsv-to-csv` | TSV to CSV | Data | data |
| 200 | `yaml-json` | YAML ⇄ JSON | Data | dev |
| 201 | `totp-generator` | 2FA Code Generator (TOTP) | Developer | privacy |
| 202 | `grid-calculator` | 8px Grid Calculator | Developer | calc |
| 203 | `ascii-table` | ASCII Table | Developer | dev |
| 204 | `axios-generator` | Axios Code Generator | Developer | dev |
| 205 | `base32-encoder` | Base32 Encode / Decode | Developer | dev |
| 206 | `base64-decode` | Base64 Decoder | Developer | dev |
| 207 | `base64` | Base64 Encoder | Developer | dev |
| 208 | `browser-info` | Browser Info | Developer | dev |
| 209 | `camel-case` | camelCase | Developer | text |
| 210 | `chmod-calculator` | chmod Calculator | Developer | dev |
| 211 | `code-to-image` | Code to Image | Developer | design |
| 212 | `color-tools` | Color Picker | Developer | design |
| 213 | `constant-case` | CONSTANT_CASE | Developer | text |
| 214 | `contrast-checker` | Contrast Checker | Developer | design |
| 215 | `conventional-commit` | Conventional Commit Builder | Developer | dev |
| 216 | `cron-helper` | Cron Expression Helper | Developer | dev |
| 217 | `clamp-generator` | CSS clamp() Generator | Developer | design |
| 218 | `css-formatter` | CSS Formatter | Developer | dev |
| 219 | `css-minifier` | CSS Minifier | Developer | dev |
| 220 | `css-playground` | CSS Playground | Developer | dev |
| 221 | `curl-converter` | cURL Converter | Developer | dev |
| 222 | `curl-generator` | cURL Generator | Developer | dev |
| 223 | `diff-checker` | Diff Checker | Developer | dev |
| 224 | `dot-case` | dot.case | Developer | text |
| 225 | `fetch-generator` | fetch() Code Generator | Developer | dev |
| 226 | `file-hash` | File Hash / Checksum | Developer | file |
| 227 | `git-branch-name` | Git Branch Name Generator | Developer | dev |
| 228 | `git-commands` | Git Command Reference | Developer | dev |
| 229 | `github-url-parser` | GitHub URL Parser | Developer | dev |
| 230 | `gitignore-generator` | Gitignore Generator | Developer | dev |
| 231 | `golden-ratio` | Golden Ratio Calculator | Developer | calc |
| 232 | `hash-generator` | Hash Generator | Developer | privacy |
| 233 | `hex-decoder` | Hex Decoder | Developer | dev |
| 234 | `hex-encoder` | Hex Encoder | Developer | dev |
| 235 | `hex-viewer` | Hex Viewer | Developer | file |
| 236 | `html-playground` | HTML / CSS / JS Playground | Developer | dev |
| 237 | `html-decode` | HTML Decoder | Developer | dev |
| 238 | `html-entities` | HTML Encoder | Developer | dev |
| 239 | `html-formatter` | HTML Formatter | Developer | dev |
| 240 | `html-minifier` | HTML Minifier | Developer | dev |
| 241 | `http-client` | HTTP Client | Developer | dev |
| 242 | `http-headers-reference` | HTTP Headers Reference | Developer | dev |
| 243 | `http-status` | HTTP Status Codes | Developer | dev |
| 244 | `httpie-generator` | HTTPie Command Generator | Developer | dev |
| 245 | `ip-converter` | IP Address Converter | Developer | dev |
| 246 | `ip-range-to-cidr` | IP Range to CIDR | Developer | dev |
| 247 | `ipv6-calculator` | IPv6 Calculator | Developer | dev |
| 248 | `javascript-playground` | JavaScript Playground | Developer | dev |
| 249 | `jwt-decoder` | JWT Decoder | Developer | dev |
| 250 | `jwt-generator` | JWT Generator / Signer | Developer | privacy |
| 251 | `kebab-case` | kebab-case | Developer | text |
| 252 | `key-pair-generator` | Key Pair Generator | Developer | privacy |
| 253 | `keyboard-tester` | Keyboard Inspector | Developer | dev |
| 254 | `lowercase` | lowercase | Developer | text |
| 255 | `mime-lookup` | MIME Type Lookup | Developer | dev |
| 256 | `mock-json` | Mock JSON Generator | Developer | dev |
| 257 | `morse-code` | Morse Code Translator | Developer | text |
| 258 | `nanoid-generator` | Nano ID Generator | Developer | dev |
| 259 | `number-base-converter` | Number Base Converter | Developer | dev |
| 260 | `og-image-maker` | Open Graph Image (1200×630) | Developer | social |
| 261 | `pascal-case` | PascalCase | Developer | text |
| 262 | `path-case` | path/case | Developer | text |
| 263 | `px-to-rem` | px ⇄ rem / em Converter | Developer | calc |
| 264 | `query-string-builder` | Query String Builder | Developer | dev |
| 265 | `query-string-parser` | Query String Parser | Developer | dev |
| 266 | `random-string` | Random String Generator | Developer | calc |
| 267 | `regex-escape` | Regex Escape | Developer | dev |
| 268 | `regex-match-extractor` | Regex Match Extractor | Developer | dev |
| 269 | `regex-library` | Regex Patterns | Developer | dev |
| 270 | `regex-splitter` | Regex Splitter | Developer | dev |
| 271 | `regex-tester` | Regex Tester | Developer | dev |
| 272 | `rot13` | ROT13 | Developer | text |
| 273 | `rsa-key-generator` | RSA Key Generator | Developer | privacy |
| 274 | `secret-generator` | Secret Key Generator | Developer | privacy |
| 275 | `semver-calculator` | SemVer Calculator | Developer | dev |
| 276 | `semver-parser` | SemVer Parser | Developer | dev |
| 277 | `sentence-case` | Sentence case | Developer | text |
| 278 | `slug-generator` | Slug Generator | Developer | text |
| 279 | `snake-case` | snake_case | Developer | text |
| 280 | `sql-formatter` | SQL Formatter | Developer | dev |
| 281 | `sql-in-clause` | SQL IN Clause Generator | Developer | dev |
| 282 | `sql-insert-generator` | SQL INSERT Generator | Developer | dev |
| 283 | `sql-minifier` | SQL Minifier | Developer | dev |
| 284 | `ssh-key-generator` | SSH Key Generator | Developer | privacy |
| 285 | `subnet-calculator` | Subnet / CIDR Calculator | Developer | dev |
| 286 | `cidr-splitter` | Subnet Splitter | Developer | dev |
| 287 | `ascii-converter` | Text ⇄ ASCII Codes | Developer | dev |
| 288 | `binary-converter` | Text ⇄ Binary | Developer | dev |
| 289 | `octal-converter` | Text ⇄ Octal | Developer | dev |
| 290 | `code-point-converter` | Text ⇄ Unicode Code Points | Developer | dev |
| 291 | `timestamp-converter` | Timestamp Converter | Developer | calc |
| 292 | `title-case` | Title Case | Developer | text |
| 293 | `unicode-inspector` | Unicode Character Inspector | Developer | dev |
| 294 | `unicode-converter` | Unicode Escape Converter | Developer | dev |
| 295 | `unix-timestamp` | Unix Timestamp | Developer | calc |
| 296 | `uppercase` | UPPERCASE | Developer | text |
| 297 | `url-cleaner` | URL Cleaner | Developer | dev |
| 298 | `url-decoder` | URL Decoder | Developer | dev |
| 299 | `url-encoder` | URL Encoder | Developer | dev |
| 300 | `url-parser` | URL Parser | Developer | dev |
| 301 | `user-agent` | User-Agent Inspector | Developer | dev |
| 302 | `utm-cleaner` | UTM Cleaner | Developer | dev |
| 303 | `utm-builder` | UTM Link Builder | Developer | dev |
| 304 | `uuid-generator` | UUID Generator | Developer | dev |
| 305 | `viewport-calculator` | Viewport Unit Calculator | Developer | calc |
| 306 | `whitespace-visualizer` | Whitespace Visualizer | Developer | text |
| 307 | `xml-formatter` | XML Formatter | Developer | dev |
| 308 | `xml-validator` | XML Validator | Developer | dev |
| 309 | `yaml-formatter` | YAML Formatter | Developer | dev |
| 310 | `bold-text-generator` | Bold Text Generator | Text | text |
| 311 | `bubble-text` | Bubble Text | Text | text |
| 312 | `case-converter` | Case Converter | Text | text |
| 313 | `character-counter` | Character Counter | Text | text |
| 314 | `cursive-text-generator` | Cursive Text Generator | Text | text |
| 315 | `decrypt-text` | Decrypt Text | Text | privacy |
| 316 | `duplicate-word-finder` | Duplicate Word Finder | Text | text |
| 317 | `encrypt-text` | Encrypt Text | Text | privacy |
| 318 | `extract-emails` | Extract Emails | Text | text |
| 319 | `extract-hashtags` | Extract Hashtags | Text | text |
| 320 | `extract-mentions` | Extract Mentions | Text | text |
| 321 | `extract-numbers` | Extract Numbers | Text | text |
| 322 | `extract-phone-numbers` | Extract Phone Numbers | Text | text |
| 323 | `extract-urls` | Extract URLs | Text | text |
| 324 | `fancy-text-generator` | Fancy Text Generator | Text | text |
| 325 | `fancy-to-plain-text` | Fancy Text to Plain Text | Text | text |
| 326 | `find-replace` | Find & Replace | Text | text |
| 327 | `html-to-markdown` | HTML to Markdown | Text | text |
| 328 | `italic-text-generator` | Italic Text Generator | Text | text |
| 329 | `line-counter` | Line Counter | Text | text |
| 330 | `line-numbers` | Line Numbers | Text | text |
| 331 | `lorem-ipsum` | Lorem Ipsum | Text | text |
| 332 | `markdown-diff` | Markdown Diff | Text | text |
| 333 | `markdown-editor` | Markdown Editor | Text | text |
| 334 | `markdown-formatter` | Markdown Formatter | Text | text |
| 335 | `markdown-link-extractor` | Markdown Link Extractor | Text | text |
| 336 | `markdown-preview` | Markdown Preview | Text | text |
| 337 | `markdown-to-html` | Markdown to HTML | Text | text |
| 338 | `markdown-toc` | Markdown TOC Generator | Text | text |
| 339 | `paragraph-counter` | Paragraph Counter | Text | text |
| 340 | `reading-time` | Reading Time | Text | text |
| 341 | `remove-duplicate-lines` | Remove Duplicate Lines | Text | text |
| 342 | `remove-empty-lines` | Remove Empty Lines | Text | text |
| 343 | `remove-extra-spaces` | Remove Extra Spaces | Text | text |
| 344 | `repeated-phrase-finder` | Repeated Phrase Finder | Text | text |
| 345 | `reverse-lines` | Reverse Lines | Text | text |
| 346 | `sentence-counter` | Sentence Counter | Text | text |
| 347 | `shuffle-lines` | Shuffle Lines | Text | text |
| 348 | `small-caps-text` | Small Caps Text | Text | text |
| 349 | `smart-quotes` | Smart Quotes to Straight | Text | text |
| 350 | `sort-lines` | Sort Lines | Text | text |
| 351 | `strikethrough-text` | Strikethrough Text | Text | text |
| 352 | `strip-html-tags` | Strip HTML Tags | Text | text |
| 353 | `text-analyzer` | Text Analyzer | Text | text |
| 354 | `text-cleaner` | Text Cleaner | Text | text |
| 355 | `text-diff` | Text Diff | Text | text |
| 356 | `text-redactor` | Text Redactor | Text | text |
| 357 | `trim-whitespace` | Trim Whitespace | Text | text |
| 358 | `upside-down-text` | Upside Down Text | Text | text |
| 359 | `word-counter` | Word Counter | Text | text |
| 360 | `aspect-ratio` | Aspect Ratio Calculator | Design | calc |
| 361 | `border-radius` | Border Radius | Design | design |
| 362 | `css-blob-generator` | CSS Blob Generator | Design | design |
| 363 | `css-button-generator` | CSS Button Generator | Design | design |
| 364 | `css-noise-generator` | CSS Noise Generator | Design | design |
| 365 | `dpi-calculator` | DPI & Print Size | Design | calc |
| 366 | `font-pairing` | Font Pairing | Design | design |
| 367 | `font-inspector` | Font Preview | Design | file |
| 368 | `glassmorphism-generator` | Glassmorphism Generator | Design | design |
| 369 | `gradient-generator` | Gradient Generator | Design | design |
| 370 | `neo-brutalism-generator` | Neo-Brutalism Generator | Design | design |
| 371 | `neumorphism-generator` | Neumorphism Generator | Design | design |
| 372 | `palette-generator` | Palette Generator | Design | design |
| 373 | `responsive-font-calculator` | Responsive Font Calculator | Design | calc |
| 374 | `css-shadow` | Shadow Generator | Design | design |
| 375 | `spacing-calculator` | Spacing Calculator | Design | calc |
| 376 | `svg-inspector` | SVG Inspector | Design | design |
| 377 | `svg-optimizer` | SVG Optimizer | Design | design |
| 378 | `svg-tools` | SVG Viewer | Design | design |
| 379 | `text-shadow-generator` | Text Shadow Generator | Design | design |
| 380 | `type-scale` | Type Scale | Design | design |
| 381 | `zip-browser` | Archive Browser | Files | file |
| 382 | `batch-rename` | Batch Rename | Files | file |
| 383 | `decrypt-file` | Decrypt File | Files | privacy |
| 384 | `duplicate-files` | Duplicate File Finder | Files | file |
| 385 | `encrypt-file` | Encrypt File | Files | privacy |
| 386 | `file-compare` | File Compare | Files | file |
| 387 | `file-inspector` | File Inspector | Files | file |
| 388 | `file-size-analyzer` | File Size Analyzer | Files | file |
| 389 | `file-type-detector` | File Type Detector | Files | file |
| 390 | `folder-inspector` | Folder Overview | Files | file |
| 391 | `zip-create` | ZIP Creator | Files | file |
| 392 | `zip-tool` | ZIP Extractor | Files | file |
| 393 | `add-days` | Add / Subtract Days | Utilities | calc |
| 394 | `age-calculator` | Age Calculator | Utilities | calc |
| 395 | `amount-in-words` | Amount in Words (Cheque Writer) | Utilities | calc |
| 396 | `area-converter` | Area Converter | Utilities | unit |
| 397 | `average-calculator` | Average Calculator | Utilities | calc |
| 398 | `barcode-generator` | Barcode Generator | Utilities | privacy |
| 399 | `bmi-calculator` | BMI Calculator | Utilities | calc |
| 400 | `bytes-converter` | Bytes Converter | Utilities | unit |
| 401 | `cagr-calculator` | CAGR Calculator | Utilities | calc |
| 402 | `calorie-calculator` | Calorie Calculator (TDEE) | Utilities | calc |
| 403 | `compound-interest` | Compound Interest | Utilities | calc |
| 404 | `vcard-qr` | Contact QR Code (vCard) | Utilities | privacy |
| 405 | `countdown-timer` | Countdown | Utilities | timer |
| 406 | `timer` | Countdown Timer | Utilities | timer |
| 407 | `date-difference` | Date Difference | Utilities | calc |
| 408 | `dice-roller` | Dice Roller & Coin Flip | Utilities | timer |
| 409 | `discount-calculator` | Discount Calculator | Utilities | calc |
| 410 | `duration-calculator` | Duration Calculator | Utilities | calc |
| 411 | `ean-barcode` | EAN-13 Barcode | Utilities | privacy |
| 412 | `electricity-cost-calculator` | Electricity Cost Calculator | Utilities | calc |
| 413 | `emi-calculator` | EMI Calculator | Utilities | calc |
| 414 | `exponent-calculator` | Exponent & Root Calculator | Utilities | calc |
| 415 | `factorial-calculator` | Factorial Calculator | Utilities | calc |
| 416 | `fraction-calculator` | Fraction Calculator | Utilities | calc |
| 417 | `freelance-rate-calculator` | Freelance Rate Calculator | Utilities | calc |
| 418 | `fuel-cost-calculator` | Fuel Cost Calculator | Utilities | calc |
| 419 | `gcd-lcm` | GCD & LCM Calculator | Utilities | calc |
| 420 | `salary-calculator` | Hourly ↔ Annual Salary | Utilities | calc |
| 421 | `inflation-calculator` | Inflation Calculator | Utilities | calc |
| 422 | `iso-8601-formatter` | ISO 8601 Formatter | Utilities | dev |
| 423 | `length-converter` | Length Converter | Utilities | unit |
| 424 | `loan-calculator` | Loan Calculator | Utilities | calc |
| 425 | `logarithm-calculator` | Logarithm Calculator | Utilities | calc |
| 426 | `metronome` | Metronome | Utilities | timer |
| 427 | `modulo-calculator` | Modulo Calculator | Utilities | calc |
| 428 | `mortgage-calculator` | Mortgage Calculator | Utilities | calc |
| 429 | `number-to-words` | Number to Words | Utilities | calc |
| 430 | `percentage-calculator` | Percentage Calculator | Utilities | calc |
| 431 | `percentage-change` | Percentage Change | Utilities | calc |
| 432 | `pomodoro-timer` | Pomodoro Timer | Utilities | timer |
| 433 | `prime-checker` | Prime Number Checker | Utilities | calc |
| 434 | `proportion-calculator` | Proportion Calculator | Utilities | calc |
| 435 | `qr-generator` | QR Code Generator | Utilities | privacy |
| 436 | `qr-scanner` | QR Code Scanner | Utilities | privacy |
| 437 | `quadratic-solver` | Quadratic Equation Solver | Utilities | calc |
| 438 | `random-color` | Random Color Generator | Utilities | calc |
| 439 | `random-name` | Random Name Generator | Utilities | calc |
| 440 | `random-number` | Random Number Generator | Utilities | calc |
| 441 | `random-picker` | Random Picker | Utilities | calc |
| 442 | `ratio-calculator` | Ratio Calculator | Utilities | calc |
| 443 | `relative-time` | Relative Time | Utilities | calc |
| 444 | `resolution-calculator` | Resolution Calculator | Utilities | calc |
| 445 | `roi-calculator` | ROI Calculator | Utilities | calc |
| 446 | `roman-numerals` | Roman Numeral Converter | Utilities | calc |
| 447 | `rule-of-72` | Rule of 72 | Utilities | calc |
| 448 | `pace-calculator` | Running Pace Calculator | Utilities | calc |
| 449 | `savings-goal` | Savings Goal Calculator | Utilities | calc |
| 450 | `scientific-calculator` | Scientific Calculator | Utilities | calc |
| 451 | `scientific-calculator-pro` | Scientific Calculator Pro | Utilities | calc |
| 452 | `simple-interest` | Simple Interest | Utilities | calc |
| 453 | `sip-calculator` | SIP Calculator | Utilities | calc |
| 454 | `speed-converter` | Speed Converter | Utilities | unit |
| 455 | `split-bill` | Split Bill Calculator | Utilities | calc |
| 456 | `stopwatch` | Stopwatch | Utilities | timer |
| 457 | `temperature-converter` | Temperature Converter | Utilities | unit |
| 458 | `time-calculator` | Time Calculator | Utilities | calc |
| 459 | `timezone-converter` | Time Zone Converter | Utilities | calc |
| 460 | `tip-calculator` | Tip Calculator | Utilities | calc |
| 461 | `tone-generator` | Tone Generator | Utilities | media |
| 462 | `unit-converter` | Unit Converter | Utilities | unit |
| 463 | `unit-price` | Unit Price Comparison | Utilities | calc |
| 464 | `upc-barcode` | UPC-A Barcode | Utilities | privacy |
| 465 | `vat-calculator` | VAT / GST / Sales Tax | Utilities | calc |
| 466 | `volume-converter` | Volume Converter | Utilities | unit |
| 467 | `week-number` | Week Number | Utilities | calc |
| 468 | `weight-converter` | Weight Converter | Utilities | unit |
| 469 | `weighted-average` | Weighted Average | Utilities | calc |
| 470 | `noise-generator` | White / Pink / Brown Noise | Utilities | media |
| 471 | `wifi-qr` | Wi-Fi QR Code | Utilities | privacy |
| 472 | `working-days` | Working Days Calculator | Utilities | calc |
| 473 | `world-clock` | World Clock | Utilities | timer |
| 474 | `break-even-calculator` | Break-even Calculator | Business | calc |
| 475 | `commission-calculator` | Commission Calculator | Business | calc |
| 476 | `conversion-rate` | Conversion Rate Calculator | Business | calc |
| 477 | `cpc-calculator` | CPC Calculator | Business | calc |
| 478 | `cpm-calculator` | CPM Calculator | Business | calc |
| 479 | `credit-note` | Credit Note | Business | business |
| 480 | `ctr-calculator` | CTR Calculator | Business | calc |
| 481 | `expense-report` | Expense Report | Business | business |
| 482 | `invoice-generator` | Invoice Generator | Business | business |
| 483 | `markup-calculator` | Markup Calculator | Business | calc |
| 484 | `packing-slip` | Packing Slip | Business | business |
| 485 | `profit-margin` | Profit Margin Calculator | Business | calc |
| 486 | `proforma-invoice` | Proforma Invoice | Business | business |
| 487 | `purchase-order` | Purchase Order Generator | Business | business |
| 488 | `quote-generator` | Quote / Estimate Generator | Business | business |
| 489 | `receipt-generator` | Receipt Generator | Business | business |
| 490 | `revenue-calculator` | Revenue Calculator | Business | calc |
| 491 | `roas-calculator` | ROAS Calculator | Business | calc |
| 492 | `bill-generator` | Simple Bill Generator | Business | business |
| 493 | `invoice-hours` | Timesheet to Invoice | Business | business |
| 494 | `caption-formatter` | Caption Formatter | Social | text |
| 495 | `hashtag-formatter` | Hashtag Formatter | Social | text |
| 496 | `instagram-post-image` | Instagram Post (1080×1080) | Social | social |
| 497 | `instagram-story-image` | Instagram Story (1080×1920) | Social | social |
| 498 | `line-break-formatter` | Line Break Formatter | Social | text |
| 499 | `linkedin-banner-image` | LinkedIn Banner (1584×396) | Social | social |
| 500 | `linkedin-post-image` | LinkedIn Post (1200×627) | Social | social |
| 501 | `profile-picture-maker` | Profile Picture Maker | Social | image |
| 502 | `social-character-counter` | Social Character Counter | Social | text |
| 503 | `social-image-maker` | Social Image Maker | Social | social |
| 504 | `social-image-resizer` | Social Image Resizer | Social | social |
| 505 | `thread-splitter` | Thread Splitter | Social | text |
| 506 | `x-header-image` | X / Twitter Header (1500×500) | Social | social |
| 507 | `x-post-image` | X / Twitter Post Image (1600×900) | Social | social |
| 508 | `youtube-banner-image` | YouTube Banner (2560×1440) | Social | social |
| 509 | `youtube-thumbnail-image` | YouTube Thumbnail (1280×720) | Social | social |
| 510 | `exif-remover` | EXIF Remover | Privacy & Security | image |
| 511 | `exif-viewer` | EXIF Viewer | Privacy & Security | image |
| 512 | `passphrase-generator` | Passphrase Generator | Privacy & Security | privacy |
| 513 | `password-generator` | Password Generator | Privacy & Security | privacy |
| 514 | `pin-generator` | PIN Generator | Privacy & Security | privacy |
| 515 | `random-base64` | Random Base64 / Key Generator | Privacy & Security | privacy |
| 516 | `random-hex` | Random Hex Generator | Privacy & Security | calc |
| 517 | `jwt-inspect` | Token Inspector | Privacy & Security | dev |
| 518 | `audio-fade` | Audio Fade In / Out | Media | media |
| 519 | `audio-inspector` | Audio Inspector | Media | media |
| 520 | `audio-joiner` | Audio Joiner | Media | media |
| 521 | `audio-spectrogram` | Audio Spectrogram | Media | media |
| 522 | `audio-converter` | Audio to WAV Converter | Media | media |
| 523 | `audio-trimmer` | Audio Trimmer | Media | media |
| 524 | `binaural-beats` | Binaural Beats | Media | media |
| 525 | `audio-speed` | Change Audio Speed | Media | media |
| 526 | `audio-volume` | Change Audio Volume | Media | media |
| 527 | `audio-tempo` | Change Tempo (Keep Pitch) | Media | media |
| 528 | `video-speed` | Change Video Speed | Media | media |
| 529 | `video-compress` | Compress Video | Media | media |
| 530 | `video-crop` | Crop Video | Media | media |
| 531 | `dtmf-generator` | DTMF Tone Generator | Media | media |
| 532 | `extract-audio` | Extract Audio from Video | Media | media |
| 533 | `frequency-sweep` | Frequency Sweep | Media | media |
| 534 | `gif-maker-media` | Images to GIF | Media | media |
| 535 | `normalize-audio` | Normalize Audio | Media | media |
| 536 | `audio-pitch` | Pitch Shifter | Media | media |
| 537 | `mute-video` | Remove Audio from Video | Media | media |
| 538 | `remove-silence` | Remove Silence | Media | media |
| 539 | `video-resize` | Resize Video | Media | media |
| 540 | `reverse-audio` | Reverse Audio | Media | media |
| 541 | `video-rotate` | Rotate / Flip Video | Media | media |
| 542 | `screen-recorder` | Screen Recorder | Media | media |
| 543 | `stereo-to-mono` | Stereo ↔ Mono | Media | media |
| 544 | `video-trim` | Trim Video | Media | media |
| 545 | `video-converter` | Video Converter (WebM / MP4) | Media | media |
| 546 | `video-frames` | Video Frame Extractor | Media | media |
| 547 | `video-inspector` | Video Metadata | Media | media |
| 548 | `video-thumbnails` | Video Thumbnails | Media | media |
| 549 | `video-to-gif` | Video to GIF | Media | media |
| 550 | `voice-recorder` | Voice Recorder | Media | media |
| 551 | `audio-waveform` | Waveform Viewer | Media | media |
| 552 | `webcam-recorder` | Webcam Recorder | Media | media |
