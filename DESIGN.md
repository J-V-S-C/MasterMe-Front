# MasterMe v4 — Locked Design System (`DESIGN.md`)

## 1. User-Locked Design Specification

Locked via interactive multi-axis exploration:

- **Layout:** `instrument` — Braun Hardware Reading Instrument chassis (`60% / 40%` modular reading folio + marginalia grid on desktop, framed crisp reading sheet with 1px `--line` architectural border and calm 2-tier top book instrument bar).
- **Palette:** `washi` — Japanese Archival Washi Light (`#f5efe3` desk, `#fbf9f4` reading folio, `#2541b2` Indigo Ink accent, `#9e3f28` quiet warm rust bookmark accent) with high-contrast Dark Sumi inversion (`#171512` desk, `#221f1a` reading sheet, `#4c6ef5` Indigo accent, `#e88c74` warm terracotta bookmark accent).
- **Typography:** `technical` — Local/system monospace display headings (`--font-display: var(--font-mono)`, `-0.025em` tracking) paired with crisp humanist sans reading prose (`--font-reading: var(--font-ui)`, `1.64` line-height, `68ch` measure) and strict `tabular-nums` monospace folios and metadata. Zero remote Google Fonts or CDN icon fonts.
- **Motion:** `subtle` + **Smooth FLIP & Presence Architecture (`motion/react`):**
  - Layout transitions MUST always be smooth and animated, never abrupt.
  - Shared presets in `frontend/lib/motion/presets.ts`: non-bouncy hardware spring (`LAYOUT_TRANSITION: stiffness 380, damping 36, mass 0.9`), crisp shared `layoutId` tab indicator spring (`TAB_TRANSITION: stiffness 480, damping 40`), and smooth ease-out panels/crossfades (`PANEL_TRANSITION: 200ms`, `CROSSFADE_TRANSITION: 160ms`).
  - Wrapped in `<MotionConfig reducedMotion="user">` so OS `prefers-reduced-motion: reduce` disables animations automatically.
- **Shape & Density:** `architectural` — `4px` technical control radii, `6px` sheet/container radii, flat 1px hairline elevation (`box-shadow: none`).
- **Default Theme:** `light` (when no `localStorage.theme` preference is set; toggles cleanly to high-contrast Dark Sumi).

---

## 2. Locked Color System & Verified Contrast Tokens

All literal color values live exclusively inside `:root` and `[data-theme="dark"]` in `frontend/app/themes.css` (enforced by `bun run validate:palette`). Exactly ONE `--blue` and ONE `--blue-ink` token are declared per theme.

### Light Mode — Washi (`:root`, default)

| Token | Hex | Role | Contrast Verification |
| --- | --- | --- | --- |
| `--bg` | `#f5efe3` | Warm archival washi desk | Base surface |
| `--deep` | `#ece4d3` | Recessed instrument tray & rail | Subtle tonal step on `--bg` |
| `--low` | `#fbf9f4` | Unbleached printed reading folio sheet | Distinct contrast vs `--bg` |
| `--card` | `#f1eadb` | Marginalia & callout surface | Calm companion surface |
| `--high` | `#e4dac6` | Hover / active neutral surface | Subtle tactile state |
| `--text` | `#1f1c18` | Primary sumi-charcoal ink | `16.3:1` on `--low`, `14.8:1` on `--bg` (AAA) |
| `--muted` | `#4f493f` | Secondary prose / captions | `8.5:1` on `--low`, `7.7:1` on `--bg` (AAA) |
| `--dim` | `#655e52` | Quiet metadata & folios | `6.1:1` on `--low`, `5.5:1` on `--bg` (AA+) |
| `--line` | `#7f7668` | Interactive control borders (inputs, textareas, buttons, segmented switches) | `4.1:1` on `--low`, `3.7:1` on `--bg` (`>= 3:1` WCAG 1.4.11) |
| `--line-soft` | `#d6ccba` | Structural hairline dividers | Quiet layout separation |
| `--line-faint` | `#e8e0d1` | Subtle internal rules | Non-interactive hairlines |
| `--blue` | `#2541b2` | Single primary interactive accent (Indigo Ink) | `8.3:1` with `--blue-ink` (AAA) |
| `--blue-ink` | `#ffffff` | Ink on `--blue` surfaces | `8.3:1` on `--blue` (AAA) |
| `--blue-text` | `var(--blue)` | Link & active label ink | `8.0:1` on `--low` (AAA) |
| `--amber` | `#9e3f28` | Editorial kicker, bookmark & caution accent (Warm Rust) | `5.8:1` on `--low` (AA+) |
| `--green` | `#1f6b50` | Saved card / positive confirmation ink | `6.1:1` on `--low` (AA+) |

### Dark Mode — Dark Sumi (`[data-theme="dark"]`)

| Token | Hex | Role | Contrast Verification |
| --- | --- | --- | --- |
| `--bg` | `#171512` | Deep sumi charcoal desk | Base dark surface |
| `--deep` | `#1d1a16` | Recessed dark instrument tray | Tonal step |
| `--low` | `#221f1a` | Elevated dark reading folio sheet | Crisp separation on `--bg` |
| `--card` | `#2a2620` | Marginalia & callout surface | Calm companion surface |
| `--high` | `#353028` | Hover / active neutral surface | Subtle tactile state |
| `--text` | `#f3eee4` | Warm archival light ink | `14.1:1` on `--low`, `15.6:1` on `--bg` (AAA) |
| `--muted` | `#cabfa9` | Secondary prose & captions | `9.6:1` on `--low` (AAA) |
| `--dim` | `#a59984` | Quiet metadata & folios | `6.2:1` on `--low` (AA+) |
| `--line` | `#7a7266` | Interactive control borders | `3.6:1` on `--low`, `4.0:1` on `--bg` (`>= 3:1` WCAG 1.4.11) |
| `--line-soft` | `#3a342c` | Structural hairline dividers | Quiet layout separation |
| `--line-faint` | `#2d2822` | Subtle internal rules | Non-interactive hairlines |
| `--blue` | `#4c6ef5` | Single primary interactive accent | `4.6:1` with `--blue-ink` (AA) |
| `--blue-ink` | `#ffffff` | Ink on `--blue` surfaces | `4.6:1` on `--blue` (AA) |
| `--blue-text` | `#a5b4fc` | High-legibility link & active label ink | `8.9:1` on `--low` (AAA) |
| `--amber` | `#e88c74` | Warm terracotta kicker & caution accent | `7.3:1` on `--low` (AAA) |
| `--green` | `#7dcba4` | Saved card / positive confirmation ink | `9.2:1` on `--low` (AAA) |

---

## 3. Typography System (`technical`, Zero Remote Fonts)

- **`--font-mono` / `--font-display`:** `ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", monospace`
  - Display headings (`H1`, `H2`), page folios (`CH.03 · PAGE 14 / 28`), due counts, kickers, and code blocks with `font-variant-numeric: tabular-nums` and `-0.025em` heading tracking.
- **`--font-ui` / `--font-reading`:** `ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`
  - Book reading prose (`18px–19px` default, `line-height: 1.64`, `max-width: 68ch`), navigation, segmented switches, form controls, and guidance copy (`>= 14px` floor).

---

## 4. Layout, Reader Instrument Ergonomics & Modern Web Patterns

- **Elevation & Shape:** Flat 1px architectural hairlines (`--line` for interactive controls & framed instrument sheets, `--line-soft` for quiet dividers), `4px` / `6px` radii, zero drop shadows, zero gradients, zero glassmorphism.
- **Flush Single-Row Book Instrument Bar + Floating `Aa` Popover (`/study`):**
  - **Primary Bar (pixel-flush with BOTH the main site header above AND the reading sheet below):** `[+] [Book selector ▾] [☰ N]` on the left; `[Text | PDF]` tabs + tactile `Focus` hardware switch (`role="switch"`) + glyph-only `Aa` popover trigger on the right.
  - **Exact Flush Geometry Across Site Header, Sub-Header & Content:** Desktop `.header-content` and `main.page-main` share identical `max-width: 1440px` and `padding-inline: 32px` (`16px` on `<= 850px`). In Active mode, `.shell`, `.instrumentBar`, and the `62% / 38%` Folio + Marginalia spread fill `100%` of `main.page-main` (`bookSheet` and `pdf-book` both fill `100%` of `.folioColumn` with `margin: 0`). In Focus mode, `data-reader-focus="on"` smoothly transitions `.header-content` and `main.page-main` to `max-width: 984px` (`920px` inner width + `64px` padding), keeping the main site header, book bar, Clean Text sheet, and Original PDF viewer pixel-flush on BOTH edges. Line width (`S | M | L`) adjusts only the inner `.prose` reading measure (`52ch / 66ch / 80ch`).
  - **Floating `Aa` Options Popover (`role="dialog"`):** Holds optional ergonomics (`A- / A / A+`, `S / M / L`, and `Delete`) without pushing the book down as a sub-sub-header; closes cleanly on outside click or `Escape`.
- **Smooth FLIP & Presence Layout Motion (`motion/react`):**
  - Every layout change (Focus <-> Active width/grid morph, Clean Text <-> Original PDF crossfade, shared `layoutId` tab indicators, tactile switch thumb, `Aa` popover, TOC/Add-Book drawers, inline paragraph panels, Micro-Check answer reveal, and `/review` card progression) animates via crisp, non-bouncy architectural springs (`stiffness: 380, damping: 36`) inside `<MotionConfig reducedMotion="user">`.
- **Bulletproof PDF Mode Exit (`/study`):**
  - Whenever `isPdf || viewMode === 'pdf'`, the top `Text | PDF` tab switch remains visible.
  - Inside `PdfBookViewer`'s sticky toolbar, a prominent **`← Text`** button sits at the leading edge (label never hidden on mobile), paired with a layered `Escape` shortcut (closes `Aa` popover first, then exits PDF mode).
- **Modern Web Guidance Patterns:** `<meta name="color-scheme" content="light dark">`, native `<details>` / `<summary>` disclosures, CSS scroll-driven reading progress bar with passive fallback, `>= 44px` mobile touch targets, and full `prefers-reduced-motion` support.

---

## 5. Route Blueprints & Pacing Budget

1. **Public Landing (`/`):** `< 3600px` desktop height at `1440px`, `0px` horizontal overflow at `390px`, bilingual `pt-BR` (default) + `en-US`, interactive `instrument` 60/40 Folio & Marginalia specimen (100% local state).
2. **Authentication (`/login`):** Balanced 50/50 split instrument folio: Indigo Ink (`--blue`) left briefing + Washi sheet (`--low`) sign-in card with `--line` borders.
3. **Reflowable Book Reader (`/study`):** Single-row 56px header (`Read` `/study`, `Review` `/review`), flush single-row Book Instrument Bar (`[+]` far-left + selector + chapters; `Text | PDF` + `Focus` switch + `Aa` floating popover), on-demand TOC drawer, and 62/38 Folio + Marginalia spread (with 1-to-1 synced `PdfBookViewer` and immediate Clean Text return).
4. **Long-Term Retention Hub (`/review`):** Full-width flush `1440px` instrument spread matching `/study` — integrated top review strip with tabular metrics (`Active / Due / Reviewed / 14d+`), `62fr` high-focus recall sheet (`<textarea>` + `Reveal` + `<kbd>Space</kbd>` + 4 self-rating keys), and `38fr` sticky Memory Bank panel with inline book selector, structured empty-state CTA to `/study`, and visual-first icon-only card actions.

---

## 6. Visual-First Control Hierarchy, Banned Fabrications & Permanent Negative Rules

### Visual-First Control Hierarchy (Permanent Law)
1. **Visual first:** Prefer crisp monochrome inline icons (`1.8px` stroke), tactile hardware switches (`role="switch"`), hairline underline tabs (`role="tablist"`), and compact glyphs (`Aa`, `«`, `‹`, `›`, `»`, `+`, `×`) over verbose text buttons.
2. **Light 1-word label second:** Only add a single light word (`Text | PDF`, `Focus`, `Explain`, `Card`, `Save`) when an icon alone is not self-evident.
3. **Full explanatory text only when genuinely ambiguous:** Always expose full accessible descriptions via `aria-label` and `title` for keyboard/screen-reader clarity without cluttering the visual canvas.
4. **Zero instructional boilerplate:** Never place standing tutorial banners (e.g., "Click any paragraph to...") above reading prose or subtitles that repeat what the controls already communicate.

### Banned Fabrications & Permanent Negative Rules
- **NEVER fabricate:** user counts, ratings, testimonials, retention/mastery percentages, streaks, hardcoded due counts in the header, partner logos, or human personas/stock avatars.
- **ALWAYS label examples:** Every illustrative or interactive landing specimen MUST display `EXEMPLO INTERATIVO` / `INTERACTIVE EXAMPLE` or `EXEMPLO ILUSTRATIVO` / `ILLUSTRATIVE EXAMPLE`.
- **NEVER crowd the reader bar or push content down with a full-width sub-sub-header;** keep primary mode controls (`Text | PDF` tabs, tactile `Focus` switch) prominent on the main bar and tuck optional ergonomics (`A- / A / A+`, `S / M / L`, `Delete`) into a lightweight floating `Aa` popover.
- **NEVER misalign the main site header, book instrument bar, Clean Text sheet, or Original PDF viewer;** keep `.header-content`, `main.page-main`, `.instrumentBar`, `.bookSheet`, and `.pdf-book` 100% pixel-flush in both Active (`1440px` outer) and Focus (`984px` outer / `920px` inner) modes, adjusting line width (`S / M / L`) only on the inner `.prose` measure.
- **NEVER snap layout transitions abruptly;** animate Focus/Active geometry, view crossfades, drawers, popovers, and inline panels smoothly via `motion/react` (automatically disabled under `prefers-reduced-motion: reduce`).
- **NEVER allow FLIP transform animations to occlude floating popovers;** always give popover-hosting bars an explicit higher stacking context (`.instrumentBar` `z-index: 30`, `.optionsWrap` `z-index: 35`, `.optionsPopover` `z-index: 50`) strictly above sibling animated content (`.chapterDrawer` & `.spread` `z-index: 1`), while remaining beneath the sticky site header (`z-index: 1000`).
- **NEVER allow Original PDF mode to lack an immediate, persistent "Back to Clean Text" exit** inside the sticky PDF toolbar (`← Text`) as well as the top switch and `Escape` shortcut.
- **NEVER use:** dark neon palettes, purple/cyan glows, decorative gradients, glassmorphism (`backdrop-filter: blur`), Kanban boards, task/calendar copy, multi-card SaaS KPI dashboards, or remote font CDNs.
