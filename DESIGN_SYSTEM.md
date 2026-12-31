# MasterMe Design System

> Locked tokens (`instrument` + `washi` + `technical` + `subtle` + `architectural` + `light` default), light/dark contrast tables, typography system, and route blueprints live in [`DESIGN.md`](./DESIGN.md). This document states the enduring product principles that guide every screen.

## Purpose

MasterMe is a calm, instrument-grade editorial workspace for reading technical books deeply and retaining core models for months. It turns dense PDFs, DRM-free EPUBs, Markdown, and TXT files into comfortable reflowable typography synced 1-to-1 with original PDF pages, builds on-demand 3-Pass Chapter Blueprints, anchors 10-second Micro-Checks and zero-spoiler explanations to passages, and schedules durable retrieval in a quiet daily review queue.

Its emotional register is **clarity, precision, and intellectual calm**.

## Core Principles

### 1. Visual-first control hierarchy & instrument clarity
The workspace pairs warm Japanese Washi paper surfaces (`#f5efe3` / `#fbf9f4`, inverting cleanly to Dark Sumi) with crisp monospace headings, readable sans-serif technical prose, and flat 1px architectural hairlines. Not every control should be a text button: use monochrome icons (`+`, `×`, arrows, clock, archive, trash), tactile hardware switches (`Focus`), underline tabs (`1 · Skim`, `2 · Deep`, `3 · Master`), and glyph triggers (`Aa`) backed by descriptive `aria-label` and `title` attributes. Remove standing tutorial banners and redundant text bloat so the book itself always dominates.

### 2. Two focused destinations & reversible view modes
- **Read (`/study`):** A 60% / 40% Reading Folio + Marginalia grid framed by a calm 2-tier Book Instrument Strip. Switching between Clean Text and Original PDF is always 1-to-1 synced and immediately reversible via both the top switch and an explicit `← Back to clean text` exit inside the sticky PDF toolbar (plus `Escape`).
- **Review (`/review`):** A structured high-focus recall deck with tabular queue status, multi-line recall scratchpad, direct jump-back to the exact source passage in `/study`, and honest 4-step self-rating.

### 3. Honest evidence, zero fabrication
AI output (3-Pass Chapter Blueprints, zero-spoiler explanations, suggested memory cards) is grounded in the reader's own book. Illustrative and interactive specimens on the public landing page are explicitly labeled (`EXEMPLO INTERATIVO` / `INTERACTIVE EXAMPLE`) and run locally with zero fabricated metrics, streaks, or testimonials.

### 4. Accessibility & Ergonomics
- Body copy and interactive controls meet WCAG AA/AAA (`>= 4.5:1` text contrast, `>= 3:1` interactive border contrast via `--line`) across both Washi Light and Dark Sumi themes.
- Local/system fonts only (`--font-mono`, `--font-ui`); zero external font CDNs.
- Minimum `14px` UI typography, `>= 44px` mobile touch targets, native `<details>` disclosures, visible `:focus-visible` outlines, and full `prefers-reduced-motion` support.
