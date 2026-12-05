import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CSV_COLUMNS, csvCell, profileExportCsv, answerCounts } from '../data/securebuild/csvExport';
import { BADGE_CLAIM, BADGE_MEANS, BADGE_DOES_NOT_MEAN, badgeEmbed } from '../data/securebuild/badge';

const lookup = vi.hoisted(() => ({ data: null, error: null, calls: 0 }));

vi.mock('../lib/supabase', () => ({
  supabase: {
    from: () => {
      const b = {
        select: () => b,
        eq: () => b,
        maybeSingle: async () => { lookup.calls += 1; return { data: lookup.data, error: lookup.error }; },
      };
      return b;
    },
  },
}));

const { default: SecureBuildVerify } = await import('../pages/securebuild/SecureBuildVerify');

const BADGE = '44444444-4444-4444-8444-444444444444';
const renderVerify = (id) => render(
  <MemoryRouter initialEntries={[`/securebuild/verify/${id}`]}>
    <Routes><Route path="/securebuild/verify/:id" element={<SecureBuildVerify />} /></Routes>
  </MemoryRouter>,
);

beforeEach(() => { Object.assign(lookup, { data: null, error: null, calls: 0 }); });

describe('research CSV export', () => {
  it('has exactly the agreed columns, in order', () => {
    expect(CSV_COLUMNS).toEqual(['Record_ID', 'Platform', 'Builder_Type', 'Product_Category', 'Query_Topic', 'Prior_Security_Audit']);
  });

  it('writes one row per profile, using the csv vocabulary', () => {
    const csv = profileExportCsv([
      { record_id: 1, platform_found: 'whatsapp_telegram', builder_type: 'startup_founder', product_category: 'fintech', main_concern: 'payment_api_security', prior_audit: 'never' },
      { record_id: 2, platform_found: 'bogus', builder_type: null, product_category: 'edtech', main_concern: 'other', prior_audit: 'once' },
    ]);
    const lines = csv.trimEnd().split('\r\n');
    expect(lines[0]).toBe(CSV_COLUMNS.join(','));
    expect(lines[1]).toBe('1,WhatsApp/Telegram,Startup Founder,Fintech,Payment API Security,Never');
    expect(lines[2].split(',')[1]).toBe('Other');
    expect(csv).not.toMatch(/undefined|null|NaN/);
  });

  it('quotes and defuses spreadsheet formulas', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell(null)).toBe('');
  });

  it('header-only CSV for no rows', () => {
    expect(profileExportCsv([])).toBe(`${CSV_COLUMNS.join(',')}\r\n`);
    expect(profileExportCsv(undefined)).toBe(`${CSV_COLUMNS.join(',')}\r\n`);
  });

  it('counts answers with every option present', () => {
    const counts = answerCounts([{ prior_audit: 'never' }, { prior_audit: 'never' }, { prior_audit: 'x' }], 'prior_audit');
    expect(counts.map((c) => c.count)).toEqual([2, 0, 0]);
    expect(answerCounts([], 'nope')).toEqual([]);
  });
});

describe('badge wording and embed', () => {
  it('never claims security or certification', () => {
    expect(BADGE_CLAIM).toMatch(/automated passive checks/);
    for (const line of [BADGE_CLAIM, ...BADGE_MEANS]) expect(line).not.toMatch(/\bsecured?\b|certified|certification|guarantee/i);
    expect(BADGE_DOES_NOT_MEAN.join(' ')).toMatch(/not a penetration test/);
    expect(BADGE_DOES_NOT_MEAN.join(' ')).toMatch(/not a certification/);
  });

  it('builds embed code that links to the public check page', () => {
    const e = badgeEmbed('https://www.aretecyb.tech', BADGE);
    expect(e.html).toBe(`<a href="https://www.aretecyb.tech/securebuild/verify/${BADGE}"><img src="https://www.aretecyb.tech/api/securebuild/badge?id=${BADGE}" alt="SecureBuild: Passed SecureBuild's automated passive checks" height="20"></a>`);
    expect(e.markdown).toMatch(/^\[!\[SecureBuild: .+\]\(.+badge\?id=.+\)\]\(.+\/securebuild\/verify\/.+\)$/);
  });
});

describe('/securebuild/verify/:id', () => {
  it('shows a current badge with what it does and does not mean', async () => {
    lookup.data = { id: BADGE, grade: 'A', host: 'kobo.example.com', project_name: 'KoboPay', issued_at: '2026-12-01T10:00:00Z', expires_at: '2027-03-01T10:00:00Z', current: true };
    renderVerify(BADGE);
    expect(await screen.findByRole('heading', { name: 'KoboPay' })).toBeInTheDocument();
    expect(screen.getByText(/automated passive checks — grade A/)).toBeInTheDocument();
    expect(screen.getByText(/not a penetration test/)).toBeInTheDocument();
  });

  it('says plainly when a badge has expired', async () => {
    lookup.data = { id: BADGE, grade: 'B', host: 'kobo.example.com', project_name: 'KoboPay', issued_at: '2026-01-01T00:00:00Z', expires_at: '2026-04-01T00:00:00Z', current: false };
    renderVerify(BADGE);
    expect(await screen.findByText(/This badge has expired/)).toBeInTheDocument();
    expect(screen.queryByText(/grade B\./)).not.toBeInTheDocument();
  });

  it('treats an unknown or malformed id as unverified', async () => {
    renderVerify(BADGE);
    expect(await screen.findByText(/No public badge here/)).toBeInTheDocument();
    lookup.calls = 0;
    renderVerify('not-a-uuid');
    expect((await screen.findAllByText(/No public badge here/)).length).toBeGreaterThan(0);
    expect(lookup.calls).toBe(0);
  });
});
