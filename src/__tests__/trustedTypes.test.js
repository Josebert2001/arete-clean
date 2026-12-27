import { expect, it } from 'vitest';
import { allowedScriptUrl, trustedKatexHtml } from '../lib/trustedTypes';

const PAGE = 'https://www.aretecyb.tech/lab/linux';

it('lets scripts load only from this site or a blob this page made', () => {
  expect(allowedScriptUrl('/sw.js', PAGE)).toBe('/sw.js');
  expect(allowedScriptUrl('blob:https://www.aretecyb.tech/1234', PAGE)).toBe('blob:https://www.aretecyb.tech/1234');
  for (const bad of ['https://evil.example/a.js', '//evil.example/a.js', 'data:text/javascript,1', 'javascript:1', 'blob:https://evil.example/1', 'blob:null/1']) {
    expect(allowedScriptUrl(bad, PAGE), bad).toBeNull();
  }
});

it('passes KaTeX output through where the browser has no Trusted Types', () => {
  expect(trustedKatexHtml('<span>x</span>')).toBe('<span>x</span>');
});
