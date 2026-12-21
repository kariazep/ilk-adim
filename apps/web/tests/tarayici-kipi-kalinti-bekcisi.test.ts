// apps/web/tests/tarayici-kipi-kalinti-bekcisi.test.ts — Y7-7 tarayıcı kipi kalıntı bekçisi (G10).
//
// Y7-7'de ürünün tarayıcı kipi söküldü: giriş ekranı ve giriş sonrası sayfalar (kurulum, okulsuz hesap,
// hukuki onay, davet), çıkış düğmesi ve ortam değişkeniyle kurulan web istemcisi. Ürün yalnız masaüstü
// köprüsüyle çalışır. Bu bekçi sökümün geri sızmasını kalıcı denetler: KAPSAMLAR'daki kaynaklarda, YORUM
// DIŞI satırlarda DESENLER'den birine uyan satır kalmaz. Yorumlar muaftır (tarihçe anlatımı serbest);
// dize, test başlığı ve değişken adı yorum DEĞİLDİR ve taranır.
//
// İzin listesi YOKTUR (kart kararı G10: boş). Tarama kalıbı öbür kalıntı bekçileriyle aynıdır: kapsam
// satır-içi seçenekli glob çağrılarıyla ham metin olarak okunur; yorum ayıklama ve ihlal bulma ortak
// yardımcıdadır (`kalinti-tarama.ts`, Node dosya modülü kullanılmaz).
import { describe, it, expect } from 'vitest';
import {
  yolNormalle,
  eslesenSatirlar as ortakEslesenSatirlar,
  ihlalBul as ortakIhlalBul,
  ihlalMesaji,
  type Ihlal,
} from './kalinti-tarama';

// ---- Kapsam -----------------------------------------------------------------------------------
// Desen kökleri: '/...' = apps/web kökü; '../../../...' = bu dosyadan repo kökü. vite:import-glob
// seçenekleri satır-içi obje literal İSTER (sabite alınamaz); bu yüzden her kapsam ayrı glob çağrısıdır.
const WEB_SRC = import.meta.glob('/src/**/*.{ts,tsx}', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const MASAUSTU_SRC = import.meta.glob('../../../apps/desktop/src/**/*.{ts,tsx}', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;

interface Kapsam {
  ad: string;
  kaynaklar: Record<string, string>;
  /** Boş / daralmış glob "temiz" değil "kör" demektir: dosya sayısı bu tabanın altına inemez (geniş paylı). */
  taban: number;
}

// Tabanlar Y7-7 sökümünden sonra ölçüldü (web 560, masaüstü 69) ve geniş paylı yazıldı.
const KAPSAMLAR: readonly Kapsam[] = [
  { ad: 'apps/web/src', kaynaklar: WEB_SRC, taban: 500 },
  { ad: 'apps/desktop/src', kaynaklar: MASAUSTU_SRC, taban: 60 },
];

// ---- Desenler ---------------------------------------------------------------------------------
// Her girdi bir düzenli ifade parçası ve onun yakalaması gereken gerçekçi bir kod örneğidir. Parçalar
// `|` ile tek ifadede birleşir, büyük / küçük harf DUYARLI; `g` bayrağı YOK (ortak yardımcının sözleşmesi).
const DESENLER: readonly { kaynak: string; ornek: string }[] = [
  { kaynak: '/login', ornek: "navigate('/login', { replace: true });" },
  { kaynak: 'signInWithPassword', ornek: 'await supabase.auth.signInWithPassword({ email, password });' },
  { kaynak: 'auth\\.signOut', ornek: 'await supabase.auth.signOut();' },
  { kaynak: 'VITE_', ornek: 'const url = import.meta.env.VITE_SUPABASE_URL;' },
  { kaynak: '/no-organization', ornek: '<Navigate to="/no-organization" replace />' },
  { kaynak: '/auth/hukuki-onay', ornek: "{ path: '/auth/hukuki-onay', element: <HukukiOnayPage /> }" },
  { kaynak: '/invite/', ornek: "{ path: '/invite/:token', element: <DavetSayfasi /> }" },
];

const SOZCUK_KUMESI = new RegExp(DESENLER.map((d) => d.kaynak).join('|'));
const IZINSIZ: ReadonlySet<string> = new Set();

// ---- Ortak yardımcıya bağlama -----------------------------------------------------------------
// Vite, `../../../apps/desktop/…` glob anahtarını `../../desktop/…` olarak kısaltır; ortak yardımcının yol
// normalleştirmesi bu biçimi tanımaz, bu yüzden masaüstü anahtarı burada depo-göreli yola çevrilir.
const MASAUSTU_ONEKI = '../../desktop/';
const depoYolu = (anahtar: string): string =>
  anahtar.startsWith(MASAUSTU_ONEKI) ? `apps/desktop/${anahtar.slice(MASAUSTU_ONEKI.length)}` : yolNormalle(anahtar);

const eslesenSatirlar = (yol: string, icerik: string): Ihlal[] => ortakEslesenSatirlar(yol, icerik, SOZCUK_KUMESI);
const ihlalBul = (k: Record<string, string>): Ihlal[] => {
  const normal: Record<string, string> = {};
  for (const [anahtar, icerik] of Object.entries(k)) normal[depoYolu(anahtar)] = icerik;
  return ortakIhlalBul(normal, SOZCUK_KUMESI, IZINSIZ, IZINSIZ);
};

/** Tüm kapsamlar, anahtarları depo-göreli yola çevrilmiş tek harita. */
const TUM_ICERIK: Record<string, string> = {};
for (const kapsam of KAPSAMLAR) {
  for (const [anahtar, icerik] of Object.entries(kapsam.kaynaklar)) {
    TUM_ICERIK[depoYolu(anahtar)] = icerik;
  }
}

describe('tarayıcı kipi kalıntı bekçisi (Y7-7)', () => {
  it('kapsam özdenetimi: her glob gerçekten dosya buluyor', () => {
    for (const kapsam of KAPSAMLAR) {
      const sayi = Object.keys(kapsam.kaynaklar).length;
      expect(sayi, `${kapsam.ad}: ${sayi} dosya, taban ${kapsam.taban}`).toBeGreaterThanOrEqual(kapsam.taban);
    }
    expect(Object.keys(TUM_ICERIK).some((y) => y.startsWith('apps/desktop/src/'))).toBe(true);
  });

  it('öz-test: her desen kendi örneğini yakalar', () => {
    expect(DESENLER).toHaveLength(7);
    for (const { kaynak, ornek } of DESENLER) {
      expect(new RegExp(kaynak).test(ornek), `${kaynak} ← ${ornek}`).toBe(true);
      expect(eslesenSatirlar('apps/web/src/ornek.tsx', `${ornek}\n`), ornek).toHaveLength(1);
    }
  });

  it('öz-test: kod satırındaki desen yakalanır; // ve /* */ yorumlarındaki yakalanmaz', () => {
    const sahte: Record<string, string> = {
      '/src/kod.ts': "export const a = '/login';\nexport const b = 1;\n",
      '/src/satir-yorumu.ts': '// /no-organization\nexport const b = 1; // auth.signOut\n',
      '/src/blok-yorumu.tsx': '/* VITE_SUPABASE_URL\n   /invite/x */\nexport const x = <p>{/* /login */}</p>;\n',
      '../../desktop/src/ana/a.ts': "const y = new Set(['/acilis.html', '/login']);\n",
    };
    const bulunan = ihlalBul(sahte).map((x) => ({ dosya: x.dosya, satir: x.satir }));
    expect(bulunan).toEqual([
      { dosya: 'apps/desktop/src/ana/a.ts', satir: 1 },
      { dosya: 'apps/web/src/kod.ts', satir: 1 },
    ]);
  });

  it('öz-test: yaşayan adlar yakalanmaz', () => {
    // Desenlerin bugün yaşayan koddaki komşuları: biri yakalanırsa desen daraltılır.
    const yasayanAdlar = [
      "window.location.assign('/acilis.html')",
      "supabase.auth.onAuthStateChange((olay) => olay === 'SIGNED_OUT')",
      'import.meta.env.DEV',
      "{ path: '/lottery/sahne/:lotteryId' }",
      "navigate('/settings/hesabim/profil')",
    ];
    expect(yasayanAdlar).toHaveLength(5);
    for (const ad of yasayanAdlar) {
      expect(eslesenSatirlar('apps/web/src/yasayan.ts', `${ad}\n`), ad).toEqual([]);
    }
  });

  it('apps/web/src ve apps/desktop/src: yorum dışı tarayıcı kipi kalıntısı yok (izin listesi boş)', () => {
    const ihlaller = ihlalBul(TUM_ICERIK);
    expect(ihlaller, ihlalMesaji('tarayıcı kipi kalıntısı', ihlaller)).toEqual([]);
  });
});
