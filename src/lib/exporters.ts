import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { jsPDF } from 'jspdf';
import PptxGenJS from 'pptxgenjs';

export function saveBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export const slug = (s: string) => (s.replace(/[^\w\s-]/g, '').trim().slice(0, 40).replace(/\s+/g, '-') || 'one-ai').toLowerCase();

export const downloadText = (text: string, name: string, type = 'text/plain') => saveBlob(new Blob([text], { type: `${type};charset=utf-8` }), name);

function runs(line: string) {
  return line.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((p) =>
    p.startsWith('**') ? new TextRun({ text: p.slice(2, -2), bold: true }) : new TextRun(p.replace(/[*_`]/g, '')));
}

export async function downloadDocx(md: string, name: string) {
  const children = md.split('\n').map((raw) => {
    const line = raw.trimEnd();
    const h = line.match(/^(#{1,3})\s+(.*)/);
    if (h) return new Paragraph({ heading: [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3][h[1].length - 1], children: runs(h[2]) });
    const b = line.match(/^\s*[-*]\s+(.*)/);
    if (b) return new Paragraph({ bullet: { level: 0 }, children: runs(b[1]) });
    const n = line.match(/^\s*\d+\.\s+(.*)/);
    if (n) return new Paragraph({ children: runs(line.trim()) , indent: { left: 360 } });
    return new Paragraph({ children: runs(line) });
  });
  saveBlob(await Packer.toBlob(new Document({ sections: [{ children }] })), name);
}

const nonLatin = (s: string) => /[\u0590-\u08FF\u0900-\u097F\u4E00-\u9FFF]/.test(s);

/** Real PDF via jsPDF for Latin text; for Arabic/Urdu/Hindi opens the browser's print-to-PDF which renders those scripts correctly. */
export function downloadPdf(md: string, name: string, title?: string) {
  const plain = md.replace(/^#{1,6}\s+/gm, '').replace(/\*\*|__|`/g, '');
  if (nonLatin(plain)) {
    const w = window.open('', '_blank');
    if (!w) throw new Error('Allow pop-ups to save this PDF');
    const esc = plain.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    w.document.write(`<html dir="auto"><head><title>${name}</title><style>body{font-family:system-ui,'Noto Naskh Arabic','Noto Sans Devanagari';white-space:pre-wrap;padding:32px;line-height:1.7}</style></head><body>${esc}</body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 300);
    return;
  }
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth() - 80;
  let y = 56;
  if (title) { doc.setFont('helvetica', 'bold').setFontSize(18); doc.text(doc.splitTextToSize(title, W), 40, y); y += 30; }
  doc.setFont('helvetica', 'normal').setFontSize(11);
  for (const line of doc.splitTextToSize(plain, W) as string[]) {
    if (y > doc.internal.pageSize.getHeight() - 50) { doc.addPage(); y = 56; }
    doc.text(line, 40, y);
    y += 15;
  }
  doc.save(name);
}

export type Slide = { title: string; bullets: string[]; notes?: string; chart?: { label: string; values: { name: string; value: number }[] } | null; image?: string | null };
export const THEMES = {
  Royal: { bg: '0B1A4A', title: 'FFFFFF', text: 'D6E2FF', accent: '22D3EE' },
  Clean: { bg: 'FFFFFF', title: '1E3A8A', text: '334155', accent: '2563EB' },
  Sky: { bg: 'EFF6FF', title: '0F172A', text: '1E293B', accent: '7C3AED' },
} as const;

export async function downloadPptx(title: string, slides: Slide[], themeName: keyof typeof THEMES) {
  const t = THEMES[themeName];
  const p = new PptxGenJS();
  p.layout = 'LAYOUT_WIDE';
  const cover = p.addSlide();
  cover.background = { color: t.bg };
  cover.addShape('rect', { x: 0.6, y: 3.6, w: 2, h: 0.08, fill: { color: t.accent } });
  cover.addText(title, { x: 0.6, y: 2, w: 12, h: 1.5, fontSize: 40, bold: true, color: t.title, fontFace: 'Calibri' });
  cover.addText('Created with ONE AI', { x: 0.6, y: 3.8, w: 8, h: 0.5, fontSize: 16, color: t.text });
  for (const s of slides) {
    const sl = p.addSlide();
    sl.background = { color: t.bg };
    sl.addShape('rect', { x: 0, y: 0, w: 0.15, h: 7.5, fill: { color: t.accent } });
    sl.addText(s.title, { x: 0.6, y: 0.35, w: 12, h: 0.9, fontSize: 28, bold: true, color: t.title });
    const side = !!(s.chart?.values?.length || s.image);
    sl.addText(s.bullets.map((b) => ({ text: b, options: { bullet: true, breakLine: true } })), { x: 0.6, y: 1.4, w: side ? 6.2 : 12, h: 5.4, fontSize: 18, color: t.text, valign: 'top', paraSpaceAfter: 8 });
    if (s.chart?.values?.length) {
      sl.addChart('bar', [{ name: s.chart.label, labels: s.chart.values.map((v) => v.name), values: s.chart.values.map((v) => v.value) }],
        { x: 7.1, y: 1.5, w: 5.8, h: 4.8, chartColors: [t.accent], catAxisLabelColor: t.text, valAxisLabelColor: t.text, showTitle: true, title: s.chart.label, titleColor: t.title });
    } else if (s.image) sl.addImage({ data: s.image, x: 7.1, y: 1.5, w: 5.8, h: 4.35, sizing: { type: 'contain', w: 5.8, h: 4.35 } });
    if (s.notes) sl.addNotes(s.notes);
  }
  await p.writeFile({ fileName: `${slug(title)}.pptx` });
}
