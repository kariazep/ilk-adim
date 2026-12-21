// apps/web/tests/h1-parite-guard.test.ts — G30 Faz 7 (A7, YENİ bekçi).
// Kalıcı regresyon kapısı: sayfa başlığı (H1) TEK kaynaktan gelir —
// `PageContainer`'ın `title` prop'u (→ `components/ui/page-header.tsx`'in
// KENDİ `<h1>`'i, teknik-mimari.md §9.4 md.11: "her sayfa rotası TAM BİR
// <h1> üretir"). dekont-bucket-guard/design-guard İLE AYNI `import.meta.
// glob(...,'?raw',eager)` kaynak-taramalı kalıp.
//
// ÜÇ kural:
//   (1) `routes/**` altındaki EKRAN dosyalarında HAM bir `<h1` JSX etiketi
//       YOK (tek kaynak PageContainer→PageHeader).
//   (2) `<PageContainer` KULLANILAN dosyalarda `title=` varsa BOŞ/undefined
//       DEĞİL — `title` prop'unun TAMAMEN OMİT edilmesi (PageContainer
//       İÇERİK-YALNIZ modda — page-container.tsx'in KENDİ belgelediği
//       "opsiyonel kaçış kapısı") GEÇERLİ bir kullanımdır,
//       İHLAL DEĞİLDİR — yalnız `title=""` / `title={undefined}` gibi
//       AÇIKÇA boş bir değer verilmesi hata sayılır.
//   (3) G113 dalga 1 · T9 — başlığı JSX olan `<PageContainer` (avatar, rozet, sınıf
//       etiketi gibi) aynı açılışta `belgeBasligi` taşır: belge başlığı (document.title)
//       JSX'ten türetilemez ve kişi ya da sınıf adı belge başlığına yazılmaz. Açılış
//       etiketi süslü parantez derinliğine duyarlı okunur (kural (2)'nin `[^>]*` deseni
//       başlığın İÇİNDEKİ ilk `>`da kesilirdi).
//
// KAPSAM KARARI (kod içinde gerekçeli, kart §"Kapsam kararı" AYNEN):
// kendi kabuğunu taşıyan ekranlar `PageContainer` KULLANMAZ (AppShell'in İÇİNDE
// DEĞİLLER — kendi kabukları var, guards.tsx/
// router.tsx'in RequireOrg/AppShell ağacının — Y5-5b'den (2026-12-08) beri AppShell
// RequireOrg'un doğrudan çocuğudur, arada rol kapısı yoktur — DIŞINDA otururlar) — bu
// yüzden (1) numaralı kural için ANLAMSIZDIRLAR, açıkça İSTİSNA listesine
// alınır (aşağıda, her satır TEK gerekçeyle).
import { describe, it, expect } from 'vitest';

const TUM_ROTA_KAYNAKLARI = import.meta.glob('/src/routes/**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const TUM_ROTA_DOSYALARI = Object.keys(TUM_ROTA_KAYNAKLARI);

// İSTİSNA listesi — her satır TEK gerekçe. Bir dosya burada YOKSA "gerçek
// bir AppShell ekranı, PageContainer/H1 kuralına TABİ" varsayılır.
// Y7-7 — giriş, hukuki onay, kurulum ve okulsuz hesap ekranları (ve onların istisna satırları) kalktı;
// `routes/guards.tsx`in tam sayfa kapı ekranları başlığı ham `<h1` ile değil EmptyState `titleAs="h1"`
// ile çizer, istisna gerektirmez.
const ISTISNA_ONEK_LISTESI = [
  '/src/routes/dev/', // yalnız geliştirmede (`/dev/showcase` + ~18 bölüm
  // parçası) — production ekranı DEĞİL, teknik-mimari.md §9.5.
];
const ISTISNA_TAM_DOSYA_LISTESI = [
  '/src/routes/lottery/sahne.tsx', // G41 Görev 18 / Y7-4 — kura töreni Sahne sayfası: salonda
  // yansıtılan tam ekran görünüm, kendi kabuğu, AppShell'in DIŞINDA (PageContainer YOK).
  '/src/routes/hukuki/metin.tsx', // G108 — herkese açık hukuki metin sayfası; kendi kabuğu
  // (PageContainer YOK).
  '/src/routes/not-found.tsx', // 404 — AppShell/RequireOrg dışı wildcard.
  '/src/routes/kok-hata.tsx', // G113 T9 — kök hata ekranı: render ya da tembel yükleme hatasında
  // AppShell/PageContainer ağacının DIŞINDA tam sayfa çizilir (not-found.tsx emsali), görünür h1'i kendisi taşır.
];

function istisnaMi(dosyaYolu: string): boolean {
  return (
    ISTISNA_ONEK_LISTESI.some((onek) => dosyaYolu.includes(onek)) ||
    ISTISNA_TAM_DOSYA_LISTESI.some((tam) => dosyaYolu.endsWith(tam))
  );
}

const DENETLENEN_DOSYALAR = TUM_ROTA_DOSYALARI.filter((f) => !istisnaMi(f));

// ── Kural (1) — ham <h1> yok ─────────────────────────────────────────────
const HAM_H1_DESENI = /<h1\b/;

function hamH1TasiyorMu(kaynak: string): boolean {
  return HAM_H1_DESENI.test(kaynak);
}

// ── Kural (2) — PageContainer title boş/undefined DEĞİL ─────────────────
// CARD_TITLE_ACILIS (kart-basligi-paritesi.test.ts) İLE AYNI kalıp: açılış
// etiketini (özniteliklerle) yakalar, çok satırlı olabilir.
const PAGECONTAINER_ACILIS = /<PageContainer\b[^>]*>/g;

function bosBasliklaAcilanlar(kaynak: string): string[] {
  const eslesmeler = kaynak.match(PAGECONTAINER_ACILIS) ?? [];
  return eslesmeler.filter((acilis) => /title=""/.test(acilis) || /title=\{undefined\}/.test(acilis));
}

// ── Kural (3) — JSX başlıklı PageContainer belgeBasligi taşır ───────────────
// Açılış etiketi `<PageContainer` işaretinden derinlik 0'daki ilk `>` karakterine kadar okunur:
// süslü parantez derinliği izlenir (JSX başlığın içindeki `>` ve ok işlevleri açılışı kesmez),
// derinlik 0'daki tırnaklı öznitelik dizgeleri atlanır. Derinlik 0'daki `title=` değeri `{`,
// boşluk ya da yeni satırlar ve ardından `<` ile başlıyorsa başlık JSX'tir. Dize değişmezi,
// METIN anahtarı (`title={K.baslik}`), koşullu METIN ve değişken başlıklar dizedir: kural dışı
// (document.title başlığa düşer).
interface PageContainerAcilisi {
  jsxBaslik: boolean;
  belgeBasligi: boolean;
}

function baslikDegeriJsxMi(kaynak: string, degerBasi: number): boolean {
  if (kaynak[degerBasi] !== '{') return false;
  let j = degerBasi + 1;
  while (j < kaynak.length && /\s/.test(kaynak[j] ?? '')) j++;
  return kaynak[j] === '<';
}

function pageContainerAcilislari(kaynak: string): PageContainerAcilisi[] {
  const sonuc: PageContainerAcilisi[] = [];
  for (const es of kaynak.matchAll(/<PageContainer(?![\w.-])/g)) {
    let derinlik = 0;
    let tirnak: string | null = null;
    let jsxBaslik = false;
    let belgeBasligi = false;
    for (let i = (es.index ?? 0) + es[0].length; i < kaynak.length; i++) {
      const c = kaynak[i] ?? '';
      if (derinlik === 0) {
        if (tirnak !== null) {
          if (c === tirnak) tirnak = null;
          continue;
        }
        if (c === '"' || c === "'") {
          tirnak = c;
          continue;
        }
        if (c === '>') break;
        if (/\s/.test(kaynak[i - 1] ?? '')) {
          if (kaynak.startsWith('title=', i)) jsxBaslik = baslikDegeriJsxMi(kaynak, i + 'title='.length);
          else if (kaynak.startsWith('belgeBasligi=', i)) belgeBasligi = true;
        }
      }
      if (c === '{') derinlik++;
      else if (c === '}') derinlik--;
    }
    sonuc.push({ jsxBaslik, belgeBasligi });
  }
  return sonuc;
}

function belgeBasliksizJsxBasliklar(kaynak: string): number {
  return pageContainerAcilislari(kaynak).filter((acilis) => acilis.jsxBaslik && !acilis.belgeBasligi).length;
}

const PAGECONTAINER_DENETLENEN = TUM_ROTA_DOSYALARI.filter((f) => !f.includes('/src/routes/dev/'));

describe('H1/PageContainer parite bekçisi — kör-tarama sigortası', () => {
  it('glob en az 60 rota dosyası buluyor (boş-glob sahte-yeşili yok)', () => {
    expect(TUM_ROTA_DOSYALARI.length).toBeGreaterThanOrEqual(60);
  });

  it('istisna süzgeci GERÇEKTEN bir şey filtreliyor (0 istisna sahte-yeşili yok)', () => {
    expect(DENETLENEN_DOSYALAR.length).toBeLessThan(TUM_ROTA_DOSYALARI.length);
    expect(DENETLENEN_DOSYALAR.length).toBeGreaterThan(0);
  });
});

describe('H1/PageContainer parite bekçisi — öz-testler (K4: bekçinin KENDİ yüklemi çağrılır)', () => {
  it('öz-test: ham <h1> İÇEREN örnek kaynak hamH1TasiyorMu() ile KIRMIZI olur', () => {
    const ornek = 'export default function X() { return <h1 className="text-title">Merhaba</h1>; }';
    expect(hamH1TasiyorMu(ornek)).toBe(true);
  });

  it('öz-test: ham <h1> TAŞIMAYAN örnek kaynak hamH1TasiyorMu() ile YEŞİL kalır', () => {
    const ornek = 'export default function X() { return <PageContainer title="Başlık">İçerik</PageContainer>; }';
    expect(hamH1TasiyorMu(ornek)).toBe(false);
  });

  it('öz-test: title="" TAŞIYAN örnek PageContainer bosBasliklaAcilanlar() ile KIRMIZI olur', () => {
    const ornek = '<PageContainer title="">İçerik</PageContainer>';
    expect(bosBasliklaAcilanlar(ornek)).toHaveLength(1);
  });

  it('öz-test: title={undefined} TAŞIYAN örnek PageContainer KIRMIZI olur', () => {
    const ornek = '<PageContainer title={undefined}>İçerik</PageContainer>';
    expect(bosBasliklaAcilanlar(ornek)).toHaveLength(1);
  });

  it('öz-test: title HİÇ VERİLMEYEN örnek PageContainer YEŞİL kalır (kaçış kapısı GEÇERLİ)', () => {
    const ornek = '<PageContainer>İçerik</PageContainer>';
    expect(bosBasliklaAcilanlar(ornek)).toHaveLength(0);
  });

  it('öz-test: dolu title TAŞIYAN örnek PageContainer YEŞİL kalır', () => {
    const ornek = '<PageContainer title={K.baslik} description={K.aciklama}>İçerik</PageContainer>';
    expect(bosBasliklaAcilanlar(ornek)).toHaveLength(0);
  });
});

describe('H1/PageContainer parite bekçisi — gerçek denetim', () => {
  it('istisna DIŞINDAKİ hiçbir rota dosyası ham <h1> taşımıyor', () => {
    const ihlaller = DENETLENEN_DOSYALAR.filter((f) => hamH1TasiyorMu(TUM_ROTA_KAYNAKLARI[f]));
    expect(ihlaller).toEqual([]);
  });

  it('`<PageContainer` kullanan hiçbir dosyada title="" / title={undefined} yok', () => {
    const ihlaller: { dosya: string; acilislar: string[] }[] = [];
    for (const f of TUM_ROTA_DOSYALARI) {
      const boslar = bosBasliklaAcilanlar(TUM_ROTA_KAYNAKLARI[f]);
      if (boslar.length > 0) ihlaller.push({ dosya: f, acilislar: boslar });
    }
    expect(ihlaller).toEqual([]);
  });
});

describe('H1/PageContainer parite bekçisi — kural (3) öz-testler (JSX başlık belgeBasligi ister)', () => {
  it('öz-test: tek satır JSX başlık, belgeBasligi yok → KIRMIZI', () => {
    const ornek = '<PageContainer title={<span>Ad Soyad</span>}>İçerik</PageContainer>';
    expect(belgeBasliksizJsxBasliklar(ornek)).toBe(1);
  });

  it('öz-test: çok satırlı title={ + yeni satır + <span>, belgeBasligi yok → KIRMIZI', () => {
    const ornek = [
      '<PageContainer',
      '  title={',
      '    <span className="inline-flex items-center gap-3">',
      '      {adSoyad}',
      '    </span>',
      '  }',
      '  description={tarih}',
      '>',
      '  İçerik',
      '</PageContainer>',
    ].join('\n');
    expect(belgeBasliksizJsxBasliklar(ornek)).toBe(1);
  });

  it('öz-test: belgeBasligi başlıktan SONRA yazılmış → YEŞİL (başlığın içindeki > açılışı kesmez)', () => {
    const ornek = [
      '<PageContainer',
      '  title={<ClassBadge colorIndex={sinif.colorIndex} name={sinif.name} onClick={() => ac(1)} />}',
      '  belgeBasligi={K.detay.belgeBasligi}',
      '>',
      '  İçerik',
      '</PageContainer>',
    ].join('\n');
    expect(belgeBasliksizJsxBasliklar(ornek)).toBe(0);
    expect(pageContainerAcilislari(ornek)).toEqual([{ jsxBaslik: true, belgeBasligi: true }]);
  });

  it('öz-test: belgeBasligi başlıktan ÖNCE yazılmış → YEŞİL', () => {
    const ornek = '<PageContainer belgeBasligi="Öğrenci" title={<b>Ad</b>}>İçerik</PageContainer>';
    expect(belgeBasliksizJsxBasliklar(ornek)).toBe(0);
  });

  it('öz-test: dize / METIN anahtarı / koşullu METIN başlıkları kural DIŞI → YEŞİL', () => {
    expect(belgeBasliksizJsxBasliklar('<PageContainer title="Başlık">İçerik</PageContainer>')).toBe(0);
    expect(belgeBasliksizJsxBasliklar('<PageContainer title={K.baslik} description={K.aciklama}>İçerik</PageContainer>')).toBe(0);
    expect(belgeBasliksizJsxBasliklar('<PageContainer title={kosul ? K.a : K.b}>İçerik</PageContainer>')).toBe(0);
    expect(belgeBasliksizJsxBasliklar('<PageContainer title={pageTitle}>İçerik</PageContainer>')).toBe(0);
    expect(belgeBasliksizJsxBasliklar('<PageContainer>İçerik</PageContainer>')).toBe(0);
  });

  it('öz-test: başka bir bileşenin title={<... öznitelikleri (derinlik 1) PageContainer kuralını tetiklemez', () => {
    const ornek = '<PageContainer title="Sınıflar" actions={<Kart title={<b>x</b>} />}>İçerik</PageContainer>';
    expect(belgeBasliksizJsxBasliklar(ornek)).toBe(0);
  });

  it('öz-test: derinlik 0 dizgesindeki > karakteri açılışı kesmez', () => {
    const ornek = '<PageContainer description="a > b" title={<b>Ad</b>}>İçerik</PageContainer>';
    expect(belgeBasliksizJsxBasliklar(ornek)).toBe(1);
  });

  it('öz-test: PageContainer ile başlayan başka bileşen adı (PageContainerKabuk) sayılmaz', () => {
    const ornek = '<PageContainerKabuk title={<b>Ad</b>}>İçerik</PageContainerKabuk>';
    expect(pageContainerAcilislari(ornek)).toEqual([]);
  });
});

describe('H1/PageContainer parite bekçisi — kural (3) gerçek denetim', () => {
  it('JSX başlıklı hiçbir <PageContainer belgeBasligi\'sız değil (routes/dev hariç)', () => {
    const ihlaller = PAGECONTAINER_DENETLENEN.filter((f) => belgeBasliksizJsxBasliklar(TUM_ROTA_KAYNAKLARI[f]) > 0);
    expect(ihlaller).toEqual([]);
  });

  it('kör-tarama sayacı: routes/** içinde JSX başlıklı açılış TAM 3 (classes/detail, children/detail, reports/view)', () => {
    const jsxBasliklilar = PAGECONTAINER_DENETLENEN.flatMap((f) =>
      pageContainerAcilislari(TUM_ROTA_KAYNAKLARI[f])
        .filter((acilis) => acilis.jsxBaslik)
        .map(() => f),
    );
    expect(jsxBasliklilar.sort()).toEqual([
      '/src/routes/children/detail.tsx',
      '/src/routes/classes/detail.tsx',
      '/src/routes/reports/view.tsx',
    ]);
  });

  it('kör-tarama sigortası: açılış okuyucusu routes/** içinde en az 40 <PageContainer açılışı buluyor', () => {
    const toplam = PAGECONTAINER_DENETLENEN.reduce(
      (t, f) => t + pageContainerAcilislari(TUM_ROTA_KAYNAKLARI[f]).length,
      0,
    );
    expect(toplam).toBeGreaterThanOrEqual(40);
  });
});
