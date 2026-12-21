// apps/web/tests/features/odak-halkasi-guard.test.ts — G30 Faz 4d (D2 + §6)
// Kalıcı regresyon kapısı: input/textarea odağında ÇİFT halka bir daha
// dönmesin. Kök neden (D2 kart bulgusu, o tarihte styles/app.css:389-401):
// `input:focus, select:focus, textarea:focus { border-color; box-shadow }`
// (katmansız, global) VE components/ui/input.tsx + textarea.tsx'in KENDİ
// `focus-visible:outline-2 outline-offset-2 outline-natural-accent`'i AYNI
// ANDA uygulanıyordu — iki ayrı görsel halka. Çözüm: outline KALIR (WCAG
// 2.4.11/2.4.13 için güçlü tek sinyal), global kuraldan YALNIZ box-shadow
// satırı kaldırıldı, border-color (v2 kimlik rengi) KORUNDU.
//
// design-guard.test.ts İLE AYNI `import.meta.glob(...,'?raw',eager)` kaynak
// okuma kalıbı. İKİ YÖNLÜ öz-test (kart §6 AYNEN — sahte-yeşil YASAK):
// (a) box-shadow İÇEREN bir örnek blok kapıyı KIRMIZI yapmalı; (b) outline
// TAŞIMAYAN bir örnek bileşen dizgesi de kapıyı KIRMIZI yapmalı.
import { describe, it, expect } from 'vitest';

const SOURCES = import.meta.glob(
  ['/src/styles/app.css', '/src/components/ui/input.tsx', '/src/components/ui/textarea.tsx'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

function appCssKaynagi(): string {
  const dosya = Object.keys(SOURCES).find((f) => f.endsWith('/styles/app.css'));
  if (!dosya) throw new Error('app.css glob ile bulunamadı — desen kırık olabilir.');
  return SOURCES[dosya];
}

function bilesenKaynagi(dosyaAdi: 'input.tsx' | 'textarea.tsx'): string {
  const dosya = Object.keys(SOURCES).find((f) => f.endsWith(`/components/ui/${dosyaAdi}`));
  if (!dosya) throw new Error(`${dosyaAdi} glob ile bulunamadı — desen kırık olabilir.`);
  return SOURCES[dosya];
}

// `input:focus, select:focus, textarea:focus { ... }` bloğunun GÖVDESİNİ
// çıkarır (yalnız bu kurala bakar — sayfadaki başka bir `box-shadow`
// kullanımı yanlış-pozitif üretmesin diye kapsam DAR tutuldu).
const ODAK_BLOGU = /input:focus,\s*select:focus,\s*textarea:focus\s*\{([^}]*)\}/;

function odakBlokGovdesi(cssKaynagi: string): string {
  const eslesme = cssKaynagi.match(ODAK_BLOGU);
  if (!eslesme) throw new Error('input:focus/select:focus/textarea:focus bloğu app.css\'te bulunamadı.');
  return eslesme[1];
}

// G30 Faz 7 (A3) — bekçinin GERÇEK yüklemi: alt satırdaki asıl test (72-79)
// bu fonksiyonu çağırır, öz-test (b) de AYNI fonksiyonu çağırır — öncesinde
// öz-test (b) kendi elle yazdığı bir `expect(...).not.toMatch(...)` ile
// hiçbir GERÇEK kod yolunu ÇALIŞTIRMADAN "kırmızı olurdu" iddia ediyordu
// (totoloji: string'in kendisi zaten deseni taşımıyordu, bu triviel doğru).
// Şimdi ikisi de outlineHalkasiVarMi()'yi çağırıyor — öz-test GERÇEKTEN bu
// fonksiyonun ayırt edebildiğini kanıtlıyor.
function outlineHalkasiVarMi(kaynak: string): boolean {
  return (
    /focus-visible:outline-2/.test(kaynak) &&
    /focus-visible:outline-offset-2/.test(kaynak) &&
    /focus-visible:outline-natural-accent/.test(kaynak)
  );
}

describe('input/textarea çift odak halkası — regresyon kapısı (G30 Faz 4d D2)', () => {
  // Öz-test (a) — kapının GERÇEKTEN kırmızı olabildiğinin kanıtı: box-shadow
  // İÇEREN örnek bir blok gövdesi tespit edilmeli.
  it('öz-test: box-shadow İÇEREN örnek blok gövdesi kapıyı KIRMIZI yapar', () => {
    const eskiKalipOrnegi = `
      input:focus, select:focus, textarea:focus {
        border-color: var(--color-natural-accent);
        box-shadow: 0 0 0 3px var(--color-natural-accent-bg);
      }
    `;
    expect(odakBlokGovdesi(eskiKalipOrnegi)).toMatch(/box-shadow/);
  });

  // Öz-test (b) — outline TAŞIMAYAN bir bileşen dizgesi de kapıyı kırmızı
  // yapmalı. `outlineHalkasiVarMi` — asıl testin (72-79 altında) ÇAĞIRDIĞI
  // AYNI yüklem — burada da çağrılır (elle yazılmış bir `expect(...).not.
  // toMatch(...)` DEĞİL): bu, öz-testin kendi başına doğru olan bir cümle
  // DEĞİL, gerçek kod yolunun ayırt-edebilirliğinin kanıtı olmasını sağlar.
  it('öz-test: outline TAŞIMAYAN örnek bileşen dizgesi kapıyı KIRMIZI yapar', () => {
    const outlinesizOrnek = 'flex h-11 w-full rounded-lg border bg-natural-surface-raised px-3 text-body';
    expect(outlineHalkasiVarMi(outlinesizOrnek)).toBe(false);
  });

  it('app.css odak bloğunda box-shadow YOK (border-color KORUNDU)', () => {
    const govde = odakBlokGovdesi(appCssKaynagi());
    expect(govde).not.toMatch(/box-shadow/);
    expect(govde).toMatch(/border-color:\s*var\(--color-natural-accent\)/);
  });

  it.each(['input.tsx', 'textarea.tsx'] as const)(
    '%s KENDİ outline halkasını taşımaya devam ediyor (WCAG 2.4.11/2.4.13 sinyali)',
    (dosyaAdi) => {
      expect(outlineHalkasiVarMi(bilesenKaynagi(dosyaAdi))).toBe(true);
    },
  );
});
