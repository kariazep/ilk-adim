// apps/web/tests/features/masaustu/imha-bildirimi.test.tsx
// Y7-3 kartı P3-1, G13, G14 — `ImhaBildirimi` (bekleyen imha uyarı şeridi): yalnız üç sayının toplamı 0'dan büyükken
// VE köprü `hatirlat: true` derken çizilir. Metinler kartın A5 tablosuyla BİREBİR (`MASAUSTU_METIN.imha`).
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import type { IlkadimKoprusu, ImhaDurumu } from '@shared/masaustu-kopru';

vi.mock('../../../src/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../../../src/hooks/use-organization', () => ({
  useOrganization: () => ({ status: 'ready', organization: { organizationId: 'org-1' } }),
}));

import { toast } from '../../../src/components/ui/toast';
import { ImhaBildirimi } from '../../../src/features/masaustu/imha-bildirimi';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';
import { privacyKeys } from '../../../src/features/privacy/api';
import { createQueryClient } from '../../../src/lib/query';

const D = MASAUSTU_METIN.imha;
const SAYILAR = { ayrilanCocuk: 1, islemKaydi: 40, kuraBasvurusu: 100 };
const BEKLEYEN: ImhaDurumu = { tamam: true, sayilar: SAYILAR, hatirlat: true };

function sahteKopru(durum: () => Promise<ImhaDurumu>, ertele: () => Promise<boolean> = async () => true) {
  const kopru = { imhaDurumu: vi.fn(durum), imhaErtele: vi.fn(ertele), imhaOnayla: vi.fn() };
  window.ilkadim = kopru as unknown as IlkadimKoprusu;
  return kopru;
}

function ciz(istemci = createQueryClient()) {
  return render(
    <QueryClientProvider client={istemci}>
      <MemoryRouter>
        <ImhaBildirimi />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
});

afterEach(() => {
  delete window.ilkadim;
});

describe('ImhaBildirimi — ne zaman çizilir', () => {
  it('hatirlat true ve toplam 141: kartın metni, "İncele" bağlantısı ve erteleme düğmesi', async () => {
    sahteKopru(async () => BEKLEYEN);
    ciz();
    const serit = await screen.findByRole('status', { name: 'Bekleyen imha uyarısı' });
    expect(
      within(serit).getByText('Saklama süresi dolan 141 kayıt var. Silinmeleri için onayınız gerekiyor.'),
    ).toBeInTheDocument();
    expect(within(serit).getByRole('link', { name: 'İncele' })).toHaveAttribute(
      'href',
      '/settings/kayit/kvkk#ayar-saklama',
    );
    expect(within(serit).getByRole('button', { name: '30 gün sonra hatırlat' })).toBeInTheDocument();
  });

  it.each<[string, () => Promise<ImhaDurumu>]>([
    ['hatirlat false', async () => ({ tamam: true, sayilar: SAYILAR, hatirlat: false })],
    ['durum okunamadı', async () => ({ tamam: false })],
    ['köprü hata fırlatıyor', async () => Promise.reject(new Error('kopru'))],
    [
      'toplam 0',
      async () => ({ tamam: true, sayilar: { ayrilanCocuk: 0, islemKaydi: 0, kuraBasvurusu: 0 }, hatirlat: true }),
    ],
  ])('%s: hiçbir şey çizilmez', async (_ad, durum) => {
    const kopru = sahteKopru(durum);
    const { container } = ciz();
    await waitFor(() => expect(kopru.imhaDurumu).toHaveBeenCalledTimes(1));
    await new Promise((coz) => setTimeout(coz, 20));
    expect(container).toBeEmptyDOMElement();
  });

  it('köprü yokken (tarayıcı) hiçbir şey çizilmez', () => {
    const { container } = ciz();
    expect(container).toBeEmptyDOMElement();
  });
});

describe('ImhaBildirimi — "30 gün sonra hatırlat"', () => {
  it('köprü true: imhaErtele bir kez çağrılır, bildirim gösterilir ve şerit kalkar', async () => {
    let ertelendi = false;
    const kopru = sahteKopru(
      async () => ({ tamam: true, sayilar: SAYILAR, hatirlat: !ertelendi }),
      async () => {
        ertelendi = true;
        return true;
      },
    );
    const user = userEvent.setup();
    ciz();
    await user.dblClick(await screen.findByRole('button', { name: D.ertele }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('30 gün sonra yeniden hatırlatılacak.'));
    await waitFor(() => expect(screen.queryByRole('status', { name: D.seritEtiketi })).not.toBeInTheDocument());
    expect(kopru.imhaErtele).toHaveBeenCalledTimes(1);
    expect(kopru.imhaOnayla).not.toHaveBeenCalled();
  });

  it.each<[string, () => Promise<boolean>]>([
    ['false', async () => false],
    ['hata fırlatıyor', async () => Promise.reject(new Error('kopru'))],
  ])('köprü %s: hata bildirimi gösterilir ve şerit durur', async (_ad, ertele) => {
    sahteKopru(async () => BEKLEYEN, ertele);
    const user = userEvent.setup();
    ciz();
    await user.click(await screen.findByRole('button', { name: D.ertele }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('İşlem tamamlanamadı. Lütfen tekrar deneyin.'));
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByRole('status', { name: D.seritEtiketi })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: D.ertele })).toBeEnabled();
  });

  // Erteleme de `audit_log`a satır yazar; KVKK sayfasındaki "İşlem ve Erişim Kayıtları" listesi yeniden çekilir.
  it.each([
    ['başarılı: o okulun işlem kaydı listesi her filtrede geçersiz kılınır', true],
    ['başarısız: liste geçersiz kılınmaz', false],
  ])('erteleme %s', async (_ad, sonuc) => {
    sahteKopru(async () => BEKLEYEN, async () => sonuc);
    const istemci = createQueryClient();
    const filtresiz = privacyKeys.auditEntries('org-1', '||__tumu__');
    const filtreli = privacyKeys.auditEntries('org-1', '2026-12-01|2026-12-14|retention.purge_postponed');
    const baskaOkul = privacyKeys.auditEntries('org-2', '||__tumu__');
    for (const anahtar of [filtresiz, filtreli, baskaOkul]) istemci.setQueryData(anahtar, { rows: [], dahaVar: false });
    const user = userEvent.setup();
    ciz(istemci);
    await user.click(await screen.findByRole('button', { name: D.ertele }));
    await waitFor(() => expect(sonuc ? toast.success : toast.error).toHaveBeenCalledTimes(1));
    expect(istemci.getQueryState(filtresiz)!.isInvalidated).toBe(sonuc);
    expect(istemci.getQueryState(filtreli)!.isInvalidated).toBe(sonuc);
    expect(istemci.getQueryState(baskaOkul)!.isInvalidated).toBe(false);
  });
});
