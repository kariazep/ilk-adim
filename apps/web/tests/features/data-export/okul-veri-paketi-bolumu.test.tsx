// apps/web/tests/features/data-export/okul-veri-paketi-bolumu.test.tsx —
// G69-C Görev 1 (Sonnet-A, görev kartı adım 9). `OkulVeriPaketiBolumu` SAF
// bir bileşendir (hook ÇAĞIRMAZ) — bu yüzden hiçbir modül mock'lanmaz, elle
// kurulmuş bir `UseOkulPaketiSonuc` fikstürü verilir. İki durum: hazır /
// indiriliyor (ilerleme + iptal).
//
// G69-D-1 (F-6, Sonnet-B) — bölüm artık `KatlanirBolum` kökünde, varsayılan
// KAPALI başlıyor (komşu bölümlerle AYNI kalıp). `renderBolum` bu yüzden
// render sonrası başlık düğmesine tıklayıp bölümü AÇAR — aksi halde içerik
// `hidden` olduğundan mevcut testlerin tamamı (checkbox/uyarı/ilerleme
// sorguları) görünmeyen bir DOM'a çarpardı. Ayrıca "varsayılan kapalı" testi
// eklendi (aşağıda, describe'ın ilk testi).
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { OkulVeriPaketiBolumu } from '../../../src/features/data-export/components/okul-veri-paketi-bolumu';
import type { UseOkulPaketiSonuc } from '../../../src/features/data-export/use-okul-paketi';
import { DATA_EXPORT_METIN } from '../../../src/features/data-export/messages';
import { PAKET_KIMLIKLERI } from '../../../src/features/data-export/paketler';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';

const METIN = DATA_EXPORT_METIN.okulPaketi;

function fikstur(overrides: Partial<UseOkulPaketiSonuc> = {}): UseOkulPaketiSonuc {
  return {
    secim: { paketler: [...PAKET_KIMLIKLERI], hassas: { tckn: false, saglik: false } },
    secimGuncelle: vi.fn(),
    hassasOnay: false,
    hassasOnayGuncelle: vi.fn(),
    hassasAcik: false,
    indirebilir: true,
    ilerleme: null,
    indiriliyor: false,
    indir: vi.fn(),
    iptal: vi.fn(),
    saglikKilitli: false,
    ...overrides,
  };
}

async function renderBolum(durum: UseOkulPaketiSonuc) {
  const router = createMemoryRouter(
    [{ path: '/', element: <OkulVeriPaketiBolumu durum={durum} /> }],
    { initialEntries: ['/'] },
  );
  const utils = render(<RouterProvider router={router} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: new RegExp(METIN.baslik) }));
  return utils;
}

describe('OkulVeriPaketiBolumu', () => {
  it('varsayılan KAPALI — aria-expanded=false ve paket kutuları görünmez', () => {
    const router = createMemoryRouter(
      [{ path: '/', element: <OkulVeriPaketiBolumu durum={fikstur()} /> }],
      { initialEntries: ['/'] },
    );
    render(<RouterProvider router={router} />);

    const dugme = screen.getByRole('button', { name: new RegExp(METIN.baslik) });
    expect(dugme).toHaveAttribute('aria-expanded', 'false');
    // katlanir-bolum.test.tsx İLE AYNI kalıp — `queryByText` `hidden`
    // attribute'unu YOK SAYAR (DOM Testing Library metin varlığını
    // görünürlükten BAĞIMSIZ ölçer), bu yüzden içeriğin gerçekten
    // kapalı olduğunun kanıtı `hidden` attribute'unun kendisidir.
    expect(document.getElementById('ayar-okul-veri-paketi-icerik')).toHaveAttribute('hidden');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('on paket kutusu, kendi Türkçe adlarıyla render olur', async () => {
    await renderBolum(fikstur());

    for (const kimlik of PAKET_KIMLIKLERI) {
      expect(screen.getByText(METIN.paketler[kimlik])).toBeInTheDocument();
    }
  });

  it('hassas.tckn açıkken uyarı metni + onay kutusu görünür', async () => {
    await renderBolum(
      fikstur({
        secim: { paketler: [...PAKET_KIMLIKLERI], hassas: { tckn: true, saglik: false } },
        hassasAcik: true,
      }),
    );

    expect(screen.getByText(METIN.hassas.uyari)).toBeInTheDocument();
    expect(screen.getByText(METIN.hassas.onay)).toBeInTheDocument();
  });

  it('hassas kutular kapalıyken onay kutusu GÖRÜNMEZ', async () => {
    await renderBolum(fikstur());

    expect(screen.queryByText(METIN.hassas.onay)).not.toBeInTheDocument();
  });

  it('hassas açık + onay yokken indir düğmesi disabled', async () => {
    await renderBolum(
      fikstur({
        secim: { paketler: [...PAKET_KIMLIKLERI], hassas: { tckn: true, saglik: false } },
        hassasAcik: true,
        hassasOnay: false,
        indirebilir: false,
      }),
    );

    expect(screen.getByRole('button', { name: METIN.indir })).toBeDisabled();
  });

  it('indiriliyor=true + ilerleme → IlerlemeCubugu (progressbar) doğru etiketle görünür', async () => {
    await renderBolum(
      fikstur({
        indiriliyor: true,
        indirebilir: false,
        ilerleme: { adim: 'ogrenciler', sayfaId: 'ogrenciler.children', yuzde: 42 },
      }),
    );

    const cubuk = screen.getByRole('progressbar');
    expect(cubuk).toHaveAttribute('aria-valuenow', '42');
    expect(cubuk).toHaveAttribute('aria-label', METIN.ilerleme(METIN.paketler.ogrenciler, 42));
  });

  it('iptal düğmesine tıklayınca durum.iptal çağrılır', async () => {
    const user = userEvent.setup();
    const iptalMock = vi.fn();
    await renderBolum(
      fikstur({
        indiriliyor: true,
        indirebilir: false,
        ilerleme: { adim: 'veliler', yuzde: 10 },
        iptal: iptalMock,
      }),
    );

    await user.click(screen.getByRole('button', { name: METIN.iptal }));

    expect(iptalMock).toHaveBeenCalledTimes(1);
  });

  // Y6-7 kartı K-Y6-20 envanter 8 — disk şifrelemesi açık değilken "Sağlık" seçeneği işaretlenemez ve yanında kilit
  // notu görünür; öbür seçenekler ve "İndir" çalışır.
  it('envanter 8: saglikKilitli iken Sağlık kutusu kapalı ve kilit notu görünür; TCKN ve indir çalışır', async () => {
    const user = userEvent.setup();
    const indirMock = vi.fn();
    await renderBolum(fikstur({ saglikKilitli: true, indir: indirMock }));

    expect(screen.getByRole('checkbox', { name: METIN.hassas.saglik })).toBeDisabled();
    expect(screen.getByText(MASAUSTU_METIN.diskSifreleme.secenekKilitli)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: METIN.hassas.tckn })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: METIN.indir }));
    expect(indirMock).toHaveBeenCalledTimes(1);
  });

  it('saglikKilitli değilken Sağlık kutusu açık ve kilit notu yok', async () => {
    await renderBolum(fikstur());

    expect(screen.getByRole('checkbox', { name: METIN.hassas.saglik })).toBeEnabled();
    expect(screen.queryByText(MASAUSTU_METIN.diskSifreleme.secenekKilitli)).not.toBeInTheDocument();
  });
});
