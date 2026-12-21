// apps/web/tests/components/hizli-eylemler-katalog.test.ts — G84-A/1; G111'de
// (plan docs/superpowers/plans/2026-10-17-g111-yeni-menusu.md T4, spec
// docs/superpowers/specs/2026-10-17-g111-yeni-menusu-design.md §5.5) baştan
// yazıldı. SAF katalog modülünün (React içermez) testleri: yönetici dizisi
// (15 [Y4-2: 7 → 8, Y4-8: 8 → 15]; Y4-9b: öğretmen 6 / muhasebe 3 dizileri kalktı), tek saf seçici `hizliEylemleriSec`
// (Y5-5: rol ve izin sormaz), KALICI BEKÇİ (hedeflerin router ve
// Sağlık sekme kimlikleriyle uyumu [Y4-6], etiket alt-dize kuralı, ekranda çapası
// olan altı etiketin ekran metniyle eşitliği) ve `hizliEylemleriSuz`
// (Türkçe-duyarsız etiket filtresi).
import { describe, it, expect } from 'vitest';
import {
  UserPlus,
  FilePlus,
  Megaphone,
  CalendarPlus,
  Receipt,
  ReceiptText,
  UserCog,
  ClipboardCheck,
  NotebookPen,
  Newspaper,
  Camera,
  Pill,
  HandCoins,
  PhoneCall,
  CalendarOff,
} from 'lucide-react';
import type { HizliEylem } from '../../src/components/layout/hizli-eylemler-katalog';
import {
  GORUNEN_EYLEM_SAYISI,
  YONETICI_HIZLI_EYLEMLER,
  hizliEylemleriSec,
  hizliEylemleriSuz,
} from '../../src/components/layout/hizli-eylemler-katalog';
import * as KATALOG from '../../src/components/layout/hizli-eylemler-katalog';
import { LAYOUT_METIN, NAV_METIN } from '../../src/components/layout/messages';
import { LOTTERY_METIN } from '../../src/features/lottery/messages';
import { FINANCE_METIN } from '../../src/features/finance/messages';
import { FEES_METIN } from '../../src/features/fees/messages';
import { CALENDAR_METIN } from '../../src/features/calendar/messages';
import { HEALTH_METIN } from '../../src/features/health/messages';
import { MAZERET_KAYIT_METIN } from '../../src/features/absence/messages';

// Router kaynağı METİN olarak okunur, router HİÇ çalıştırılmaz (emsal
// tests/appshell-lazy-guard.test.ts). `readFileSync` ile dosya yolu kurulmaz:
// paket ESM ve test projesinin node tipleri yok.
const ROUTER_KAYNAKLARI = Object.entries(
  import.meta.glob('../../src/routes/router.tsx', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>,
);
const ROUTER_KAYNAGI = ROUTER_KAYNAKLARI[0]?.[1] ?? '';

// QuickActions'ın ayraç kuralının AYNISI (quick-actions.tsx): ardışık iki
// öğenin grup'u farklıysa ve ikisi de tanımlıysa ikinci öğeden ÖNCE ayraç
// çizilir. Dönen değerler, ayracın hemen ARDINDA gelen öğenin dizideki
// indeksidir.
function ayracIndeksleri(dizi: readonly HizliEylem[]): number[] {
  const indeksler: number[] = [];
  for (let i = 1; i < dizi.length; i += 1) {
    if (dizi[i - 1].grup && dizi[i].grup && dizi[i - 1].grup !== dizi[i].grup) indeksler.push(i);
  }
  return indeksler;
}

// Dizi İŞLEVLE okunur (modül yüklenirken değil): dışa açılan eksikse her test AYRI AYRI kırmızı olur, süit
// yüklenemeyip sessizleşmez. Y4-9b — öğretmen ve muhasebe dizileri kalktı; tek dizi kaldı.
function tumDiziler(): (readonly HizliEylem[])[] {
  return [YONETICI_HIZLI_EYLEMLER];
}

describe('Yönetici dizisi', () => {
  // Etiketler burada LİTERAL dizedir: ekranda çapası olmayan etiketlerin
  // (Yoklama Al, İlaç Kaydı, Fotoğraf Paylaş ve mevcut dördü) tek kilidi bu
  // tablolardır (spec D5). "Personel Ekle" hedefi `/staff?ekle=1` — sayfa bu
  // parametreyi okuyunca Sheet'i doğrudan açar (G93-F-2).
  // Y4-2 — "Görüşme Notu Ekle" iletişim grubuna "Etkinlik Ekle"den sonra eklendi: 7 → 8 öğe, ayraçlar
  // [2, 4, 6] → [2, 5, 7].
  // Y4-8 (F3) — 15 öğe, tasarım §5 sırasıyla; yeni `gunluk` grubu (Görüşme Notu Ekle bu gruba geçti); ayraçlar
  // [2, 9, 11, 14]; menüde ilk 8 görünür (GORUNEN_EYLEM_SAYISI).
  it('yönetici dizisi: 15 öğe, sıra/hedef/grup/ikon birebir; ayraç 2–3, 9–10, 11–12, 14–15 arasında', () => {
    expect(YONETICI_HIZLI_EYLEMLER.map((e) => [e.etiket, e.to, e.grup])).toEqual([
      ['Öğrenci Ekle', '/children/new', 'ogrenci'],
      ['Başvuru Ekle', '/lottery/applications/yeni', 'ogrenci'],
      ['Yoklama Al', '/attendance', 'gunluk'],
      ['Günlük Rapor', '/reports/new', 'gunluk'],
      ['Günlük Akış', '/daily-flow', 'gunluk'],
      ['Fotoğraf Paylaş', '/gallery', 'gunluk'],
      ['İlaç Kaydı', '/health?sekme=ilac', 'gunluk'],
      ['Mazeret Kaydı Ekle', '/attendance/excuses?ekle=1', 'gunluk'],
      ['Görüşme Notu Ekle', '/meeting-notes?yeni=1', 'gunluk'],
      ['Duyuru Ekle', '/announcements/new', 'iletisim'],
      ['Etkinlik Ekle', '/calendar?ekle=1', 'iletisim'],
      ['Fatura Üret', '/fees?ekle=1', 'muhasebe'],
      ['Gider Ekle', '/finance/analytics?ekle=gider', 'muhasebe'],
      ['Gelir Ekle', '/finance/analytics?ekle=gelir', 'muhasebe'],
      ['Personel Ekle', '/staff?ekle=1', 'personel'],
    ]);
    expect(YONETICI_HIZLI_EYLEMLER.map((e) => e.Ikon)).toEqual([
      UserPlus,
      FilePlus,
      ClipboardCheck,
      NotebookPen,
      Newspaper,
      Camera,
      Pill,
      CalendarOff,
      PhoneCall,
      Megaphone,
      CalendarPlus,
      ReceiptText,
      Receipt,
      HandCoins,
      UserCog,
    ]);
    expect(ayracIndeksleri(YONETICI_HIZLI_EYLEMLER)).toEqual([2, 9, 11, 14]);
    expect(GORUNEN_EYLEM_SAYISI).toBe(8);
  });
});

describe('hizliEylemleriSec', () => {
  it('katalog modülü yalnız yönetici dizisini ve iki işlevi dışa aktarır', () => {
    expect(Object.keys(KATALOG).sort()).toEqual([
      'GORUNEN_EYLEM_SAYISI',
      'YONETICI_HIZLI_EYLEMLER',
      'hizliEylemleriSec',
      'hizliEylemleriSuz',
    ]);
  });

  it('yönetici dizisinin tamamı, aynı sırada (15); her çağrı yeni bir kopya', () => {
    expect(hizliEylemleriSec()).toEqual([...YONETICI_HIZLI_EYLEMLER]);
    expect(hizliEylemleriSec()).not.toBe(YONETICI_HIZLI_EYLEMLER);
  });
});

describe('Bekçi', () => {
  // Y4-8 (F3) — "İlaç Kaydı" yönetici dizisine de girdi (tek yönetici ilaç kaydını kendisi yazar).
  it('İlaç Kaydı hedefi yönetici dizisinde', () => {
    expect(YONETICI_HIZLI_EYLEMLER.map((e) => e.to)).toContain('/health?sekme=ilac');
  });

  // Y4-2 — Görüşme Notları ekranı ekleme penceresini kartın sözleşmesiyle `?yeni=1` parametresinden açar
  // (ekranın kendi parametresi, `?ekle=` ailesine katılmadı); bekçi `yeni` adını yalnız '1' değeriyle kabul eder.
  // Y4-6 — Öğretmen Odası dağıtıldı: `?sekme=` artık yalnız Sağlık ekranının sekme kimliğidir (HEALTH_METIN.sekmeler).
  it('hedefler: her dizide benzersiz, yolu router kaynağında path olarak var; ?sekme= yalnız /health üzerinde bir Sağlık sekme kimliği, ?ekle= 1 | gider | gelir, ?yeni= 1', () => {
    // Kör-tarama sigortası: router kaynağı gerçekten bulundu ve okundu.
    expect(ROUTER_KAYNAKLARI).toHaveLength(1);
    expect(ROUTER_KAYNAGI.length).toBeGreaterThan(500);

    for (const dizi of tumDiziler()) {
      const hedefler = dizi.map((e) => e.to);
      expect(new Set(hedefler).size).toBe(hedefler.length);
    }

    const adresler = [...new Set(tumDiziler().flatMap((dizi) => dizi.map((e) => e.to)))].map(
      (to) => new URL(to, 'http://yerel'),
    );
    const routerdaOlmayanYollar = adresler
      .map((u) => u.pathname)
      .filter((yol) => !ROUTER_KAYNAGI.includes(`path: '${yol}'`) && !ROUTER_KAYNAGI.includes(`path: "${yol}"`));
    expect(routerdaOlmayanYollar).toEqual([]);

    const parametreler = adresler.flatMap((u) => [...u.searchParams.entries()]);
    expect(parametreler.filter(([ad]) => ad !== 'sekme' && ad !== 'ekle' && ad !== 'yeni')).toEqual([]);
    const sekmeler = parametreler.filter(([ad]) => ad === 'sekme').map(([, deger]) => deger);
    const ekleler = parametreler.filter(([ad]) => ad === 'ekle').map(([, deger]) => deger);
    const yeniler = parametreler.filter(([ad]) => ad === 'yeni').map(([, deger]) => deger);
    expect(yeniler).toEqual(['1']);
    // Boş küme sahte yeşil vermesin: her iki parametre türü katalogda var.
    expect(sekmeler.length).toBeGreaterThan(0);
    expect(ekleler.length).toBeGreaterThan(0);
    expect(sekmeler.filter((sekme) => !Object.keys(HEALTH_METIN.sekmeler).includes(sekme))).toEqual([]);
    expect(adresler.filter((u) => u.searchParams.has('sekme') && u.pathname !== '/health').map((u) => u.href)).toEqual([]);
    expect(ekleler.filter((deger) => !['1', 'gider', 'gelir'].includes(deger))).toEqual([]);
  });

  it('rol içinde hiçbir etiket bir diğerinin alt dizesi değil (toLocaleLowerCase tr)', () => {
    const cakisanlar: string[] = [];
    for (const dizi of tumDiziler()) {
      for (let i = 0; i < dizi.length; i += 1) {
        for (let j = 0; j < dizi.length; j += 1) {
          if (i !== j && dizi[j].etiket.toLocaleLowerCase('tr').includes(dizi[i].etiket.toLocaleLowerCase('tr'))) {
            cakisanlar.push(`${dizi[i].etiket} / ${dizi[j].etiket}`);
          }
        }
      }
    }
    expect(cakisanlar).toEqual([]);
  });

  it('ekranda aynı iş için yazan yedi etiket sözlükte ekran metniyle birebir aynı (kayma burada yakalanır)', () => {
    const H = LAYOUT_METIN.hizliEylem;
    expect(H.mazeretKaydiEkle).toBe(MAZERET_KAYIT_METIN.sayfa.ekle);
    expect(H.basvuruEkle).toBe(LOTTERY_METIN.basvurular.yeniBasvuru);
    expect(H.giderEkle).toBe(FINANCE_METIN.ekle.tetik);
    expect(H.gelirEkle).toBe(FINANCE_METIN.gelirEkle.tetik);
    expect(H.faturaUret).toBe(FEES_METIN.faturalar.uretDialog.baslik);
    expect(H.gunlukAkis).toBe(NAV_METIN.oge.gunlukAkis);
    expect(H.etkinlikEkle).toBe(CALENDAR_METIN.bos.eylem);
  });
});

describe('hizliEylemleriSuz', () => {
  // G111 — süzgeç testleri yönetici dizisi (Y4-8'den beri 15 öğe) üzerinden koşar.
  it('boş sorguda 15 eylemi AYNI sırada döndürür', () => {
    const sonuc = hizliEylemleriSuz(YONETICI_HIZLI_EYLEMLER, '');
    expect(sonuc).toHaveLength(15);
    expect(sonuc.map((e) => e.to)).toEqual(YONETICI_HIZLI_EYLEMLER.map((e) => e.to));
  });

  it("'öğr' sorgusu yalnız 'Öğrenci Ekle' ile eşleşir", () => {
    const sonuc = hizliEylemleriSuz(YONETICI_HIZLI_EYLEMLER, 'öğr');
    expect(sonuc.map((e) => e.etiket)).toEqual(['Öğrenci Ekle']);
  });

  it("büyük harf 'DUYURU' sorgusu 'Duyuru Ekle' ile eşleşir (toLocaleLowerCase('tr') duyarsızlığı)", () => {
    const sonuc = hizliEylemleriSuz(YONETICI_HIZLI_EYLEMLER, 'DUYURU');
    expect(sonuc.map((e) => e.etiket)).toEqual(['Duyuru Ekle']);
  });

  // DÜZELTME TURU 1 — Opus bulgusu (yüksek): 'DUYURU'/'öğr' testleri hem
  // sorgu hem etiket AYNI dönüşümden geçtiği için toLocaleLowerCase('tr') ↔
  // toLowerCase() farkını AYIRT ETMİYORDU (yönetici dizisinin 8 etiketinden
  // hiçbiri 'İ'/'I' içermiyor). 'İ' (U+0130) özel dönüşüm gerektiren TEK
  // Türkçe harf: toLocaleLowerCase('tr') → 'i' (tek kod noktası), sade
  // toLowerCase() → 'i' + BİRLEŞTİRİCİ NOKTA (U+0307) — bu da 'izin' alt
  // dizesini BOZAR (bkz. node kanıtı raporda). Sentetik eylem bu yüzden
  // katalogtan bağımsız: gerçek koda karşı yalnızca toLocaleLowerCase('tr')
  // ile eşleşir, toLowerCase() mutasyonunda eşleşmez.
  it("'İ' içeren sentetik etiket 'izin' sorgusuyla eşleşir (yalnız toLocaleLowerCase('tr') — mutasyon kapısı)", () => {
    const sentetikIzinEylemi: HizliEylem = { ...YONETICI_HIZLI_EYLEMLER[0], etiket: 'İzin Ekle', to: '/izin/test' };
    const sonuc = hizliEylemleriSuz([...YONETICI_HIZLI_EYLEMLER, sentetikIzinEylemi], 'izin');
    expect(sonuc.map((e) => e.etiket)).toEqual(['İzin Ekle']);
  });
});
