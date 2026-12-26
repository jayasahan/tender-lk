import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { ExtractionMethod } from '../../src/types/tender.ts';
import { detectLanguages, normalizeWhitespace } from './utils.ts';
import { safeFetch } from './httpClient.ts';

const require = createRequire(import.meta.url);

export interface OcrCapabilities {
  pdfParseAvailable: boolean;
  pdftotextAvailable: boolean;
  pdftoppmAvailable: boolean;
  tesseractAvailable: boolean;
  languages: string[];
}

export interface DocumentExtractionResult {
  text: string;
  method: ExtractionMethod;
  languages: ('English' | 'Sinhala' | 'Tamil')[];
  confidence: 'high' | 'medium' | 'low';
  ocrUsed: boolean;
  pageCount: number;
  sha256: string;
}

let cachedCaps: OcrCapabilities | null = null;

function hasBinary(bin: string): boolean {
  try {
    execFileSync('which', [bin], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export function detectOcrCapabilities(): OcrCapabilities {
  if (cachedCaps) return cachedCaps;
  let pdfParseAvailable = false;
  try {
    require.resolve('pdf-parse');
    pdfParseAvailable = true;
  } catch {
    pdfParseAvailable = false;
  }
  const pdftotextAvailable = hasBinary('pdftotext');
  const pdftoppmAvailable = hasBinary('pdftoppm');
  const tesseractAvailable = hasBinary('tesseract');
  let languages: string[] = [];
  if (tesseractAvailable) {
    try {
      const out = execFileSync('tesseract', ['--list-langs'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      languages = out
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => /^[a-z]{3}(?:_[a-z]+)?$/.test(l) && l !== 'osd');
    } catch {
      languages = [];
    }
  }
  cachedCaps = {
    pdfParseAvailable,
    pdftotextAvailable,
    pdftoppmAvailable,
    tesseractAvailable,
    languages,
  };
  return cachedCaps;
}

export function isPdfBuffer(buffer: Buffer): boolean {
  return buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === '%PDF';
}

export function isImageBuffer(buffer: Buffer): boolean {
  if (buffer.length < 8) return false;
  // PNG or JPEG magic bytes
  const isPng = buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  return isPng || isJpeg;
}

function buildTesseractLangArg(available: string[]): string {
  const preferred = ['eng', 'sin', 'tam'].filter((l) => available.includes(l));
  return preferred.length > 0 ? preferred.join('+') : 'eng';
}

function runTesseractOnImage(imagePath: string, langArg: string): string {
  const out = execFileSync(
    'tesseract',
    [imagePath, 'stdout', '-l', langArg, '--psm', '6'],
    {
      encoding: 'utf8',
      timeout: 20000,
      maxBuffer: 4 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    },
  );
  return out.trim();
}

export async function extractDocumentTextFromBuffer(
  buffer: Buffer,
  options: { maxPages?: number; enableOcr?: boolean; maxOcrPages?: number } = {},
): Promise<DocumentExtractionResult> {
  const maxPages = options.maxPages ?? 6;
  const maxOcrPages = options.maxOcrPages ?? 3;
  const enableOcr = options.enableOcr ?? true;
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 20);
  const caps = detectOcrCapabilities();

  if (buffer.length === 0) {
    return { text: '', method: 'pdf-text', languages: ['English'], confidence: 'low', ocrUsed: false, pageCount: 0, sha256 };
  }

  // Case A: Image notice -> Tesseract OCR directly
  if (isImageBuffer(buffer)) {
    if (!enableOcr || !caps.tesseractAvailable) {
      return { text: '', method: 'ocr-tesseract', languages: ['English'], confidence: 'low', ocrUsed: false, pageCount: 1, sha256 };
    }
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tender-lk-ocr-'));
    try {
      const ext = buffer[0] === 0x89 ? '.png' : '.jpg';
      const imgPath = path.join(tmpDir, `notice${ext}`);
      fs.writeFileSync(imgPath, buffer);
      const langArg = buildTesseractLangArg(caps.languages);
      const raw = runTesseractOnImage(imgPath, langArg);
      const text = normalizeWhitespace(raw).slice(0, 8000);
      return {
        text,
        method: 'ocr-tesseract',
        languages: detectLanguages(text),
        confidence: text.length > 180 ? 'medium' : 'low',
        ocrUsed: true,
        pageCount: 1,
        sha256,
      };
    } catch {
      return { text: '', method: 'ocr-tesseract', languages: ['English'], confidence: 'low', ocrUsed: false, pageCount: 1, sha256 };
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  if (!isPdfBuffer(buffer)) {
    return { text: '', method: 'pdf-text', languages: ['English'], confidence: 'low', ocrUsed: false, pageCount: 0, sha256 };
  }

  // Stage 1: Deterministic PDF text extraction (pdf-parse -> fallback pdftotext)
  let extractedText = '';
  let pageCount = 0;

  if (caps.pdfParseAvailable) {
    try {
      const pdfParse = require('pdf-parse') as (
        buf: Buffer,
        opts?: { max?: number },
      ) => Promise<{ text?: string; numpages?: number }>;
      const parsed = await pdfParse(buffer, { max: maxPages });
      extractedText = normalizeWhitespace(parsed.text ?? '');
      pageCount = parsed.numpages ?? maxPages;
    } catch {
      extractedText = '';
    }
  }

  if (extractedText.length < 80 && caps.pdftotextAvailable) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tender-lk-pdf-'));
    try {
      const pdfPath = path.join(tmpDir, 'doc.pdf');
      fs.writeFileSync(pdfPath, buffer);
      const out = execFileSync(
        'pdftotext',
        ['-f', '1', '-l', String(maxPages), pdfPath, '-'],
        { encoding: 'utf8', timeout: 15000, maxBuffer: 6 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] },
      );
      const normalized = normalizeWhitespace(out);
      if (normalized.length > extractedText.length) {
        extractedText = normalized;
      }
    } catch {
      // continue to OCR stage
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  if (extractedText.length >= 80) {
    return {
      text: extractedText.slice(0, 12000),
      method: 'pdf-text',
      languages: detectLanguages(extractedText),
      confidence: extractedText.length >= 250 ? 'high' : 'medium',
      ocrUsed: false,
      pageCount: pageCount || 1,
      sha256,
    };
  }

  // Stage 2: Scanned PDF -> Poppler pdftoppm + Tesseract OCR (eng+sin+tam)
  if (enableOcr && caps.pdftoppmAvailable && caps.tesseractAvailable) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tender-lk-ocrpdf-'));
    try {
      const pdfPath = path.join(tmpDir, 'scan.pdf');
      fs.writeFileSync(pdfPath, buffer);
      const prefix = path.join(tmpDir, 'page');
      execFileSync(
        'pdftoppm',
        ['-png', '-r', '180', '-f', '1', '-l', String(maxOcrPages), pdfPath, prefix],
        { timeout: 25000, stdio: 'ignore' },
      );
      const images = fs
        .readdirSync(tmpDir)
        .filter((f) => f.startsWith('page') && f.endsWith('.png'))
        .sort();
      const langArg = buildTesseractLangArg(caps.languages);
      const pageTexts: string[] = [];
      for (const img of images) {
        try {
          pageTexts.push(runTesseractOnImage(path.join(tmpDir, img), langArg));
        } catch {
          // continue remaining pages
        }
      }
      const combined = normalizeWhitespace(pageTexts.join('\n'));
      if (combined.length > extractedText.length) {
        return {
          text: combined.slice(0, 12000),
          method: 'ocr-tesseract',
          languages: detectLanguages(combined),
          confidence: combined.length >= 200 ? 'medium' : 'low',
          ocrUsed: true,
          pageCount: pageCount || images.length,
          sha256,
        };
      }
    } catch {
      // fall through gracefully
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  return {
    text: extractedText.slice(0, 12000),
    method: 'pdf-text',
    languages: detectLanguages(extractedText),
    confidence: 'low',
    ocrUsed: false,
    pageCount: pageCount || 1,
    sha256,
  };
}

export async function fetchAndExtractDocument(
  url: string,
  options: {
    allowedHosts?: Set<string>;
    maxBytes?: number;
    maxPages?: number;
    enableOcr?: boolean;
    crawlDelayMs?: number;
  } = {},
): Promise<DocumentExtractionResult | null> {
  const res = await safeFetch(url, {
    timeoutMs: 18000,
    maxRetries: 1,
    crawlDelayMs: options.crawlDelayMs ?? 1200,
    maxBytes: options.maxBytes ?? 6 * 1024 * 1024,
    allowedHosts: options.allowedHosts,
  });
  if (!res.ok || res.buffer.length === 0) return null;
  if (!isPdfBuffer(res.buffer) && !isImageBuffer(res.buffer)) return null;
  return extractDocumentTextFromBuffer(res.buffer, {
    maxPages: options.maxPages ?? 6,
    enableOcr: options.enableOcr ?? true,
  });
}
