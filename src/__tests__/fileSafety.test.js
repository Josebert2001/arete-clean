import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { inspectFile, inspectText } from '../../api/_lib/fileSafety.js';
import { makeZip, officeFile } from './stubs/zip.js';

const reason = (...args) => inspectFile(...args)?.reason ?? null;
const rel = (type, target, mode = 'External') => `<Relationships><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}" TargetMode="${mode}"/></Relationships>`;

describe('inspectFile: Office documents', () => {
  it('accepts ordinary documents, slides and sheets', () => {
    expect(reason(officeFile('word'), 'docx')).toBeNull();
    expect(reason(officeFile('ppt', { 'ppt/embeddings/Microsoft_Excel_Sheet1.xlsx': 'chart data', 'ppt/media/image1.svg': '<svg/>' }), 'pptx')).toBeNull();
    expect(reason(officeFile('xl'), 'xlsx')).toBeNull();
  });
  it('accepts links, linked videos, equations and a template on the author’s own disk', () => {
    expect(reason(officeFile('word', {
      'word/_rels/document.xml.rels': rel('hyperlink', 'https://uniuyo.edu.ng'),
      'word/_rels/settings.xml.rels': rel('attachedTemplate', 'file:///C:\\Users\\Ada\\Templates\\Notes.dotx'),
      'word/embeddings/oleObject1.bin': Buffer.from('Equation Native', 'utf16le'),
      'word/document.xml': '<w:instrText>HYPERLINK</w:instrText> DDE is an old feature',
    }), 'docx')).toBeNull();
  });
  it.each([
    ['a macro', { 'word/vbaProject.bin': 'x' }],
    ['a macro content type', { '[Content_Types].xml': 'application/vnd.ms-word.document.macroEnabled.main+xml' }],
    ['an ActiveX control', { 'word/activeX/activeX1.bin': 'x' }],
    ['an attached program', { 'word/embeddings/setup.exe': 'MZ' }],
    ['a packaged attachment', { 'word/embeddings/oleObject1.bin': Buffer.from('\u0001Ole10Native', 'utf16le') }],
    ['a template from the internet', { 'word/_rels/settings.xml.rels': rel('attachedTemplate', 'https://evil.example/t.dotm') }],
    ['an object on a network share', { 'word/_rels/document.xml.rels': rel('oleObject', 'file:///\\\\10.0.0.1\\s\\x') }],
    ['a DDE command', { 'word/document.xml': '<w:instrText xml:space="preserve"> DDEAUTO c:\\\\windows\\\\cmd.exe</w:instrText>' }],
  ])('refuses %s', (_label, extra) => {
    expect(reason(officeFile('word', extra), 'docx')).toBe('active');
  });
  it('refuses a renamed ZIP, a different Office type, and files nobody can check', () => {
    expect(reason(makeZip({ 'setup.exe': 'MZ' }), 'docx')).toBe('mismatch');
    expect(reason(officeFile('xl'), 'docx')).toBe('mismatch');
    expect(reason(Buffer.from('hello'), 'docx')).toBe('mismatch');
    expect(reason(officeFile('word', {}, { encrypted: true }), 'docx')).toBe('damaged');
    expect(reason(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 1, 2]), 'docx')).toBe('damaged');
    expect(reason(officeFile('word').subarray(0, 60), 'docx')).toBe('damaged');
    // Parts that unpack to more than they declare.
    expect(reason(officeFile('word', { 'word/styles.xml': 'x'.repeat(5000) }, { declaredSize: 14 }), 'docx')).toBe('damaged');
  });
});

describe('inspectFile: PDFs, pictures and text', () => {
  const pdf = (body) => Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.from(body, 'latin1')]);
  const packed = (body) => Buffer.concat([pdf('1 0 obj <</Type/ObjStm/Filter/FlateDecode>>\nstream\r\n'), deflateSync(Buffer.from(body)), Buffer.from('\nendstream')]);
  it('accepts a normal PDF, including one that writes about JavaScript', () => {
    expect(reason(pdf('<</OpenAction[3 0 R/Fit]/Title(HTML/CSS/JavaScript)>>'), 'pdf')).toBeNull();
    expect(reason(packed('<</Title(HTML/CSS/JavaScript)>>'), 'pdf')).toBeNull();
  });
  it('refuses scripts, launch actions and attachments, also when hidden', () => {
    expect(reason(pdf('<</S /JavaScript/JS(app.alert(1))>>'), 'pdf')).toBe('pdf');
    expect(reason(pdf('<</S/Java#53cript/JS(x)>>'), 'pdf')).toBe('pdf');
    expect(reason(packed('<</S/Launch/F(cmd.exe)>>'), 'pdf')).toBe('pdf');
    expect(reason(packed('<</Type/EmbeddedFile>>'), 'pdf')).toBe('pdf');
    // The object stream's own name can be escaped too.
    const escaped = Buffer.from(packed('<</S/Launch/F(cmd.exe)>>').toString('latin1').replace('/ObjStm', '/Obj#53tm'), 'latin1');
    expect(reason(escaped, 'pdf')).toBe('pdf');
  });
  it('refuses an object stream it cannot read, unless the PDF is encrypted', () => {
    const odd = '1 0 obj <</Type/ObjStm/Filter[/ASCIIHexDecode/FlateDecode]>>\nstream\n789c\nendstream';
    expect(reason(pdf(odd), 'pdf')).toBe('damaged');
    expect(reason(pdf(`${odd}\ntrailer<</Encrypt 9 0 R>>`), 'pdf')).toBeNull();
  });
  it('refuses bytes that are not what the name says', () => {
    expect(reason(Buffer.from('<html>'), 'pdf')).toBe('mismatch');
    expect(reason(Buffer.from('MZ\0\0'), 'txt')).toBe('mismatch');
    expect(reason(Buffer.from('<html>'), 'png')).toBe('mismatch');
  });
  it('accepts a picture saved under another picture’s name', () => {
    expect(reason(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'png')).toBeNull();
    expect(reason(Buffer.from('RIFF1234WEBPVP8 '), 'jpg')).toBeNull();
  });
  it('refuses a file stored as a web page, and allows an unknown type', () => {
    expect(reason(Buffer.from('notes'), 'txt', 'text/html; charset=utf-8')).toBe('type');
    expect(reason(Buffer.from('notes'), 'txt', 'image/svg+xml')).toBe('type');
    expect(reason(Buffer.from('notes'), 'txt', 'text/plain;charset=UTF-8')).toBeNull();
    expect(reason(Buffer.from('notes'), 'txt', '')).toBeNull();
  });
});

describe('inspectText', () => {
  const list = (n) => Array.from({ length: n }, (_, i) => `Student ${i} 20/SC/CO/${1000 + i} 71`).join('\n');
  it('refuses a list of students, in either way of writing the number', () => {
    expect(inspectText(list(5))?.reason).toBe('students');
    expect(inspectText('CYB/21/1001 CYB/21/1002 cyb/21/1003 CYB/21/1004 CYB / 21 / 1005')?.reason).toBe('students');
  });
  it('allows a cover page, one number repeated, dates and empty text', () => {
    expect(inspectText(list(4))).toBeNull();
    expect(inspectText('20/SC/CO/1234 '.repeat(20))).toBeNull();
    expect(inspectText('12/10/2026 13/10/2026 TCP/IP/80 1/2/3')).toBeNull();
    expect(inspectText(null)).toBeNull();
  });
});
