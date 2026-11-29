# ATS design guide

## Purpose

Build a calm, fast Persian recruitment workspace. A user should immediately see the current context, the next useful action, and the result of that action. This file guides the product UI; it does not change application behavior by itself.

## References

- [Reframe Labs](https://www.shadcn.io/template/reframe): confident headings, generous whitespace, restrained borders, and clear visual rhythm. Use this influence for page introductions, onboarding, empty states, and high-level summaries. Reframe is an agency marketing template, so do not copy its portfolio layout into data-heavy screens or use its paid assets/code.
- [Airtable DESIGN.md](https://www.shadcn.io/design/airtable): quiet light canvas, legible data surfaces, and minimal decoration. Use this influence for tables, forms, filters, and settings.
- [Shadcn Admin](https://www.shadcn.io/template/satnaing-shadcn-admin): practical sidebar, responsive dashboard patterns, dark mode, and RTL behavior. Use as a structural reference, not a page to clone.

## Product rules

1. Persian and RTL are the default. Use Vazirmatn for all Persian UI. Isolate phone numbers, URLs, codes, and dates that must read left-to-right.
2. Use actual shadcn/ui primitives for new or redesigned controls. Keep one shared version of each repeated pattern.
3. One primary action per screen. Show advanced choices only when the user needs them.
4. Put context next to the result: report scope and filters above a report, candidate status beside the candidate, and sheet name beside export confirmation.
5. Use whitespace, type weight, and subtle borders for hierarchy. Avoid decorative gradients, excessive cards, and motion in work screens.
6. Every data view needs useful loading, empty, error, and success states. Errors identify the affected item and a next step.
7. Preserve keyboard access, visible focus, readable contrast, and touch targets. Support light and dark themes and narrow screens.

## Visual foundation

These are the current project tokens in `app/globals.css`; refine them through one shared theme rather than setting colors in individual pages.

| Role       | Light                 | Dark                  | Use                      |
| ---------- | --------------------- | --------------------- | ------------------------ |
| Canvas     | `oklch(0.97 0 0)`     | `oklch(0.145 0 0)`    | App background           |
| Surface    | `oklch(1 0 0)`        | `oklch(0.205 0 0)`    | Tables, dialogs, sheets  |
| Text       | `oklch(0.145 0 0)`    | `oklch(0.985 0 0)`    | Main content             |
| Muted text | `oklch(0.556 0 0)`    | `oklch(0.708 0 0)`    | Secondary information    |
| Border     | `oklch(0.922 0 0)`    | `oklch(0.3 0 0)`      | Dividers and outlines    |
| Accent     | `oklch(0.205 0 0)`    | `oklch(0.985 0 0)`    | Primary action and focus |

- Font: Vazirmatn, with Tahoma and sans-serif fallbacks. Body starts at 14 px; page heading at 22–28 px; section heading at 16–20 px. Prefer weight and spacing over oversized type in data views.
- Spacing: use a 4 px base scale (`4, 8, 12, 16, 24, 32, 48`). Page content should have a consistent maximum width and responsive side padding.
- Radius: shared `--radius: 18px` for surfaces and `--radius-control: 12px` for controls. Avoid mixing many corner styles on one page.
- Icons: Lucide, 16–20 px for controls. Pair unfamiliar icons with text.
- Status colors: reserve green, amber, and red for real status meaning. Do not use them as decorative accents.

## Screen patterns

### Shell and navigation

Keep one persistent sidebar or mobile navigation. Use short task names. The active section must be obvious. A page heading contains a plain title, one sentence of context, and at most one primary action.

### Tables and forms

Tables are the main workspace: readable headers, compact but comfortable rows, search and filters near the table, and clear row actions. Show the number of results and active filters. Forms use labels above fields, inline validation, and a clear save result. Use `Sheet` or `Dialog` for a short focused task, not a second full page hidden inside an overlay.

### Reporting

Use one visible journey: **describe or choose a report → inspect real results → choose Excel, CSV, or Google Sheets**. The report result remains visible while the destination is configured. For Sheets, inspect tabs, headers, and allowed dropdown values; suggest mappings; ask only about unresolved values; preview the exact rows; require explicit confirmation before writing. Remember confirmed mappings per sheet.

### Empty and error states

Empty states say what is missing and offer one next action. Errors name the affected source, tab, column, or request. Do not expose raw stack traces or secrets in the UI.

## Implementation boundary

Keep data queries, reporting rules, and integrations outside UI components. Build shared presentation components and design tokens first, then migrate screens one at a time. A visual refactor must preserve current workflows, API contracts, and stored data unless a separate change explicitly updates them.

