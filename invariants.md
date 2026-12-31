# MasterMe Frontend UI/UX Invariants & Rubrics

These invariants are **hard requirements** for every screen, component, and interaction in `masterMe/frontend`. Every PR or UI edit must preserve them and verify them via automated tests (`tests/e2e/ui-invariants.e2e.ts`) and browser checks.

---

## 1. Layout & Viewport Stability Invariants

### INV-1: No Page Jump on Page Turn
- Turning a page (Next / Previous in Clean Text or Original PDF) **must not** programmatically scroll the viewport (`scrollIntoView` on page change is forbidden) and **must not** shift `window.scrollY` when the user is already viewing the page.
- **Test:** Record `window.scrollY` before and after clicking Next/Previous page; `scrollY` must remain unchanged.

### INV-2: Fixed Navigation Controls Never Move
- Primary page-turn controls (`.pageNavBar`: Previous, Page indicator, Next) **must remain fixed at the exact same viewport coordinates** (`x` and `y`) before, during, and after clicking them, across both **Clean Text** and **Original PDF** modes, regardless of how much text is on the page.
- **Rule:** Never place `position: fixed` navigation inside an ancestor with `transform`, `filter`, `perspective`, or Framer Motion `layout` FLIP animations (which hijack the containing block).
- **Rule:** Reserve a constant `min-width` with `font-variant-numeric: tabular-nums` on the page counter (`.folioNumber`) so changing from 1-digit to multi-digit page numbers never shifts adjacent buttons horizontally.
- **Rule:** Reserve `scrollbar-gutter: stable` on `html` so short vs. tall pages never shift centered layouts or fixed bars horizontally.

### INV-3: Consistent Navigation Across Reading Modes
- Clean Text (`reflow`) and Original PDF (`pdf`) modes **must share the same fixed page-navigation component** in the exact same viewport position. Duplicate moving pagination toolbars in PDF mode are forbidden.
- Redundant bottom-of-text chapter/review footers that duplicate fixed navigation are forbidden.

---

## 2. Page Width & Component Boundary Invariants

### INV-4: Explicit Predefined Page & Component Width Limits
- All authenticated pages must respect the predefined CSS tokens in `styles/refinement.css`:
  - `--page-max-width: 1440px` (Active workspace)
  - `--page-focus-max-width: 984px` (Focus mode, `920px` inner + `64px` gutter)
  - `--page-focus-max-width-compact: 952px` (Focus mode compact, `<= 850px`)
  - `--component-max-width: 100%` on `main.page-main > *`
- **No control may overflow its container:** `.header-controls` and `.header-logout` must remain strictly inside `.header-content` (inside its horizontal padding edge) at every desktop/tablet/mobile viewport (`390px`, `768px`, `984px`, `1440px`), in both Active and Focus modes.

### INV-5: Zero Horizontal Overflow
- `document.documentElement.scrollWidth <= window.innerWidth` at all supported viewports (`390px`, `768px`, `984px`, `1440px`).

---

## 3. Reading Ergonomics Invariants

### INV-6: Fullscreen Reading Mode
- The book reader must provide a dedicated **Fullscreen** toggle in the instrument bar, keeping the book surface, instrument bar, and fixed page-turn controls accessible inside fullscreen mode and cleanly reversible (`Exit full screen` / `Escape`).

### INV-7: Zero Layout Shift on Interactive Controls
- Hovering, focusing, toggling, or disabling buttons must not change button dimensions, border widths, or sibling positions. Disabled chapter/page buttons stay rendered in place (`disabled`) rather than mounting/unmounting and shifting neighbors.

---

## 4. Verification Rubrics

| Rubric | Pass Criteria | Fail Criteria |
| --- | --- | --- |
| **R1 · Button Position Stability** | `|nextBtnAfter.x - nextBtnBefore.x| <= 1px` AND `|nextBtnAfter.y - nextBtnBefore.y| <= 1px` on page turn in both Text and PDF modes | Any vertical jump (`> 1px`) or horizontal shift (`> 1px`) |
| **R2 · Scroll Stability** | `|scrollYAfter - scrollYBefore| <= 1px` when clicking Next/Previous page | Browser auto-scrolls the page on page turn |
| **R3 · Mode Parity** | Text `.pageNavBar` and PDF `.pageNavBar` bounding boxes match (`<= 1px` delta) | PDF uses a different/moving toolbar position |
| **R4 · Header & Logout Containment** | `.header-logout` `right <= .header-content.right - padding` and `scrollWidth <= innerWidth` at `390`, `768`, `984`, `1440` | Logout button clips/overflows `.header-content` or horizontal scrollbar appears |
| **R5 · Fullscreen Availability** | Fullscreen button present, `aria-pressed` toggles, fullscreen host activates | Missing control or broken exit |
