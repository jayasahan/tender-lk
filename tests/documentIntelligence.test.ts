import { describe, expect, it } from 'vitest';
import {
  detectOcrCapabilities,
  extractDocumentTextFromBuffer,
  isImageBuffer,
  isPdfBuffer,
} from '../scripts/lib/documentIntelligence';

describe('Tender LK v1.4 — Document Intelligence & OCR Pipeline', () => {
  it('detects available PDF/OCR capabilities without throwing', () => {
    const caps = detectOcrCapabilities();
    expect(typeof caps.pdfParseAvailable).toBe('boolean');
    expect(typeof caps.pdftotextAvailable).toBe('boolean');
    expect(typeof caps.pdftoppmAvailable).toBe('boolean');
    expect(typeof caps.tesseractAvailable).toBe('boolean');
    expect(Array.isArray(caps.languages)).toBe(true);
  });

  it('correctly identifies PDF and PNG/JPEG magic bytes', () => {
    expect(isPdfBuffer(Buffer.from('%PDF-1.7 test'))).toBe(true);
    expect(isPdfBuffer(Buffer.from('<html>'))).toBe(false);
    expect(isImageBuffer(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
    expect(isImageBuffer(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]))).toBe(true);
    expect(isImageBuffer(Buffer.from('not an image'))).toBe(false);
  });

  it('gracefully handles empty and invalid PDF buffers without crashing ingestion', async () => {
    const empty = await extractDocumentTextFromBuffer(Buffer.alloc(0));
    expect(empty.text).toBe('');
    expect(empty.pageCount).toBe(0);
    expect(empty.ocrUsed).toBe(false);

    const bogus = await extractDocumentTextFromBuffer(Buffer.from('%PDF-1.4 corrupted-bytes-only'));
    expect(bogus.text).toBe('');
    expect(bogus.confidence).toBe('low');

    const html = await extractDocumentTextFromBuffer(Buffer.from('<!doctype html><html><body>Login</body></html>'));
    expect(html.text).toBe('');
    expect(html.pageCount).toBe(0);
  });
});
