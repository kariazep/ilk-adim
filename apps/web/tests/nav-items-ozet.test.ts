// apps/web/tests/nav-items-ozet.test.ts — G30 Faz 6: menü ağaçlarının veri-düzeyi
// testi (render GEREKMEZ — NavKategori/NavItem SAF veri yapıları, nav-items.ts
// başlık yorumundaki "tek tanım" ilkesi).
// G87 Dalga B (spec §0 K15) — "Raporlar" öğesi (o tarihteki `analytics.view` / `summaries.view`
// sekme izinleri Y5-5b'de, 2026-12-08, kalktı). G113 Dalga 1 · T7 (K-G113-11) — yönetici menüsü 31 → 21 öğeye indi (Y3-3: ön kayıt
// öğesi söküldü, eski sayı 32 → 31): Yoklama
// Geçmişi, Aidat Planları, Başvurular, Analitik gibi 12 öğe sekme kataloğuna
// (components/layout/sekme-katalogu.ts) taşındı; son kategori YÖNETİM (Kayıt ve Kura ·
// Raporlar · Ayarlar). Menü sayısı 21 (Y4-9a: veli düz listesi kalktı; Y4-9b: öğretmen ve muhasebe
// ağaçları kalktı; Y5-5: menü ağacı rol ve izin sormaz) ve ek yollarla aktiflik (`ekYollar`) burada
// pinlenir.
import { describe, it, expect } from 'vitest';
import {
  YONETICI_KATEGORILER,
  YONETICI_PORTAL_OGELERI,
  type NavItem,
  type NavKategori,
} from '../src/components/layout/nav-items';
import * as NAV_ITEMS from '../src/components/layout/nav-items';
import { aktifOgeEtiketi, navAgaciSec, tumOgeleriDuzlestir } from '../src/components/layout/nav-aktiflik';
import { SEKME_GRUPLARI, tumSekmeHedefleri } from '../src/components/layout/sekme-katalogu';
import { NAV_METIN } from '../src/components/layout/messages';
// G96-D2 A (KIRMIZI-ÖNCE) — yeni describe henüz üretilmemiş `/help` menü
// öğesini (YARDIM) ve `YARDIM_METIN.baslik` ile birebir etiket eşitliğini
// ölçer. `features/help/messages.ts` D1'de zaten var (bu koşunun kapsamı
// DIŞINDA) — yalnız nav-items.ts/messages.ts henüz `/help` öğesini TAŞIMIYOR.
import { YARDIM_METIN } from '../src/features/help/messages';

describe('YÖNETİM kategorisi (K-G113-11): son kategori; Kayıt ve Kura · Raporlar · Ayarlar', () => {
  it('YÖNETİCİ ağacının SON kategorisidir', () => {
    const son = YONETICI_KATEGORILER.at(-1);
    expect(son?.id).toBe('yonetim');
    expect(son?.baslik).toBe(NAV_METIN.kategori.yonetim);
  });

  it('tam olarak üç öğe taşır, sırayla: Kayıt ve Kura + Raporlar + Ayarlar', () => {
    const kategori = YONETICI_KATEGORILER.find((k) => k.id === 'yonetim');
    expect(kategori?.items.map((i) => i.label)).toEqual([
      NAV_METIN.oge.kayitVeKura,
      NAV_METIN.oge.raporlar,
      NAV_METIN.oge.ayarlar,
    ]);
    expect(kategori?.items.map((i) => i.to)).toEqual(['/lottery/applications', '/reports/analytics', '/settings']);
  });

  it('Kayıt ve Kura ile Raporlar ek yollarla aktif sayılır: end:false + ekYollar', () => {
    const kategori = YONETICI_KATEGORILER.find((k) => k.id === 'yonetim');
    const kayitVeKura = kategori?.items.find((i) => i.to === '/lottery/applications');
    const raporlar = kategori?.items.find((i) => i.to === '/reports/analytics');
    expect(kayitVeKura?.ekYollar).toEqual(['/lottery', '/branches']);
    expect(raporlar?.ekYollar).toEqual(['/ozet']);
    expect(kayitVeKura?.end).toBe(false);
    expect(raporlar?.end).toBe(false);
  });

});

// Y4-9b (F3) — uygulamaya yalnız kurucu ve yönetici girer (Y5-5b'de yönlendiricinin rol kapısı kalktı). Öğretmen ve
// muhasebe ağaçları kalktı (Y4-9a'da veli düz listesi). Y5-5 — `navAgaciSec` rol sormaz, tek ağacı döner.
describe('tek menü ağacı (Y4-9b)', () => {
  it('nav-items.ts yalnız yönetici ağacını dışa aktarır', () => {
    expect(Object.keys(NAV_ITEMS).sort()).toEqual(['YONETICI_KATEGORILER', 'YONETICI_PORTAL_OGELERI']);
  });
});

// G66 Dalga B — şube dağıtımı (/branches; class.manage yalnız sunucu kapısıdır, sekmenin
// arayüz izni Y5-5b'de kalktı). G113 T7'de menü öğesi olmaktan
// çıktı: Kayıt ve Kura grubunun SON sekmesidir, adres Kayıt ve Kura öğesinin ek yoludur.
describe('Şube dağıtımı sekmesi (kayitKura)', () => {
  it('kayitKura grubunda { subeDagitimi, /branches } sekmesi var ve gruptaki SON sekmedir', () => {
    const sekmeler = SEKME_GRUPLARI.kayitKura.sekmeler;
    expect(sekmeler).toContainEqual(expect.objectContaining({ id: 'subeDagitimi', to: '/branches' }));
    expect(sekmeler.at(-1)?.to).toBe('/branches');
    expect(sekmeler.at(-1)?.etiket).toBe(NAV_METIN.sekme.subeDagitimi);
  });

  it('yönetici ağacında to === "/branches" olan öğe YOK; Kayıt ve Kura öğesinin ekYollar\'ı /branches içerir', () => {
    const tumOgeler: NavItem[] = [...YONETICI_PORTAL_OGELERI, ...YONETICI_KATEGORILER.flatMap((k) => k.items)];
    expect(tumOgeler.some((i) => i.to === '/branches')).toBe(false);
    const kayitVeKura = YONETICI_KATEGORILER.flatMap((k) => k.items).find((i) => i.label === NAV_METIN.oge.kayitVeKura);
    expect(kayitVeKura?.ekYollar).toContain('/branches');
  });
});

// G113 Dalga 1 · T7 — menü ağaçlarının yeni biçimi: öğe sayıları, kategori sırası, menüden düşen
// öğelerin yeni adresleri (sekme kataloğu) ve ek yollarla aktiflik.
const ogeSayisi = (portal: NavItem[], kategoriler: NavKategori[]): number =>
  portal.length + kategoriler.reduce((toplam, kategori) => toplam + kategori.items.length, 0);

// T7 öncesi yönetici menüsü 31 öğeydi (Y3-3'te ön kayıt öğesi söküldü: 32 → 31); menüden düşen 12 öğenin
// sekme olarak yaşayan 11'inin etiketi ve adresi. On ikincisi Dekont Onayları Y4-4'te tümden kalktı: menü
// etiketi silindi, adresi /fees'e yönlenir (tests/routes/eski-yol-yonlendirme.test.tsx).
const ESKI_YONETICI_MENU_SAYISI = 31;
const DUSEN_ETIKETLER = [
  NAV_METIN.oge.yoklamaGecmisi,
  NAV_METIN.oge.devamsizlikUyarilari,
  NAV_METIN.oge.hatirlatmalar,
  NAV_METIN.oge.aidatPlanlari,
  NAV_METIN.oge.izinler,
  NAV_METIN.oge.basvurular,
  NAV_METIN.oge.kura,
  NAV_METIN.oge.subeDagitimi,
  NAV_METIN.oge.analitik,
  NAV_METIN.oge.ogretmenOzeti,
  NAV_METIN.oge.veliOzeti,
];
const DUSEN_YOLLAR = [
  '/attendance/history',
  '/attendance/alerts',
  '/reminders/manual',
  '/fees/plans',
  '/leave',
  '/lottery/applications',
  '/lottery/draw',
  '/branches',
  '/reports/analytics',
  '/ozet/ogretmen',
  '/ozet/veli',
];

describe('menü ağaçları (G113 T7)', () => {
  // Y4-2 — yönetici menüsüne Görüşme Notları eklendi: 21 → 22 (öğretmen / muhasebe / veli aynı).
  // Y4-6 — yönetici 22 kalır (Öğretmen Odası −1, Galeri +1); öğretmen 16 → 14 (Öğretmen Odası ve Mesajlar −2).
  // Y4-8 (F2) — yönetici 22 → 21 (Mesajlar −1); öğretmen / muhasebe / veli değişmedi.
  // Y4-9a — veli düz listesi (13) kalktı; yönetici / öğretmen / muhasebe değişmedi.
  // Y4-9b (F3) — öğretmen (14) ve muhasebe (5) ağaçları kalktı; yönetici 21 değişmedi.
  it('menü sayısı 21, kategori 5', () => {
    expect(ogeSayisi(YONETICI_PORTAL_OGELERI, YONETICI_KATEGORILER)).toBe(21);
    expect(YONETICI_KATEGORILER).toHaveLength(5);
    expect(YONETICI_KATEGORILER.map((k) => k.id)).toEqual([
      'ogrenci-takibi',
      'iletisim',
      'muhasebe',
      'personel-servis',
      'yonetim',
    ]);

    // Çözülmüş ağaç aynı sayıyı verir: grup öğesinin `to`su çözülür, öğe sayısı değişmez.
    const agac = navAgaciSec();
    expect(tumOgeleriDuzlestir(agac)).toHaveLength(21);
    expect(agac.kategoriler).toHaveLength(5);
  });

  it("menüden düşen 12 öğeden sekme olarak yaşayan 11'inin yolu tumSekmeHedefleri'nde + Sonuçlar (31 − 12 + 2 + 1 − 1 = 21)", () => {
    const menuEtiketleri = tumOgeleriDuzlestir(navAgaciSec()).map((oge) => oge.label);
    expect(DUSEN_ETIKETLER).toHaveLength(11);
    for (const etiket of DUSEN_ETIKETLER) expect(menuEtiketleri).not.toContain(etiket);

    const hedefYollari = tumSekmeHedefleri().map((hedef) => hedef.to);
    expect(DUSEN_YOLLAR).toHaveLength(11);
    for (const yol of [...DUSEN_YOLLAR, '/lottery/results']) expect(hedefYollari).toContain(yol);
    // Y4-4 — Dekont Onayları ne menüde ne sekmede.
    expect(hedefYollari).not.toContain('/fees/receipts');

    // 31 öğeden 12'si düştü (11 sekme + Y4-4'te tümden kalkan Dekont Onayları), iki grup öğesi (Kayıt ve
    // Kura, Raporlar) geldi; Y4-2'de Görüşme Notları (+1); Y4-6'da Öğretmen Odası (−1) yerine Galeri (+1);
    // Y4-8'de Mesajlar (−1).
    expect(ESKI_YONETICI_MENU_SAYISI - (DUSEN_ETIKETLER.length + 1) + 2 + 1 - 1 + 1 - 1).toBe(menuEtiketleri.length);
  });

  // Y4-2 (F5) — Görüşme Notları: İletişim grubunda Duyurular'dan SONRA, Takvim'den ÖNCE; yalnız yönetici
  // ağacında.
  // Y4-6 (F5) — Galeri, Görüşme Notları ile Takvim arasına girdi.
  // Y4-8 (F2) — Mesajlar çıktı; sıra Duyurular · Günlük Akış · Görüşme Notları · Galeri · Takvim.
  it('Görüşme Notları: yönetici İletişim grubunda Günlük Akış ile Galeri arasında', () => {
    const iletisim = YONETICI_KATEGORILER.find((k) => k.id === 'iletisim');
    expect(iletisim?.items.map((i) => i.label)).toEqual([
      NAV_METIN.oge.duyurular,
      NAV_METIN.oge.gunlukAkis,
      NAV_METIN.oge.gorusmeNotlari,
      NAV_METIN.oge.galeri,
      NAV_METIN.oge.takvim,
    ]);
    const oge = iletisim?.items.find((i) => i.to === '/meeting-notes');
    expect(oge?.label).toBe('Görüşme Notları');
    expect(tumOgeleriDuzlestir(navAgaciSec()).some((i) => i.to === '/meeting-notes')).toBe(true);
  });

  // Y4-6 (F5, F6) — Öğretmen Odası dağıtıldı: ağaçta `/portal/teacher` adresi yok; Günlük Akış ve Galeri
  // kendi sayfalarına gider.
  it('Öğretmen Odası dağıtıldı: /portal/teacher ağaçta yok; Günlük Akış /daily-flow, Galeri /gallery', () => {
    const tumOgeler: NavItem[] = [...YONETICI_PORTAL_OGELERI, ...YONETICI_KATEGORILER.flatMap((k) => k.items)];
    expect(tumOgeler.filter((i) => i.to.startsWith('/portal/teacher'))).toEqual([]);

    const personelServis = YONETICI_KATEGORILER.find((k) => k.id === 'personel-servis');
    expect(personelServis?.items.map((i) => i.label)).toEqual([NAV_METIN.oge.personel, NAV_METIN.oge.servis]);
    const yoneticiGaleri = YONETICI_KATEGORILER.flatMap((k) => k.items).find((i) => i.label === NAV_METIN.oge.galeri);
    expect(yoneticiGaleri?.to).toBe('/gallery');

    const ogeler = tumOgeleriDuzlestir(navAgaciSec());
    expect(ogeler.find((i) => i.label === NAV_METIN.oge.gunlukAkis)?.to).toBe('/daily-flow');
    expect(ogeler.find((i) => i.label === NAV_METIN.oge.galeri)?.to).toBe('/gallery');
  });

  // Y4-8 (F2) — yönetici ağacında Mesajlar öğesi yok; Y4-9a'da `/messages` adresi Görüşme Notları'na yönlenir.
  it('yönetici ağacında /messages öğesi yok', () => {
    expect(YONETICI_KATEGORILER.flatMap((k) => k.items).some((i) => i.to === '/messages')).toBe(false);
    expect(YONETICI_PORTAL_OGELERI.some((i) => i.to === '/messages')).toBe(false);
    expect(tumOgeleriDuzlestir(navAgaciSec()).some((i) => i.to === '/messages')).toBe(false);
  });

  it('ogeAktifMi: /lottery/results → Kayıt ve Kura; /reminders/manual → Aidatlar; /leave → Personel (kurucu)', () => {
    const aktif = (pathname: string) => aktifOgeEtiketi(navAgaciSec(), { pathname, search: '', hash: '' });

    expect(aktif('/lottery/results')).toBe(NAV_METIN.oge.kayitVeKura);
    expect(aktif('/branches')).toBe(NAV_METIN.oge.kayitVeKura);
    expect(aktif('/reminders/manual')).toBe(NAV_METIN.oge.aidatlar);
    expect(aktif('/fees/plans')).toBe(NAV_METIN.oge.aidatlar);
    expect(aktif('/ozet/veli')).toBe(NAV_METIN.oge.raporlar);
    expect(aktif('/attendance/history')).toBe(NAV_METIN.oge.yoklama);
    expect(aktif('/leave')).toBe(NAV_METIN.oge.personel);
  });
});

// G68 — "Veliler" menü öğesi (/guardians).
describe('"Veliler" menü öğesi (G68)', () => {
  it('YÖNETİCİ ağacının "ogrenci-takibi" kategorisinde, OGRENCILER\'in HEMEN ARKASINDA', () => {
    const kategori = YONETICI_KATEGORILER.find((k) => k.id === 'ogrenci-takibi');
    const etiketler = kategori?.items.map((i) => i.to) ?? [];
    const ogrencilerIndeksi = etiketler.indexOf('/children');
    const velilerIndeksi = etiketler.indexOf('/guardians');
    expect(ogrencilerIndeksi).toBeGreaterThan(-1);
    expect(velilerIndeksi).toBe(ogrencilerIndeksi + 1);

    const oge = kategori?.items.find((i) => i.to === '/guardians');
    expect(oge?.label).toBe(NAV_METIN.oge.veliler);
  });
});

// G96-D2 A — "Yardım Merkezi" menü öğesi (/help). Portal öğelerinde TAM BİR `/help` öğesi var, `izin` alanı
// TAŞIMIYOR, etiketi `YARDIM_METIN.baslik` ile BİREBİR AYNI (menü = H1 sözleşmesi, G15 kalıbı).
// Eski `/assistant` menü öğesi ağaçta KALMADI. Y4-9a — veli düz listesi kalktı; Y4-9b — öğretmen ve
// muhasebe ağaçları kalktı.
describe('Yardım Merkezi menü öğesi (G96)', () => {
  it('YONETICI_PORTAL_OGELERI içinde TAM BİR /help öğesi var, izin taşımıyor, etiketi YARDIM_METIN.baslik', () => {
    const help = YONETICI_PORTAL_OGELERI.filter((oge) => oge.to === '/help');
    expect(help).toHaveLength(1);
    expect('izin' in help[0]!).toBe(false);
    expect(help[0]!.label).toBe(YARDIM_METIN.baslik);
  });

  it('portal öğelerinin ve kategorilerin HİÇBİR öğesinde to === "/assistant" YOK', () => {
    expect(YONETICI_PORTAL_OGELERI.some((oge) => oge.to === '/assistant')).toBe(false);
    expect(YONETICI_KATEGORILER.flatMap((k) => k.items).some((oge) => oge.to === '/assistant')).toBe(false);
  });
});
