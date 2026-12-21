// apps/web/tests/features/masaustu/kilit-ayarlari-bolumu.test.tsx
// Y6-6 kartı A8 — KilitAyarlariBolumu (Hesabım → Profil, yalnız masaüstünde): geçerli parola + yeni parola + tekrar
// → `parolaDegistir`; "Kullanılmadığında kilitle" seçimi → `kilitAyariYaz`. `kilitAyari()` `null` → hata durumu.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { IlkadimKoprusu, KilitAyari, KilitSonucu } from '@shared/masaustu-kopru';

vi.mock('../../../src/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { toast } from '../../../src/components/ui/toast';
import { KilitAyarlariBolumu } from '../../../src/features/masaustu/kilit-ayarlari-bolumu';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';
import { aramaEslesenler } from '../../../src/features/settings/ayar-dizini';

const A = MASAUSTU_METIN.ayar;
const L = MASAUSTU_METIN.kilit;
const P = MASAUSTU_METIN.parola;
const ESKI = 'eski parola 11';
const YENI = 'yeni parola 22';

type KilitKoprusu = Pick<
  IlkadimKoprusu,
  'parolaDegistir' | 'kilitAyari' | 'kilitAyariYaz' | 'kurtarmaYenilemeHazirla' | 'kurtarmaYenilemeOnayla'
>;

function kur({
  ayar = async () => ({ bostaDakika: 10 }),
  degistir = async () => ({ tamam: true }),
  yaz = async () => true,
}: {
  ayar?: () => Promise<KilitAyari | null>;
  degistir?: (g: { eski: string; yeni: string }) => Promise<KilitSonucu>;
  yaz?: (a: KilitAyari) => Promise<boolean>;
} = {}) {
  const kopru = {
    kilitAyari: vi.fn(ayar),
    parolaDegistir: vi.fn(degistir),
    kilitAyariYaz: vi.fn(yaz),
    kurtarmaYenilemeHazirla: vi.fn(async () => ({ tamam: true as const, kurtarmaAnahtari: 'AAAA-BBBB' })),
    kurtarmaYenilemeOnayla: vi.fn(async () => true),
  } satisfies KilitKoprusu;
  const user = userEvent.setup();
  render(<KilitAyarlariBolumu kopru={kopru} />);
  return { user, kopru };
}

async function formuDoldur(user: ReturnType<typeof userEvent.setup>, yeni = YENI, tekrar = yeni) {
  await user.type(await screen.findByLabelText(A.eskiParola, { selector: 'input' }), ESKI);
  await user.type(screen.getByLabelText(A.yeniParola, { selector: 'input' }), yeni);
  await user.type(screen.getByLabelText(A.yeniParolaTekrar, { selector: 'input' }), tekrar);
}
const degistirDugmesi = () => screen.getByRole('button', { name: new RegExp(A.parolaDegistir) });

beforeEach(() => {
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
});

describe('KilitAyarlariBolumu', () => {
  it('Y8-3 G17: parola alanı kurtarma anahtarını da yenilemeyi önerir; "Kurtarma anahtarını yenile" düğmesi kartta', async () => {
    const { kopru } = kur();
    expect(await screen.findByText(MASAUSTU_METIN.kurtarmaYenileme.parolaOnerisi)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: MASAUSTU_METIN.kurtarmaYenileme.dugme })).toBeInTheDocument();
    expect(kopru.kurtarmaYenilemeHazirla).not.toHaveBeenCalled();
  });

  it('açıklama görünür; kilitAyari değeri seçili gelir', async () => {
    kur({ ayar: async () => ({ bostaDakika: 15 }) });
    expect(screen.getByText(A.aciklama)).toBeInTheDocument();
    const secili = await screen.findByRole('radio', { name: A.bostaSecenek(15) });
    expect(secili).toBeChecked();
    expect(screen.getByRole('radio', { name: A.bostaSecenek(10) })).not.toBeChecked();
    expect(screen.getByRole('radiogroup', { name: A.bostaEtiket })).toBeInTheDocument();
    expect(screen.getByText(A.bostaAciklama)).toBeInTheDocument();
  });

  it('seçim değişince kilitAyariYaz({ bostaDakika }) ve bostaKaydedildi bildirimi', async () => {
    const { user, kopru } = kur();
    await user.click(await screen.findByRole('radio', { name: A.bostaSecenek(30) }));
    expect(kopru.kilitAyariYaz).toHaveBeenCalledWith({ bostaDakika: 30 });
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(A.bostaKaydedildi));
    expect(screen.getByRole('radio', { name: A.bostaSecenek(30) })).toBeChecked();
  });

  it('kilitAyariYaz false: hata bildirimi, önceki seçim geri gelir', async () => {
    const { user } = kur({ yaz: async () => false });
    await user.click(await screen.findByRole('radio', { name: A.bostaSecenek(5) }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(A.hata));
    expect(screen.getByRole('radio', { name: A.bostaSecenek(10) })).toBeChecked();
  });

  it('kilitAyari null: hata durumu, form yok', async () => {
    kur({ ayar: async () => null });
    expect(await screen.findByText(A.hata)).toBeInTheDocument();
    expect(screen.queryByLabelText(A.eskiParola, { selector: 'input' })).not.toBeInTheDocument();
  });

  it('kilitAyari fırlatırsa hata durumu', async () => {
    kur({
      ayar: async () => {
        throw new Error('kanal');
      },
    });
    expect(await screen.findByText(A.hata)).toBeInTheDocument();
  });

  it('parola formu: parolaDegistir({ eski, yeni }); başarıda parolaDegisti bildirimi ve form boş', async () => {
    const { user, kopru } = kur();
    await formuDoldur(user);
    await user.click(degistirDugmesi());
    expect(kopru.parolaDegistir).toHaveBeenCalledTimes(1);
    expect(kopru.parolaDegistir).toHaveBeenCalledWith({ eski: ESKI, yeni: YENI });
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(A.parolaDegisti));
    expect(screen.getByLabelText(A.eskiParola, { selector: 'input' })).toHaveValue('');
    expect(screen.getByLabelText(A.yeniParola, { selector: 'input' })).toHaveValue('');
    expect(screen.getByLabelText(A.yeniParolaTekrar, { selector: 'input' })).toHaveValue('');
  });

  it('kısa yeni parola: köprü çağrılmaz', async () => {
    const { user, kopru } = kur();
    await formuDoldur(user, 'kisa');
    await user.click(degistirDugmesi());
    expect(await screen.findByText(P.kisa(8))).toBeInTheDocument();
    expect(kopru.parolaDegistir).not.toHaveBeenCalled();
  });

  it('yanlis: eskiYanlis metni alert içinde', async () => {
    const { user } = kur({ degistir: async () => ({ tamam: false, hata: 'yanlis', kalanDeneme: 4, beklemeSn: 0 }) });
    await formuDoldur(user);
    await user.click(degistirDugmesi());
    expect(await screen.findByRole('alert')).toHaveTextContent(A.eskiYanlis);
    expect(screen.getByLabelText(A.eskiParola, { selector: 'input' })).toHaveValue('');
  });

  it('bekle: bekleme metni ve kapalı form', async () => {
    const { user } = kur({ degistir: async () => ({ tamam: false, hata: 'bekle', beklemeSn: 240 }) });
    await formuDoldur(user);
    await user.click(degistirDugmesi());
    expect(await screen.findByText(L.bekle(L.dakika(4)))).toBeInTheDocument();
    expect(degistirDugmesi()).toBeDisabled();
  });

  // Y7-7 (G6) — "Giriş yöntemi" kartı kalktı: kilit kartının çıpası `ayar-uygulama-kilidi`dir ve aramada köprüden
  // bağımsız olarak "Uygulama kilidi" adıyla bulunur; "Giriş yöntemi" araması kayıt bulmaz.
  it('ayar araması: "Uygulama kilidi" adıyla ayar-uygulama-kilidi çapası bulunur; "Giriş yöntemi" kaydı yok', () => {
    const sonuc = aramaEslesenler(A.baslik, 1).filter((s) => s.cipa === 'ayar-uygulama-kilidi');
    expect(sonuc).toHaveLength(1);
    expect(sonuc[0]).toMatchObject({ ad: A.baslik, aciklama: A.aciklama, sayfa: 'hesabim/profil' });
    expect(aramaEslesenler('Giriş yöntemi', 1)).toEqual([]);
  });

  it('bilinmeyen ya da köprü hatası: genel hata metni alert içinde', async () => {
    const { user } = kur({
      degistir: async () => {
        throw new Error('kanal');
      },
    });
    await formuDoldur(user);
    await user.click(degistirDugmesi());
    expect(await screen.findByRole('alert')).toHaveTextContent(A.hata);
  });
});
