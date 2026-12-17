import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';
import type { Attachment } from '../store';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export const MAX_FILE_MB = 25;
export const ACCEPT = '*/*';
const BINARY = /\.(exe|dll|so|bin|mp3|mp4|mov|avi|wav|ogg|webm|mkv|woff2?|ttf|otf|eot|ico|class|jar|o|a|pyc|db|sqlite|psd|ai|7z|rar|gz|tar|apk|ipa|dmg|iso)$/i;
const IMG = /\.(png|jpe?g|webp|gif|bmp|svg)$/i;
const MAX_CHARS = 120000;

async function pdfText(buf: ArrayBuffer) {
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const c = await (await doc.getPage(i)).getTextContent();
    pages.push(`[Page ${i}] ` + c.items.map((it) => ('str' in it ? it.str : '')).join(' '));
  }
  await doc.cleanup();
  return pages.join('\n');
}

async function pptxText(buf: ArrayBuffer) {
  const zip = await JSZip.loadAsync(buf);
  const slides = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))
    .sort((a, b) => parseInt(a.match(/\d+/)![0]) - parseInt(b.match(/\d+/)![0]));
  const out: string[] = [];
  for (const [i, f] of slides.entries()) {
    const xml = await zip.files[f].async('string');
    out.push(`[Slide ${i + 1}] ` + [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]).join(' '));
  }
  return out.join('\n');
}

export async function downscale(file: Blob, max = 1280): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85);
}

async function xlsxText(buf: ArrayBuffer) {
  const zip = await JSZip.loadAsync(buf);
  const shared = [...((await zip.file('xl/sharedStrings.xml')?.async('string')) ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => [...m[1].matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((x) => x[1]).join(''));
  const sheets = Object.keys(zip.files).filter((f) => /^xl\/worksheets\/sheet\d+\.xml$/.test(f)).sort();
  const out: string[] = [];
  for (const f of sheets) {
    const xml = await zip.files[f].async('string');
    const rows = [...xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((r) => [...r[1].matchAll(/<c[^>]*?(t="(\w+)")?[^>]*>(?:[\s\S]*?<v>([^<]*)<\/v>|[\s\S]*?<t[^>]*>([^<]*)<\/t>)?[\s\S]*?<\/c>/g)].map((c) => (c[2] === 's' ? shared[Number(c[3])] : c[3] ?? c[4] ?? '')).join(','));
    out.push(`[${f.split('/').pop()}]\n${rows.join('\n')}`);
  }
  return out.join('\n\n');
}

async function zipText(buf: ArrayBuffer) {
  const zip = await JSZip.loadAsync(buf);
  const files = Object.values(zip.files).filter((f) => !f.dir && !/(^|\/)(node_modules|\.git|__MACOSX|dist|build)\//.test(f.name));
  const parts = [`ZIP contents (${files.length} files):\n${files.map((f) => '- ' + f.name).join('\n')}`];
  let total = 0;
  for (const f of files) {
    if (BINARY.test(f.name) || IMG.test(f.name) || total > MAX_CHARS) continue;
    let t: string;
    if (/\.pdf$/i.test(f.name)) t = await pdfText(await f.async('arraybuffer'));
    else if (/\.docx$/i.test(f.name)) { const mammoth = await import('mammoth'); t = (await mammoth.extractRawText({ arrayBuffer: await f.async('arraybuffer') })).value; }
    else if (/\.(xlsx|pptx)$/i.test(f.name)) t = /x$/.test(f.name) && f.name.endsWith('xlsx') ? await xlsxText(await f.async('arraybuffer')) : await pptxText(await f.async('arraybuffer'));
    else { t = await f.async('string'); if (t.includes('\u0000')) continue; }
    total += t.length;
    parts.push(`\n=== ${f.name} ===\n${t}`);
  }
  return parts.join('\n');
}

/** Reads a file entirely in the browser. Nothing is uploaded or stored. */
export async function readFile(file: File): Promise<Attachment> {
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error(`${file.name} is over ${MAX_FILE_MB} MB`);
  const id = Math.random().toString(36).slice(2);
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (file.type.startsWith('image/') && ext !== 'svg') return { id, name: file.name, kind: 'image', dataUrl: await downscale(file), size: file.size };
  let text: string;
  if (ext === 'pdf') text = await pdfText(await file.arrayBuffer());
  else if (ext === 'docx') {
    const mammoth = await import('mammoth');
    text = (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
  } else if (ext === 'pptx') text = await pptxText(await file.arrayBuffer());
  else if (ext === 'xlsx') text = await xlsxText(await file.arrayBuffer());
  else if (ext === 'zip') text = await zipText(await file.arrayBuffer());
  else if (BINARY.test(file.name)) throw new Error(`${file.name}: audio/video/binary files can't be read as text`);
  else {
    text = await file.text();
    if (text.includes('\u0000')) throw new Error(`${file.name}: this file type can't be read (binary). Try PDF, DOCX, XLSX, ZIP, images or any text/code file.`);
  }
  if (!text.trim()) throw new Error(`No readable text found in ${file.name} (scanned PDFs need OCR — try uploading page images instead)`);
  if (text.length > MAX_CHARS) text = text.slice(0, MAX_CHARS) + '\n…[truncated]';
  return { id, name: file.name, kind: 'text', text, size: file.size };
}
