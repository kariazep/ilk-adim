// apps/web/tests/routes/hukuki-metin.test.tsx — G108 (T15, spec §4.7, K-G108-4).
// Herkese açık /hukuki/aydinlatma ve /hukuki/kosullar sayfası (routes/hukuki/
// metin.tsx): tek bileşen, metin türü prop'la gelir. Sayfa DOĞRUDAN import edilir
// (veri / ağ katmanı yok, mock gerekmez); iki rota createMemoryRouter ile kurulur.
// Gövde bileşeni (PlatformMetinGovdesi) sürüm satırı taşımaz — sürüm satırını sayfa
// kendisi basar, bu yüzden "Sürüm " ile başlayan TEK öğe aranır. URUN_ADI sayfanın
// üst bloğunda da geçtiğinden işletmeci ve iletişim iddiaları main kapsamında ölçülür.
// G108 T19a: sayfada gövde tam akışlıdır (iç kaydırma kutusu yok). G113 T3 (Dialog v2):
// PlatformMetinGovdesi sınıf verilmezse modal gövdesidir — bileşen kökü DialogBody'dir
// (kaydırma orada, diyalogun azami yüksekliğine bağlı) ve metin <p>si kendi yükseklik
// sınırı ya da kaydırma kutusu taşımaz.
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import HukukiMetinPage from '../../src/routes/hukuki/metin';
import { PlatformMetinGovdesi } from '../../src/features/legal/components/platform-metin-govdesi';
import { HUKUKI_METIN_SURUMLERI, HUKUKI_METIN_TURLERI, type HukukiMetinTuru } from '../../src/features/legal/surumler';
import { HUKUKI_METINLER } from '../../src/features/legal/metinler';
import { LEGAL_METIN } from '../../src/features/legal/messages';
import { URUN_ADI } from '../../src/lib/brand';
import { DESTEK_EPOSTA } from '../../src/lib/destek';

function kur(yol: string) {
  const router = createMemoryRouter(
    [
      { path: '/hukuki/aydinlatma', element: <HukukiMetinPage tur="platform_aydinlatma" /> },
      { path: '/hukuki/kosullar', element: <HukukiMetinPage tur="kullanim_kosullari" /> },
      { path: '/', element: <p>genel durum sayfası</p> },
    ],
    { initialEntries: [yol] },
  );
  return render(<RouterProvider router={router} />);
}

const SAYFALAR: { tur: HukukiMetinTuru; yol: string; digerTur: HukukiMetinTuru; digerYol: string }[] = [
  { tur: 'platform_aydinlatma', yol: '/hukuki/aydinlatma', digerTur: 'kullanim_kosullari', digerYol: '/hukuki/kosullar' },
  { tur: 'kullanim_kosullari', yol: '/hukuki/kosullar', digerTur: 'platform_aydinlatma', digerYol: '/hukuki/aydinlatma' },
];

describe('HukukiMetinPage (G108 — herkese açık hukuki metin sayfası)', () => {
  it.each(SAYFALAR)('$yol: sayfada tam bir h1 var, başlığı türün başlığıdır', ({ tur, yol }) => {
    kur(yol);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: LEGAL_METIN.baslik[tur] })).toBeInTheDocument();
  });

  it.each(SAYFALAR)('$yol: tek sürüm satırı, sürüm sabitinden gelir', ({ tur, yol }) => {
    kur(yol);

    expect(screen.getByText('Sürüm v0.3-2026-10')).toBeInTheDocument();
    expect(screen.getByText(`Sürüm ${HUKUKI_METIN_SURUMLERI[tur]}`)).toBeInTheDocument();
    expect(screen.getAllByText(/^Sürüm /)).toHaveLength(1);
  });

  it.each(SAYFALAR)('$yol: main içinde işletmeci (ürün adı) ve iletişim (destek e-postası) bloğu', ({ yol }) => {
    kur(yol);

    const main = within(screen.getByRole('main'));
    expect(main.getByText(URUN_ADI)).toBeInTheDocument();
    expect(main.getByText(DESTEK_EPOSTA)).toBeInTheDocument();
  });

  it.each(SAYFALAR)('$yol: metin gövdesinin ilk cümlesi main içinde görünür', ({ tur, yol }) => {
    kur(yol);

    // @testing-library varsayılan normalizer'ı DOM metnini (\s+ → tek boşluk, trim)
    // karşılaştırmadan önce uygular — beklenen alt dize de AYNI normalizasyondan geçer.
    const govdeBasi = HUKUKI_METINLER[tur].replace(/\s+/g, ' ').trim().slice(0, 40);
    expect(within(screen.getByRole('main')).getByText(new RegExp(escapeRegExp(govdeBasi)))).toBeInTheDocument();
  });

  it.each(SAYFALAR)('$yol: gövde tam akışlı, 60vh iç kaydırma kutusu yok', ({ tur, yol }) => {
    kur(yol);

    // Gövde `<p>`si, "metin gövdesinin ilk cümlesi" testiyle AYNI yoldan bulunur.
    const govdeBasi = HUKUKI_METINLER[tur].replace(/\s+/g, ' ').trim().slice(0, 40);
    const govde = within(screen.getByRole('main')).getByText(new RegExp(escapeRegExp(govdeBasi)));
    expect(govde).toHaveClass('whitespace-pre-wrap');
    expect(govde).not.toHaveClass('max-h-[60vh]');
    expect(govde).not.toHaveClass('overflow-y-auto');
    // Sayfa kipinde gövdenin HİÇBİR atası kaydırma kabı değildir: sayfa kaydırması
    // tek kaydırmadır (iç içe kaydırma yok).
    expect(govde.closest('.overflow-y-auto')).toBeNull();
  });

  // Y7-7 — giriş ekranı kalktı: alt bağlantı "Genel Durum’a dön" metniyle Genel Durum'a (`/`) gider.
  it.each(SAYFALAR)('$yol: diğer metin bağlantısı ve "Genel Durum’a dön" bağlantısı doğru adrese gider', ({ digerTur, digerYol, yol }) => {
    kur(yol);

    expect(screen.getByRole('link', { name: `Diğer metin: ${LEGAL_METIN.baslik[digerTur]}` })).toHaveAttribute(
      'href',
      digerYol,
    );
    expect(screen.getByRole('link', { name: 'Genel Durum’a dön' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('link', { name: 'Girişe dön' })).not.toBeInTheDocument();
  });

  it.each(SAYFALAR)('$yol: diğer metin bağlantısına tıklayınca h1 diğer metnin başlığına döner', async ({ digerTur, yol }) => {
    const user = userEvent.setup();
    kur(yol);

    await user.click(screen.getByRole('link', { name: `Diğer metin: ${LEGAL_METIN.baslik[digerTur]}` }));
    expect(await screen.findByRole('heading', { level: 1, name: LEGAL_METIN.baslik[digerTur] })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('"Genel Durum’a dön" bağlantısı Genel Durum sayfasına götürür', async () => {
    const user = userEvent.setup();
    kur('/hukuki/aydinlatma');

    await user.click(screen.getByRole('link', { name: 'Genel Durum’a dön' }));
    expect(await screen.findByText('genel durum sayfası')).toBeInTheDocument();
  });

  // Y7-7 — `features/legal-modal.test.tsx` silindi (modal giriş ekranıyla kalktı); bu iddia oradan taşındı.
  it('gövdede destek e-posta adresi ve "@" karakteri GEÇMEZ (kimlik metne gömülmez)', () => {
    for (const tur of HUKUKI_METIN_TURLERI) {
      expect(HUKUKI_METINLER[tur]).not.toContain(DESTEK_EPOSTA);
      expect(HUKUKI_METINLER[tur]).not.toContain('@');
    }
  });

  it('PlatformMetinGovdesi varsayılanı modal gövdesidir: kök DialogBody kaydırır, metin p\'si max-h ve overflow-y-auto taşımaz', () => {
    render(<PlatformMetinGovdesi tur="platform_aydinlatma" />);

    const govdeBasi = HUKUKI_METINLER.platform_aydinlatma.replace(/\s+/g, ' ').trim().slice(0, 40);
    const govde = screen.getByText(new RegExp(escapeRegExp(govdeBasi)));
    expect(govde).toHaveClass('whitespace-pre-wrap');
    expect(govde).not.toHaveClass('max-h-[60vh]');
    expect(govde).not.toHaveClass('overflow-y-auto');
    // Gövdenin üst öğesi bileşen köküdür (DialogBody): kaydırma kabı odur.
    const kok = govde.parentElement as HTMLElement;
    expect(kok).toHaveClass('overflow-y-auto', 'min-h-0', 'flex-1');
  });

  it('metin sözleşmesi: sayfa alt bağlantılarının etiketleri', () => {
    expect(LEGAL_METIN.sayfa).toEqual({ digerMetin: 'Diğer metin', anaSayfa: 'Genel Durum’a dön' });
  });
});

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
