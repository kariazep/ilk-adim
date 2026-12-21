// apps/web/tests/components/sekme-katalogu.test.ts — G113 Dalga 1 · T6 (Koşu 1c).
// SAF sekme kataloğunun (components/layout/sekme-katalogu.ts, React içermez) testleri: beş grup / 16 sekme (Y4-3: yoklama grubuna Mazeret Kayıtları, 16 → 17; Y4-4: aidatlar grubundan Dekont onayları kalktı, 17 → 16),
// yol-end tablosu, etiket paritesi (NAV_METIN), rota adreslerinin router kaynağında varlığı, `grupSekmeleri`
// (tek parametre, bütün sekmeler; Y5-5b'de üç parametreli çağrı biçimi ve sekme izinleri kalktı) ve komut
// kutusu hedefleri (tumSekmeHedefleri). Katalog nav-items.ts ağaçlarına BAĞLANMAZ: menü ağaçlarını sonraki koşu değiştirir,
// bağlansaydı bu test o zaman sahipsiz kırılırdı. Kalıp: hizli-eylemler-katalog.test.ts (router kaynağı METİN
// olarak okunur, router HİÇ çalıştırılmaz).
import { describe, it, expect } from 'vitest';
import { LAYOUT_METIN, NAV_METIN } from '../../src/components/layout/messages';
import {
  SEKME_GRUPLARI,
  grupSekmeleri,
  tumSekmeHedefleri,
  type SekmeGrubu,
  type SekmeTanimi,
} from '../../src/components/layout/sekme-katalogu';

// Router kaynağı METİN olarak okunur (emsal hizli-eylemler-katalog.test.ts). `readFileSync` ile dosya yolu
// kurulmaz: paket ESM ve test projesinin node tipleri yok.
const ROUTER_KAYNAKLARI = Object.entries(
  import.meta.glob('../../src/routes/router.tsx', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>,
);
const ROUTER_KAYNAGI = ROUTER_KAYNAKLARI[0]?.[1] ?? '';

// Grup sırası = katalogdaki ve komut kutusundaki sıra.
const GRUPLAR: readonly SekmeGrubu[] = ['yoklama', 'aidatlar', 'personel', 'kayitKura', 'raporlar'];

// Katalogdaki tüm sekmeler, grup sırasıyla düz liste (kopya: katalog dizisi bu testte değişmez).
function tumSekmeler(): SekmeTanimi[] {
  return GRUPLAR.flatMap((grup) => [...SEKME_GRUPLARI[grup].sekmeler]);
}

const OWNER_IDLERI = [
  ['bugun', 'gecmis', 'devamsizlikUyarilari', 'mazeretKayitlari'],
  ['faturalar', 'planlar', 'hatirlatmalar'],
  ['personel', 'izinler'],
  ['basvurular', 'kura', 'sonuclar', 'subeDagitimi'],
  ['analitik', 'ogretmenOzeti', 'veliOzeti'],
];

// Yol ve end tablosu: [grup, kimlik, yol, end]. `end` yalnız iki grup kökünde true. Y5-5b (2026-12-08): sekme
// izinleri kalktı, tablodan izin sütunu çıktı.
const BEKLENEN_TABLO: ReadonlyArray<readonly [SekmeGrubu, string, string, boolean]> = [
  ['yoklama', 'bugun', '/attendance', true],
  ['yoklama', 'gecmis', '/attendance/history', false],
  ['yoklama', 'devamsizlikUyarilari', '/attendance/alerts', false],
  // Y4-3 — Mazeret Kayıtları (kurucu + yönetici).
  ['yoklama', 'mazeretKayitlari', '/attendance/excuses', false],
  ['aidatlar', 'faturalar', '/fees', true],
  ['aidatlar', 'planlar', '/fees/plans', false],
  ['aidatlar', 'hatirlatmalar', '/reminders/manual', false],
  ['personel', 'personel', '/staff', false],
  ['personel', 'izinler', '/leave', false],
  ['kayitKura', 'basvurular', '/lottery/applications', false],
  ['kayitKura', 'kura', '/lottery/draw', false],
  ['kayitKura', 'sonuclar', '/lottery/results', false],
  ['kayitKura', 'subeDagitimi', '/branches', false],
  ['raporlar', 'analitik', '/reports/analytics', false],
  ['raporlar', 'ogretmenOzeti', '/ozet/ogretmen', false],
  ['raporlar', 'veliOzeti', '/ozet/veli', false],
];

describe('sekme kataloğu — veri', () => {
  it('katalog: beş grup, 16 sekme; kimlik grup içinde, yol katalog genelinde benzersiz', () => {
    expect(Object.keys(SEKME_GRUPLARI)).toEqual([...GRUPLAR]);
    expect(GRUPLAR.map((grup) => SEKME_GRUPLARI[grup].sekmeler.length)).toEqual([4, 3, 2, 4, 3]);
    expect(tumSekmeler()).toHaveLength(16);

    for (const grup of GRUPLAR) {
      const kimlikler = SEKME_GRUPLARI[grup].sekmeler.map((sekme) => sekme.id);
      expect(new Set(kimlikler).size).toBe(kimlikler.length);
    }
    const yollar = tumSekmeler().map((sekme) => sekme.to);
    expect(new Set(yollar).size).toBe(yollar.length);
  });

  it('katalog: sekme etiketleri NAV_METIN.sekme, grup etiketleri NAV_METIN.oge değerleri', () => {
    expect(SEKME_GRUPLARI.yoklama.grupEtiket).toBe(NAV_METIN.oge.yoklama);
    expect(SEKME_GRUPLARI.aidatlar.grupEtiket).toBe(NAV_METIN.oge.aidatlar);
    expect(SEKME_GRUPLARI.personel.grupEtiket).toBe(NAV_METIN.oge.personel);
    expect(SEKME_GRUPLARI.kayitKura.grupEtiket).toBe(NAV_METIN.oge.kayitVeKura);
    expect(SEKME_GRUPLARI.raporlar.grupEtiket).toBe(NAV_METIN.oge.raporlar);

    // Sekme kimliği NAV_METIN.sekme anahtar adıdır; sözlükteki 16 anahtarın hepsi katalogda kullanılır.
    const sekmeMetni: Record<string, string> = NAV_METIN.sekme;
    for (const sekme of tumSekmeler()) {
      expect(Object.keys(sekmeMetni)).toContain(sekme.id);
      expect(sekme.etiket).toBe(sekmeMetni[sekme.id]);
    }
    expect(Object.keys(sekmeMetni).sort()).toEqual(tumSekmeler().map((sekme) => sekme.id).sort());
  });

  it('katalog: yol ve end tablosu; hiçbir sekme izin alanı taşımaz', () => {
    const gercek = GRUPLAR.flatMap((grup) =>
      SEKME_GRUPLARI[grup].sekmeler.map((sekme) => [grup, sekme.id, sekme.to, sekme.end ?? false] as const),
    );
    expect(gercek).toEqual(BEKLENEN_TABLO);
    for (const sekme of tumSekmeler()) expect('izin' in sekme).toBe(false);
  });

  it('her sekme yolu router kaynağında path olarak var (rota adresleri değişmez)', () => {
    // Kör-tarama sigortası: router kaynağı gerçekten bulundu ve okundu.
    expect(ROUTER_KAYNAKLARI).toHaveLength(1);
    expect(ROUTER_KAYNAGI.length).toBeGreaterThan(500);

    const routerdaOlmayanYollar = tumSekmeler()
      .map((sekme) => sekme.to)
      .filter((yol) => !ROUTER_KAYNAGI.includes(`path: '${yol}'`) && !ROUTER_KAYNAGI.includes(`path: "${yol}"`));
    expect(routerdaOlmayanYollar).toEqual([]);
  });

  it('yeni menü, sekme ve bildirim anahtarları birebir (menü ve zil koşuları tüketir)', () => {
    expect(NAV_METIN.sekme).toEqual({
      bugun: 'Bugün',
      gecmis: 'Geçmiş',
      devamsizlikUyarilari: 'Devamsızlık uyarıları',
      mazeretKayitlari: 'Mazeret Kayıtları',
      faturalar: 'Faturalar',
      planlar: 'Planlar',
      hatirlatmalar: 'Hatırlatmalar',
      personel: 'Personel',
      izinler: 'İzinler',
      basvurular: 'Başvurular',
      kura: 'Kura',
      sonuclar: 'Sonuçlar',
      subeDagitimi: 'Şube dağıtımı',
      analitik: 'Analitik',
      ogretmenOzeti: 'Personel ve sınıf özeti',
      veliOzeti: 'Veli ve aidat takibi',
    });
    expect(NAV_METIN.oge.kayitVeKura).toBe('Kayıt ve Kura');
    expect(NAV_METIN.oge.raporlar).toBe('Raporlar');
    expect(NAV_METIN.kategori.yonetim).toBe('Yönetim');
    expect(LAYOUT_METIN.bildirim.yukleniyor).toBe('Bildirimler yükleniyor…');
    expect(LAYOUT_METIN.bildirim.hata).toBe('Bildirimler yüklenemedi.');
  });
});

describe('sekme kataloğu — grupSekmeleri', () => {
  it('tek parametre: beş grubun bütün sekmeleri, katalog sırasıyla (4 / 3 / 2 / 4 / 3)', () => {
    expect(GRUPLAR.map((grup) => grupSekmeleri(grup).length)).toEqual([4, 3, 2, 4, 3]);
    expect(GRUPLAR.map((grup) => grupSekmeleri(grup).map((sekme) => sekme.id))).toEqual(OWNER_IDLERI);
    // Personel grubunda katalog sırası: Personel · İzinler.
    expect(grupSekmeleri('personel').map((sekme) => sekme.id)).toEqual(['personel', 'izinler']);
  });

  it('tek parametre: personel grubunun ilk sekmesi /staff (menü öğesinin hedefi, katalog sırası)', () => {
    expect(grupSekmeleri('personel')[0]?.to).toBe('/staff');
  });
});

describe('sekme kataloğu — komut kutusu hedefleri', () => {
  it('`tumSekmeHedefleri` etiketleri "{grup} · {sekme}" biçiminde ve her hedef `to` taşır', () => {
    const hedefler = tumSekmeHedefleri();
    expect(hedefler).toHaveLength(16);

    // Etiket: grup etiketi + boşluk + orta nokta (U+00B7) + boşluk + sekme etiketi; sıra grup sırası.
    const beklenenEtiketler = GRUPLAR.flatMap((grup) =>
      SEKME_GRUPLARI[grup].sekmeler.map((sekme) => `${SEKME_GRUPLARI[grup].grupEtiket} · ${sekme.etiket}`),
    );
    expect(hedefler.map((hedef) => hedef.label)).toEqual(beklenenEtiketler);
    expect(hedefler[0].label).toBe('Yoklama · Bugün');

    for (const hedef of hedefler) {
      expect(hedef.to.startsWith('/')).toBe(true);
      expect(hedef.icon).toBeDefined();
    }
    expect(hedefler.find((hedef) => hedef.label === 'Aidatlar · Planlar')?.to).toBe('/fees/plans');
    expect(hedefler.find((hedef) => hedef.label === 'Kayıt ve Kura · Sonuçlar')?.to).toBe('/lottery/results');

    // end olduğu gibi aktarılır; ikon gruba özeldir (beş grup, beş ikon).
    expect(hedefler[0].end).toBe(true);
    expect(new Set(hedefler.map((hedef) => hedef.icon)).size).toBe(5);
  });

  it('tumSekmeHedefleri: end tanımsız sekme NavItem olarak end:false (önek), end:true sekme true', () => {
    // SekmeTanimi varsayılanı önek eşleşmesi, NavItem varsayılanı tam eşleşmedir: normalizasyon olmasa
    // 16 hedefin 14'ü `end: undefined` taşır ve menüde sessizce tam eşleşme sayılırdı.
    const hedefler = tumSekmeHedefleri();
    const hedef = (yol: string) => hedefler.find((h) => h.to === yol);

    expect(hedef('/fees/plans')?.end).toBe(false);
    expect(hedef('/fees')?.end).toBe(true);
    expect(hedef('/attendance')?.end).toBe(true);
    for (const h of hedefler) expect(typeof h.end).toBe('boolean');
  });

  it('grupSekmeleri katalog dizisini değiştirmez', () => {
    const katalogOnce = SEKME_GRUPLARI.personel.sekmeler.map((sekme) => sekme.id);
    expect(katalogOnce).toEqual(['personel', 'izinler']);

    // Y4-9b — öğretmenin ters sırası (İzinler · Personel) kalktı; katalog sırası görünür, katalog aynıdır.
    expect(grupSekmeleri('personel').map((sekme) => sekme.id)).toEqual(['personel', 'izinler']);
    expect(SEKME_GRUPLARI.personel.sekmeler.map((sekme) => sekme.id)).toEqual(katalogOnce);

    // Her çağrı yeni bir dizi döndürür; katalog dizisinin kendisi dışarı verilmez.
    const ilk = grupSekmeleri('personel');
    const ikinci = grupSekmeleri('personel');
    expect(ilk).not.toBe(ikinci);
    expect(ilk).not.toBe(SEKME_GRUPLARI.personel.sekmeler);
  });
});
