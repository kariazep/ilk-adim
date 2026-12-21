// apps/web/tests/features/guardians/veli-duzenle-dialog.test.tsx — G68-C2
// Görev 2 (Sonnet-B; C1 Opus bulgusu 5). `VeliDuzenleDialog` SAF bir
// bileşendir (mutasyonu KENDİSİ çağırmaz, yalnız `onKaydet` callback'i alır)
// — provider gerekmez. Kalıp: kisi-listesi.test.tsx AYNEN (Radix Dialog
// jsdom polyfill bloğu dahil).
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { VeliDuzenleDialog } from '../../../src/features/guardians/components/veli-duzenle-dialog';
import { GUARDIANS_METIN } from '../../../src/features/guardians/messages';
import type { GuardianRow } from '../../../src/features/guardians/api';

if (!window.HTMLElement.prototype.hasPointerCapture) {
  window.HTMLElement.prototype.hasPointerCapture = () => false;
}
if (!window.HTMLElement.prototype.releasePointerCapture) {
  window.HTMLElement.prototype.releasePointerCapture = () => {};
}
if (!window.HTMLElement.prototype.setPointerCapture) {
  window.HTMLElement.prototype.setPointerCapture = () => {};
}
if (!window.HTMLElement.prototype.scrollIntoView) {
  window.HTMLElement.prototype.scrollIntoView = () => {};
}

const G = GUARDIANS_METIN;

function veli(overrides: Partial<GuardianRow> = {}): GuardianRow {
  return {
    id: 'g1',
    fullName: 'Ayşe Yılmaz',
    phone: '05551234567',
    email: 'ayse@ornek.com',
    address: 'Eski adres',
    cocuklar: [],
    createdAt: '2026-09-01T10:00:00Z',
    ...overrides,
  };
}

function alanBul(etiket: string) {
  return screen.getByLabelText(etiket, { exact: false });
}

describe('VeliDuzenleDialog', () => {
  it('1) prefill — veli değişince (dialog açıkken) alanlar form.reset ile güncellenir', () => {
    const veliA = veli({ fullName: 'Ayşe Yılmaz', phone: '05551234567', email: 'ayse@ornek.com', address: 'Adres A' });
    const { rerender } = render(
      <VeliDuzenleDialog open onOpenChange={vi.fn()} veli={veliA} loading={false} onKaydet={vi.fn()} />,
    );
    expect(alanBul(G.duzenle.alanlar.adSoyad.etiket)).toHaveValue('Ayşe Yılmaz');
    expect(alanBul(G.duzenle.alanlar.telefon.etiket)).toHaveValue('05551234567');
    expect(alanBul(G.duzenle.alanlar.eposta.etiket)).toHaveValue('ayse@ornek.com');
    expect(alanBul(G.duzenle.alanlar.adres.etiket)).toHaveValue('Adres A');

    const veliB = veli({ id: 'g2', fullName: 'Mehmet Kaya', phone: '05559876543', email: null, address: null });
    rerender(<VeliDuzenleDialog open onOpenChange={vi.fn()} veli={veliB} loading={false} onKaydet={vi.fn()} />);
    expect(alanBul(G.duzenle.alanlar.adSoyad.etiket)).toHaveValue('Mehmet Kaya');
    expect(alanBul(G.duzenle.alanlar.telefon.etiket)).toHaveValue('05559876543');
    expect(alanBul(G.duzenle.alanlar.eposta.etiket)).toHaveValue('');
    expect(alanBul(G.duzenle.alanlar.adres.etiket)).toHaveValue('');
  });

  it('2) doğrulama — adKisa + telefonBicim + epostaBicim + adresUzun mesajları render edilir, onKaydet ÇAĞRILMAZ', async () => {
    const user = userEvent.setup();
    const onKaydet = vi.fn();
    render(<VeliDuzenleDialog open onOpenChange={vi.fn()} veli={veli()} loading={false} onKaydet={onKaydet} />);

    const adSoyadInput = alanBul(G.duzenle.alanlar.adSoyad.etiket);
    await user.clear(adSoyadInput);
    await user.type(adSoyadInput, 'A');

    const telefonInput = alanBul(G.duzenle.alanlar.telefon.etiket);
    await user.clear(telefonInput);
    await user.type(telefonInput, '123');

    const epostaInput = alanBul(G.duzenle.alanlar.eposta.etiket);
    await user.clear(epostaInput);
    await user.type(epostaInput, 'gecersiz-eposta');

    // 501 karakter — userEvent.type tuş-tuş simüle eder (yavaş), tek işlemlik
    // fireEvent.change ile doğrudan değer atanır (RHF Controller'ın field.onChange'i
    // native change olayını dinler, `{...field}` spread'i üzerinden).
    const adresInput = alanBul(G.duzenle.alanlar.adres.etiket);
    fireEvent.change(adresInput, { target: { value: 'a'.repeat(501) } });

    await user.click(screen.getByRole('button', { name: G.duzenle.kaydet }));

    expect(await screen.findByText(G.duzenle.dogrulama.adKisa)).toBeInTheDocument();
    expect(screen.getByText(G.duzenle.dogrulama.telefonBicim)).toBeInTheDocument();
    // G68-D-1 (C2-düşük) — şema artık e-posta dalı için KENDİ mesajını
    // (`dogrulama.epostaBicim`) üretir (bkz. test 6, TAM metin karşılaştırır);
    // bu test yalnız alt-dize eşleşmesiyle geriye dönük uyumlu kalır.
    expect(screen.getByText(/e-posta adresi girin/)).toBeInTheDocument();
    expect(screen.getByText(G.duzenle.dogrulama.adresUzun)).toBeInTheDocument();
    expect(onKaydet).not.toHaveBeenCalled();
  });

  it('3) geçerli gönderim → onKaydet trim edilmiş fullName/address, boş email null olarak gider', async () => {
    const user = userEvent.setup();
    const onKaydet = vi.fn();
    const mevcutVeli = veli({ fullName: 'Zeynep Ak', phone: '05551112233', email: 'zeynep@ornek.com', address: 'Eski adres' });
    render(<VeliDuzenleDialog open onOpenChange={vi.fn()} veli={mevcutVeli} loading={false} onKaydet={onKaydet} />);

    const adSoyadInput = alanBul(G.duzenle.alanlar.adSoyad.etiket);
    await user.clear(adSoyadInput);
    await user.type(adSoyadInput, '  Zeynep Aktaş  ');

    const epostaInput = alanBul(G.duzenle.alanlar.eposta.etiket);
    await user.clear(epostaInput);

    const adresInput = alanBul(G.duzenle.alanlar.adres.etiket);
    await user.clear(adresInput);
    await user.type(adresInput, '  Yeni adres  ');

    await user.click(screen.getByRole('button', { name: G.duzenle.kaydet }));

    await waitFor(() =>
      expect(onKaydet).toHaveBeenCalledWith({
        fullName: 'Zeynep Aktaş',
        phone: '05551112233',
        email: null,
        address: 'Yeni adres',
      }),
    );
  });

  it('4) Vazgeç → onOpenChange(false)', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<VeliDuzenleDialog open onOpenChange={onOpenChange} veli={veli()} loading={false} onKaydet={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: G.duzenle.vazgec }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('5) loading=true iken Kaydet butonu disabled ve aria-busy olur', () => {
    render(<VeliDuzenleDialog open onOpenChange={vi.fn()} veli={veli()} loading onKaydet={vi.fn()} />);
    // RegExp — Button `loading` iken erişilebilir ada bir sr-only "Yükleniyor"
    // span'i eklenir (button.tsx), tam ad "YükleniyorKaydet" olur (aralarında
    // boşluk YOK); `getByRole`'ün `name` seçeneği `ByRoleOptions`ta bir
    // `exact` bayrağı TAŞIMAZ (o yalnız getByText/getByLabelText'te var) —
    // kısmi eşleşme için RegExp gerekir.
    const kaydetButton = screen.getByRole('button', { name: /Kaydet/ });
    expect(kaydetButton).toBeDisabled();
    expect(kaydetButton).toHaveAttribute('aria-busy', 'true');
  });

  it('6) geçersiz e-posta → dogrulama.epostaBicim TAM metni görünür (artık ölü değil), onKaydet ÇAĞRILMAZ; DialogDescription (duzenle.aciklama) görünür', async () => {
    const user = userEvent.setup();
    const onKaydet = vi.fn();
    render(<VeliDuzenleDialog open onOpenChange={vi.fn()} veli={veli()} loading={false} onKaydet={onKaydet} />);

    expect(screen.getByText(G.duzenle.aciklama)).toBeInTheDocument();

    const epostaInput = alanBul(G.duzenle.alanlar.eposta.etiket);
    await user.clear(epostaInput);
    await user.type(epostaInput, 'gecersiz');

    await user.click(screen.getByRole('button', { name: G.duzenle.kaydet }));

    expect(await screen.findByText(G.duzenle.dogrulama.epostaBicim)).toBeInTheDocument();
    expect(onKaydet).not.toHaveBeenCalled();
  });
});
