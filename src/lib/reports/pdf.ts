import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { ReportModel } from "./model.ts";

const PAGE = { width: 612, height: 792, margin: 56 };
const INK = rgb(0.12, 0.14, 0.18);
const MUTED = rgb(0.38, 0.41, 0.47);

/** Wraps text to a width, measured with the real font so lines never overflow the page. */
export function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= maxWidth) {
        line = next;
      } else {
        if (line) lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** Standard fonts only cover WinAnsi; replace anything else so a note never breaks the PDF. */
export function toWinAnsi(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\x20-\x7E\n\u00A0-\u00FF]/g, "?");
}

export async function renderReportPdf(model: ReportModel): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${model.studentName}: ${model.title}`);
  doc.setProducer("Tutorlane");
  doc.setCreator(model.centerName);

  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const brand = rgb(model.brandColor.r, model.brandColor.g, model.brandColor.b);
  const width = PAGE.width - PAGE.margin * 2;

  let page: PDFPage = doc.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - PAGE.margin;

  const newPage = () => {
    page = doc.addPage([PAGE.width, PAGE.height]);
    y = PAGE.height - PAGE.margin;
  };
  const write = (text: string, font: PDFFont, size: number, color = INK, gap = 4) => {
    for (const line of wrapText(toWinAnsi(text), font, size, width)) {
      if (y - size < PAGE.margin) newPage();
      page.drawText(line, { x: PAGE.margin, y: y - size, size, font, color });
      y -= size + gap;
    }
  };

  page.drawRectangle({ x: 0, y: PAGE.height - 8, width: PAGE.width, height: 8, color: brand });
  write(model.centerName, bold, 11, brand, 10);
  write(model.title, bold, 22, INK, 8);
  write(`${model.studentName}  |  ${model.gradeLabel}  |  generated ${model.generatedOn}`, regular, 11, MUTED, 18);
  write(`${model.sessionsNoted} session note${model.sessionsNoted === 1 ? "" : "s"} this period.`, regular, 11, INK, 16);

  if (model.entries.length === 0) {
    write("No session notes were recorded for this period yet.", regular, 11, MUTED);
  }
  for (const entry of model.entries) {
    if (y - 40 < PAGE.margin) newPage();
    write(`${entry.date}  -  ${entry.author}`, bold, 10, brand, 3);
    write(entry.text, regular, 11, INK, 4);
    y -= 10;
  }

  const pages = doc.getPages();
  pages.forEach((p, index) => {
    p.drawText(toWinAnsi(`${model.centerName}  |  page ${index + 1} of ${pages.length}`), {
      x: PAGE.margin, y: PAGE.margin / 2, size: 8, font: regular, color: MUTED,
    });
  });
  return doc.save();
}
