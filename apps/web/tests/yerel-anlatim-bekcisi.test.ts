// apps/web/tests/yerel-anlatim-bekcisi.test.ts — Y7-5 yerel anlatım bekçisi (K-Y7-23).
//
// İLK ADIM tek bir Windows bilgisayarında çalışan yerel uygulamadır; ekran metinleri internet
// bağlantısından, tarayıcıdan, sayfa yenilemekten ya da sunucudan söz etmez. Y7-5 web döneminden kalan bu
// cümleleri yerel karşılıklarıyla değiştirdi; bu bekçi geri sızmalarını kalıcı denetler.
//
// Kapsam: `apps/web/src` altındaki bütün `messages.ts` sözlükleri, `routes/route-messages.ts` ve Yardım
// Merkezi içeriği (`features/help/icerik/*.ts`). Yorumlar muaftır (tarihçe anlatımı serbest); yorum
// ayıklama ortak yardımcıdadır (`kalinti-tarama.ts`). `sunucuKodlari` bir anahtar adıdır, ekranda
// görünmez; desen onu dışarıda bırakır.
//
// Tek muafiyet IZIN_LISTESI'dir: dosya + kalıp + gerekçe, en çok üç satır; her girdi en az bir gerçek
// eşleşme taşımak zorundadır (bayat izin kırmızıdır).
import { describe, it, expect } from 'vitest';
import { eslesenSatirlar, ihlalMesaji, yolNormalle, type Ihlal } from './kalinti-tarama';

// vite:import-glob seçenekleri satır-içi obje literal İSTER; bu yüzden her kapsam ayrı glob çağrısıdır.
const SOZLUKLER = import.meta.glob('/src/**/messages.ts', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const ROTA_SOZLUGU = import.meta.glob('/src/routes/route-messages.ts', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const YARDIM_ICERIGI = import.meta.glob('/src/features/help/icerik/*.ts', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;

const KAYNAKLAR: Record<string, string> = { ...SOZLUKLER, ...ROTA_SOZLUGU, ...YARDIM_ICERIGI };

// Kalıplar ayrı tutulur: izin listesi girdisi tek kalıba bağlanır. `g` bayrağı YOK (ortak yardımcı
// sözleşmesi). Ortak yardımcı satırı bir de Türkçe küçültülmüş hâliyle sınar; bu yüzden `sunucuKodlari`
// istisnası iki yazımı da kapsar.
const KALIPLAR: Readonly<Record<string, RegExp>> = {
  adres: /https?:\/\//,
  tarayici: /[Tt]arayıcı/,
  cevrimici: /[Çç]evrimiçi/,
  internet: /[İi]nternet/,
  sunucu: /[Ss]unucu(?![Kk]odlari)/,
  baglantiKontrol: /[Bb]ağlantınızı kontrol/,
  sayfaYenile: /[Ss]ayfayı yenile/,
};

interface IzinGirdisi {
  dosya: string;
  kalip: keyof typeof KALIPLAR;
  gerekce: string;
}

// Bugün boş: "Giriş yöntemi" kartı ve kurulum sihirbazı metinleri kalıplara uymuyor; kura `baglanti`
// eşlemesi genel ağ hatası olduğu için yerel cümleyle değişti (kart A4, T5 notu).
const IZIN_LISTESI: readonly IzinGirdisi[] = [];

function taranacakDosyalar(): Array<[string, string]> {
  return Object.entries(KAYNAKLAR).map(([anahtar, icerik]) => [yolNormalle(anahtar), icerik]);
}

function ihlaller(): Ihlal[] {
  const sonuc: Ihlal[] = [];
  for (const [yol, icerik] of taranacakDosyalar()) {
    for (const [ad, desen] of Object.entries(KALIPLAR)) {
      const izinli = IZIN_LISTESI.some((g) => g.dosya === yol && g.kalip === ad);
      if (izinli) continue;
      for (const x of eslesenSatirlar(yol, icerik, desen)) {
        if (!sonuc.some((y) => y.dosya === x.dosya && y.satir === x.satir)) sonuc.push(x);
      }
    }
  }
  return sonuc.sort((a, b) => (a.dosya === b.dosya ? a.satir - b.satir : a.dosya < b.dosya ? -1 : 1));
}

describe('yerel anlatım bekçisi (Y7-5)', () => {
  it('kör tarama sigortası: en az 30 dosya taranır, Yardım Merkezi ve rota sözlüğü dahil', () => {
    const yollar = taranacakDosyalar().map(([yol]) => yol);
    expect(yollar.length).toBeGreaterThanOrEqual(30);
    expect(yollar).toContain('apps/web/src/routes/route-messages.ts');
    expect(yollar).toContain('apps/web/src/features/help/icerik/konular-yonetici.ts');
    expect(yollar).toContain('apps/web/src/features/lottery/sahne/messages.ts');
  });

  it('ekran metinlerinde internet, tarayıcı, sunucu, sayfa yenileme ve dış adres anlatımı yok', () => {
    const bulunan = ihlaller();
    expect(bulunan, ihlalMesaji('Web dönemi anlatımı', bulunan)).toEqual([]);
  });

  it('izin listesi en çok üç satırdır, her girdi gerekçelidir ve gerçek bir eşleşme taşır', () => {
    expect(IZIN_LISTESI.length).toBeLessThanOrEqual(3);
    const dosyalar = new Map(taranacakDosyalar());
    for (const g of IZIN_LISTESI) {
      expect(g.gerekce.trim().length).toBeGreaterThan(0);
      const icerik = dosyalar.get(g.dosya);
      expect(icerik, `izinli dosya taranmıyor: ${g.dosya}`).toBeDefined();
      expect(eslesenSatirlar(g.dosya, icerik ?? '', KALIPLAR[g.kalip]).length, `bayat izin: ${g.dosya}`).toBeGreaterThan(0);
    }
  });

  it('öz-test: kalıplar web dönemi cümlelerini yakalar, yorumu ve sunucuKodlari anahtarını yakalamaz', () => {
    const ornek = [
      "a: 'Bağlantınızı kontrol edip tekrar deneyin.',",
      "b: 'Tarayıcı pano erişimine izin vermiyor olabilir.',",
      "c: 'İnternet bağlantısı yok görünüyor.',",
      "d: 'Sayfayı yenileyip tekrar deneyin.',",
      "e: 'sunucu tarafında otomatik doldurulur',",
      "f: 'https://ornek.test',",
      "g: 'çevrimiçi',",
      '// sunucu tarafında üretilir (yorum)',
      'sunucuKodlari: {',
      "h: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',",
    ].join('\n');
    const bulunan = new Set<number>();
    for (const desen of Object.values(KALIPLAR)) {
      for (const x of eslesenSatirlar('ornek/messages.ts', ornek, desen)) bulunan.add(x.satir);
    }
    expect([...bulunan].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});
