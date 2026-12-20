# 3. One report template for every center

**Status:** accepted

## Context
Ticket TL-118 billed 46 hours against an 18 to 24 hour estimate. The parent progress report was
copied once per center, and a second PDF library was added along the way. Each copy then needed
its own fixes.

## Decision
One report model (`src/lib/reports/model.ts`) and one renderer (`src/lib/reports/pdf.ts`), using a
single PDF library. A center's differences are data, not code: its name and brand color, stored on
the `centers` row. The model is a plain function, so it is unit tested without a browser or database.

## Consequences
Adding a center adds a row, not a template. Formatting rules (newest notes first, at most 12 entries,
long notes trimmed, characters the PDF font can't draw replaced) live and are tested in one place.
