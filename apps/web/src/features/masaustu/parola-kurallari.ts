import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import type { KilitHatasi } from '@shared/masaustu-kopru';
import { MASAUSTU_METIN } from './messages';

// features/masaustu/parola-kurallari.ts — Y6-6 kartı G5 ve A7: uygulama parolasının arayüzdeki kuralı ve kilit
// formlarının şemaları. Kural tek: 8 – 128 karakter (JavaScript `length`), başka kural yok, boşluk KIRPILMAZ. Ana
// süreç aynı kuralı ayrıca doğrular (arayüze güvenmez); buradaki denetim yalnız gereksiz deneme yapılmasın diye
// köprüden önce çalışır. Boş alanlarda zod'un Türkçe varsayılan mesajı kullanılır (kapı sayfasında `z.config(tr())`).

export const PAROLA_EN_AZ = 8;
export const PAROLA_EN_COK = 128;

const { parola: P } = MASAUSTU_METIN;

export const parolaSemasi = z.string().min(PAROLA_EN_AZ, P.kisa(PAROLA_EN_AZ)).max(PAROLA_EN_COK, P.uzun(PAROLA_EN_COK));

// Boş olmayan dize: geçerli parola ve kurtarma anahtarı alanları (biçimi ana süreç denetler).
const dolu = z.string().min(1);

export const parolaBelirlemeSemasi = z
  .object({ parola: parolaSemasi, parolaTekrar: z.string() })
  .refine((d) => d.parola === d.parolaTekrar, { path: ['parolaTekrar'], message: P.eslesmiyor });
export type ParolaBelirlemeGirdisi = z.infer<typeof parolaBelirlemeSemasi>;

export const kilitSemasi = z.object({ parola: dolu });
export type KilitGirdisi = z.infer<typeof kilitSemasi>;

export const kurtarmaSemasi = z
  .object({ anahtar: dolu, yeniParola: parolaSemasi, yeniParolaTekrar: z.string() })
  .refine((d) => d.yeniParola === d.yeniParolaTekrar, { path: ['yeniParolaTekrar'], message: P.eslesmiyor });
export type KurtarmaGirdisi = z.infer<typeof kurtarmaSemasi>;

export const sirKurtarmaSemasi = z.object({ anahtar: dolu });
export type SirKurtarmaGirdisi = z.infer<typeof sirKurtarmaSemasi>;

export const parolaDegistirmeSemasi = z
  .object({ eski: dolu, yeni: parolaSemasi, yeniTekrar: z.string() })
  .refine((d) => d.yeni === d.yeniTekrar, { path: ['yeniTekrar'], message: P.eslesmiyor });
export type ParolaDegistirmeGirdisi = z.infer<typeof parolaDegistirmeSemasi>;

// A9: 60 sn ve üstü yukarı yuvarlanmış dakika, altı saniye.
export function beklemeSuresiMetni(sn: number): string {
  const { kilit } = MASAUSTU_METIN;
  return sn >= 60 ? kilit.dakika(Math.ceil(sn / 60)) : kilit.saniye(sn);
}

// Köprü hatasının ekranda nasıl görüneceği (kilit ekranı, kurtarma formu ve Ayarlar aynı kuralla):
// yanlış metni ekrana göre değişir (parola / kurtarma anahtarı / geçerli parola): `yanlis(kalanDeneme)` beklemeye
// deneme kaldıkça, `yanlisSon` bekleme başlayınca (A9: kilit ekranında `yanlisBekle` + bekleme metni birlikte).
// `beklemeSn` > 0 olan her sonuç formu bekleme bitene dek kapatır.
export interface HataGorunumu {
  hata: string | null;
  beklemeSn: number;
}

export function kilitHatasiGorunumu(
  sonuc: KilitHatasi,
  metin: { yanlis: (kalanDeneme: number) => string; yanlisSon: string; genel: string },
): HataGorunumu {
  switch (sonuc.hata) {
    case 'yanlis':
      return sonuc.kalanDeneme > 0
        ? { hata: metin.yanlis(sonuc.kalanDeneme), beklemeSn: sonuc.beklemeSn }
        : { hata: metin.yanlisSon, beklemeSn: sonuc.beklemeSn };
    case 'bekle':
      return { hata: null, beklemeSn: sonuc.beklemeSn };
    default:
      return { hata: metin.genel, beklemeSn: 0 };
  }
}

// Kilit formlarının ortak gönderim düzeni (A7): çift gönderim kilidi (istek sürerken `gonderiliyor`, ikinci çağrı
// yutulur) · köprü fırlatırsa `bilinmeyen` gibi işlenir · bekleme sürerken gönderim yapılmaz ve geri sayım saniyede bir
// iner. `basarida: 'tut'` (varsayılan) başarıdan sonra formu meşgul bırakır: kapı durumu yeniden okuyup ekranı
// değiştirene dek ikinci deneme gitmez. Aynı ekranda kalan form (`'birak'`) yeniden kullanılabilir.
export function useKilitDenemesi(baslangicBeklemeSn: number) {
  const [kalanSn, setKalanSn] = useState(() => Math.max(0, Math.ceil(baslangicBeklemeSn)));
  const [hata, setHata] = useState<string | null>(null);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const ucusta = useRef(false);

  // Tek aralık zamanlayıcısı: bekleme sürdükçe saniyede bir iner, sıfırda kendini kapatır.
  const sayiyor = kalanSn > 0;
  useEffect(() => {
    if (!sayiyor) return;
    const zamanlayici = setInterval(() => setKalanSn((k) => Math.max(0, k - 1)), 1000);
    return () => clearInterval(zamanlayici);
  }, [sayiyor]);

  async function dene<S extends { tamam: true }>(
    cagri: () => Promise<S | KilitHatasi>,
    metin: { yanlis: (kalanDeneme: number) => string; yanlisSon: string; genel: string },
    basarida: 'tut' | 'birak' = 'tut',
  ): Promise<S | null> {
    if (ucusta.current || kalanSn > 0) return null;
    ucusta.current = true;
    setGonderiliyor(true);
    setHata(null);
    let sonuc: S | KilitHatasi;
    try {
      sonuc = await cagri();
    } catch {
      sonuc = { tamam: false, hata: 'bilinmeyen' };
    }
    if (sonuc.tamam && basarida === 'tut') return sonuc;
    ucusta.current = false;
    setGonderiliyor(false);
    if (sonuc.tamam) return sonuc;
    const gorunum = kilitHatasiGorunumu(sonuc, metin);
    setHata(gorunum.hata);
    if (gorunum.beklemeSn > 0) setKalanSn(Math.ceil(gorunum.beklemeSn));
    return null;
  }

  return { kalanSn, hata, setHata, gonderiliyor, dene };
}
