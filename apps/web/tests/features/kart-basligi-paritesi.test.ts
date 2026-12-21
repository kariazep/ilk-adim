// apps/web/tests/features/kart-basligi-paritesi.test.ts — G30 Faz 4c (§5)
// + Faz 4d (D3 devri) genişlemesi.
// Kalıcı regresyon kapısı: muhasebe/operasyon/ayarlar ekranlarındaki
// <CardTitle> başlıkları bir daha eski (font-display'sız) hâline dönmesin.
// Kart §5 AYNEN: `veli-kart-basligi.test.ts` GENİŞLETİLMEDİ (o kapının
// deseni veli kartlarının açılış-satırı imzasıdır, burada `CardTitle`/
// `<thead>` var — aynı imza değil, genişletmek "meşru uppercase'i
// yanlışlıkla yasaklama" riskini geri getirirdi) — YERİNE bu YENİ ve dar
// kapı.
//
// design-guard.test.ts İLE AYNI `import.meta.glob(...,'?raw',eager)` kaynak
// okuma kalıbı. Kart §5'in glob deseni (`{finance,lottery}` dizin-parantez
// genişlemesi) yerine AÇIK bir dizi kullanıldı — aynı dosya kümesini
// tarar, yalnız Vite'ın glob brace-expansion desteğine bağımlı kalmaz
// (tinyglobby/fast-glob'da çalışması beklenir ama açık liste daha
// okunur + test-zamanı riski sıfırlar; kapsam AYNI).
//
// Faz 4d (D3) — kart §3/D3 AYNEN iki grup eklendi: (1) `/src/routes/fees/*`
// (bugün CardTitle taşımıyor ama ileride eklenirse kapı görsün diye,
// 4c inceleme notu); (2) 4d'nin kendi yüzeyleri — `/src/routes/settings/*`,
// `/src/features/privacy/components/*` (Y2-1: okul tarafındaki abonelik bileşen
// dizini söküldü, kapıdan çıktı; Y3-1: ürün sahibi paneli dizinleri de söküldü,
// kapıdan çıktı; Y3-2b: destek ve destek oturumu bileşen dizinleri de söküldü,
// kapıdan çıktı).
//
// G30 Faz 6 (genel istisna maddesi — kart §1 "yeni rota/bileşen eklemenin
// ZORUNLU KILDIĞI repo-geneli bekçi güncellemeleri kapsama DAHİLDİR") —
// `/src/routes/ozet/*` (2 dosya, CardTitle TAŞIMIYOR ama fees/* İLE AYNI
// "ileride eklenirse kapı görsün" gerekçesiyle eklendi) + `/src/features/
// summaries/components/*` (5 dosya, 3'ü CardTitle taşıyor) — eşik 30 → 37.
//
// G30 Faz 7 (A6) — eşik 37, glob'un GERÇEK dosya sayısından (49) 12 GERİDEYDİ
// (Faz 6'da eklenen dosyalar sayılmıştı ama diğer daldan/dosyalardan gelen
// mevcut fark hiç ölçülmemişti). Bu bir GEVŞETME DEĞİL SIKILAŞTIRMADIR —
// eşik gerçeğin altındaydı, kapı 12 dosyalık bir kör-nokta taşıyordu. 49,
// Glob aracıyla her deseni TEK TEK sayıp toplayarak doğrudan ÖLÇÜLDÜ (bkz.
// Faz 7 raporu — ölçüm listesi).
import { describe, it, expect } from 'vitest';

const KART_SOURCES = import.meta.glob(
  [
    '/src/routes/finance/*.tsx',
    '/src/routes/lottery/*.tsx',
    '/src/routes/fees/*.tsx',
    // G55 Dalga 0 — Dalga 1'de dosyalar grup klasörlerine taşınır; tek seviyeli
    // desen sahte-yeşile düşerdi.
    '/src/routes/settings/**/*.tsx',
    '/src/routes/ozet/*.tsx',
    '/src/features/finance/components/*.tsx',
    '/src/features/reminders/components/*.tsx',
    '/src/features/staff-members/components/*.tsx',
    '/src/features/leave/components/*.tsx',
    '/src/features/transport/components/*.tsx',
    '/src/features/privacy/components/*.tsx',
    '/src/features/summaries/components/*.tsx',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const KART_FILES = Object.keys(KART_SOURCES);

// Her <CardTitle ...> AÇILIŞ etiketini (özniteliklerle birlikte, > kapanana
// kadar) yakalar — çok satırlı className'ler dahil.
const CARD_TITLE_ACILIS = /<CardTitle\b[^>]*>/g;

function fontDisplaySizAcilislar(src: string): string[] {
  const eslesmeler = src.match(CARD_TITLE_ACILIS) ?? [];
  return eslesmeler.filter((etiket) => !etiket.includes('font-display'));
}

describe('CardTitle başlığı v2 diline geçti — regresyon kapısı (G30 Faz 4c+4d)', () => {
  // Öz-test 1 (glob boş-desen sahte-yeşili YASAK) — kart §5 AYNEN; eşik
  // 4d genişlemesiyle (fees+settings+admin+subscription+privacy, ~17 yeni
  // dosya) güncellendi; G30 Faz 5/A Adım 2 (madde 11) — glob zaten
  // `/src/features/finance/components/*.tsx` içeriyordu, YENİ gelir-formu.
  // tsx/gelir-listesi.tsx dosyaları OTOMATİK kapsamda (glob deseni
  // DEĞİŞMEDİ) — eşik 28 → 30.
  //
  // G37 Task 7 fix 1 (M3, kontrolör cilası) — destek talebi bileşen dizini glob'a
  // eklenince eşik gerçek koşuyla ÖLÇÜLDÜ (Faz 7'nin "tahmin etme, ölç" yöntemi
  // AYNEN): sahte-üst-sınır (9999) verip AssertionError'ın "expected 60 to be..."
  // satırından gerçek sayı okundu. 60, önceki 49'dan yalnız 2 (yeni destek
  // bileşeni) fazla DEĞİL — Faz 7'nin uyardığı kör-nokta türünden, glob zaten 49'un
  // ÜSTÜNDE dosya buluyordu (başka dallardan biriken fark hiç ölçülmemişti);
  // eşik 49 → 60.
  // G38 Task 9 — destek oturumu bileşen dizini glob'a eklendi; eşik G37 Task 7
  // fix 1'in yöntemiyle ÖLÇÜLDÜ (sahte üst sınır 9999 → AssertionError'ın
  // "expected [gerçek sayı] to be..." satırı), tahmin EDİLMEDİ: 60 → 63.
  // G39 final fix C7 — ürün sahibi paneli bileşen dizini glob'a eklendi
  // (Y3-1'de söküldü); eşik AYNI yöntemle ÖLÇÜLDÜ (sahte üst sınır 9999 →
  // AssertionError "expected 71 to be..."): 63 → 71 (yalnız +6 panel
  // dosyası DEĞİL — G39'un diğer görevlerinde de panel/features altına yeni
  // dosyalar eklenmiş, ölçüm o birikimi de yakalar).
  // G45 Faz 2 Görev 9 — yeni `/src/routes/settings/evrak.tsx` (bugün `/src/routes/settings/kayit/evrak.tsx`) glob deseni
  // `/src/routes/settings/*.tsx`'e zaten dahildi (desen DEĞİŞMEDİ, dosya
  // sayısı arttı). Eşik AYNI yöntemle ÖLÇÜLDÜ (sahte üst sınır 999999 →
  // AssertionError "expected 77 to be..."): 71 → 77 (yalnız +1 evrak.tsx (bugün kayit/evrak.tsx)
  // DEĞİL — bu görevden önce de birikmiş bir fark vardı, ölçüm onu da
  // yakalar; evrak.tsx'in (bugün kayit/evrak.tsx) kendisi `<CardTitle>` TAŞIMIYOR, öz-test 2'nin
  // font-display denetimini tetiklemez).
  // G55 Dalga 1 — 12 sayfa dosyası `git mv` ile `settings/<grup>/<sayfa>.tsx`
  // altına taşındı + 2 yeni yönlendirme bileşeni (`eski-rota-yonlendirmesi.tsx`,
  // `grup-yonlendirmesi.tsx`) eklendi; glob deseni Dalga 0'da zaten `**/*.tsx`
  // idi (desen DEĞİŞMEDİ). Eşik AYNI yöntemle ÖLÇÜLDÜ (sahte üst sınır 999999
  // → AssertionError "expected 80 to be..."): 77 → 80 (+3 — 12 taşınan dosya
  // toplam sayıyı DEĞİŞTİRMEZ, +2 yeni yönlendirme bileşeni ve `index.tsx`'in
  // hâlâ sayılması beklenir; ölçüm CardTitle taşımayan dosyaları da kapsar).
  //
  // G55 Dalga 3 (görev kartı Adım 13) — Sonnet-B'nin dokunduğu dosyalar
  // (profil.tsx içine yeni bir `<CardTitle className="font-display font-bold">`
  // eklendi; evrak-katalog-listesi.tsx ve Y4-9c'de silinen hesaplar.tsx
  // CardTitle taşımıyordu) hiçbiri glob'a YENİ bir DOSYA eklemedi (evrak-katalog-listesi.tsx zaten
  // `/src/features/settings/components/*.tsx` desenine GİRMİYOR — bu glob
  // yalnız routes/settings, ürün sahibi paneli rotaları ve features/{finance,
  // reminders,staff-members,leave,transport,subscription,privacy,summaries,
  // destek, destek oturumu} ile panel bileşen dizinini tarıyor; panel
  // parçaları Y3-1'de, destek dizinleri Y3-2b'de söküldü). Eşik AYNI yöntemle
  // YENİDEN ÖLÇÜLDÜ (sahte üst sınır 999999 → AssertionError "expected 80
  // to be..."): 80 → 80, DEĞİŞMEDİ (dosya sayısı aynı, yalnız mevcut bir
  // dosyanın İÇERİĞİ değişti).
  // Y2-1 — abonelik bileşen dizini glob'dan çıktı ve plan sayfası silindi:
  // ölçülen dosya sayısı 109 → 101, eşik (80) DEĞİŞMEDİ.
  // Y3-1 — ürün sahibi paneli glob'dan çıktı: yönetim rotaları (10 dosya), panel
  // bileşen dizini (17 dosya) ve destek oturumu dizininden oturum başlatma penceresi
  // (1 dosya) — 28 dosya silindi. Desen başına ls/find ile ölçülen dosya sayısı
  // 92 → 64 (finance 1, lottery 5, dogrula 1, fees 3, settings 15, ozet 2,
  // features: finance 12, reminders 3, staff-members 3, leave 2, transport 3,
  // privacy 4, summaries 5, destek 3, destek oturumu 2); eşik 80 → 64 (gerçeğe
  // eşitlendi — gevşetme DEĞİL: glob'un kapsamı küçüldü, eşik ölçülen değerde).
  // Y3-2b — destek yüzeyi söküldü: iki Ayarlar › Destek rotası (settings 15 → 13) ile
  // destek (3) ve destek oturumu (2) bileşen dizinleri glob'dan çıktı. Desen başına
  // ls/find ile yeniden ölçülen dosya sayısı 64 → 57 (finance 1, lottery 5, dogrula 1,
  // fees 3, settings 13, ozet 2, features: finance 12, reminders 3, staff-members 3,
  // leave 2, transport 3, privacy 4, summaries 5); eşik 64 → 57 (gerçeğe eşitlendi —
  // gevşetme DEĞİL: glob'un kapsamı küçüldü, eşik ölçülen değerde).
  // Y3-3 — ön kayıt ve eski doğrulama yüzeyi söküldü: kuyruk sayfası (lottery 5 → 4), eski doğrulama
  // sayfası (dogrula 1 → 0; glob deseni de listeden çıktı) ve Ayarlar sayfası rotası (settings
  // 13 → 12) dosya sayısını 57 → 54 yaptı; eşik 57 → 54 (gerçeğe eşitlendi — gevşetme DEĞİL: glob'un
  // kapsamı küçüldü, eşik ölçülen değerde). Düşen eski doğrulama varlık iddiasının yerine aynı amaçlı
  // lottery desenini ölçen iddia kondu.
  // Y4-9c — Hesaplar ve Davetler sayfası silindi (settings 12 → 11): dosya sayısı 54 → 53, eşik ölçülen değerde.
  it('öz-test: glob en az 53 dosya buluyor (boş-glob sahte-yeşili yok)', () => {
    expect(KART_FILES.length).toBeGreaterThanOrEqual(53);
    expect(KART_FILES.some((f) => f.endsWith('gelir-formu.tsx'))).toBe(true);
    expect(KART_FILES.some((f) => f.endsWith('gelir-listesi.tsx'))).toBe(true);
    expect(KART_FILES.some((f) => f.endsWith('finans-grafikler.tsx'))).toBe(true);
    expect(KART_FILES.some((f) => f.endsWith('/lottery/results.tsx'))).toBe(true);
    expect(KART_FILES.some((f) => f.endsWith('/settings/kayit/kvkk.tsx'))).toBe(true);
    expect(KART_FILES.some((f) => f.endsWith('erisim-kayitlari.tsx'))).toBe(true);
    expect(KART_FILES.some((f) => f.endsWith('/ozet/ogretmen.tsx'))).toBe(true);
    expect(KART_FILES.some((f) => f.endsWith('ogretmen-ozet-tablosu.tsx'))).toBe(true);
    expect(KART_FILES.some((f) => f.endsWith('veli-ozet-etkilesim.tsx'))).toBe(true);
  });

  // Öz-test 2 — kapının GERÇEKTEN kırmızı olabildiğinin kanıtı: font-display
  // taşımayan örnek bir <CardTitle> dizgesi desene TAKILMALI.
  it('öz-test: font-display\'sız örnek <CardTitle> dizgesi kapıyı KIRMIZI yapar', () => {
    const eskiKalipOrnegi = '<CardTitle className="flex items-center gap-2">Örnek</CardTitle>';
    expect(fontDisplaySizAcilislar(eskiKalipOrnegi)).toHaveLength(1);

    const yeniKalipOrnegi = '<CardTitle className="flex items-center gap-2 font-display font-bold">Örnek</CardTitle>';
    expect(fontDisplaySizAcilislar(yeniKalipOrnegi)).toHaveLength(0);
  });

  it('taranan dosyalardaki her <CardTitle> açılışı font-display taşıyor', () => {
    const ihlaller: { dosya: string; acilislar: string[] }[] = [];
    for (const f of KART_FILES) {
      const eksikler = fontDisplaySizAcilislar(KART_SOURCES[f]);
      if (eksikler.length > 0) ihlaller.push({ dosya: f, acilislar: eksikler });
    }
    expect(ihlaller).toEqual([]);
  });
});
