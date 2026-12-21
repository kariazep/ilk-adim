// apps/web/tests/appshell-lazy-guard.test.ts
// AppShell tembel yükleme kaynak bekçisi — G28 Adım 3 ön-adımı (K4-C).
// `firebase-guard.test.ts` KLONU (o bekçi Y7-8'de silindi; kalıbı `bulut-bekcisi.test.ts` sürdürür):
// `import.meta.glob(..., { query: '?raw', import: 'default', eager: true })`
// ile router.tsx KAYNAK METİN olarak taranır, router HİÇ ÇALIŞTIRILMAZ —
// amaç yalnız yerleşim/desen doğrulaması (AppShell'in entry'den statik
// import edilmediğini, tembel chunk'ta ve guard sınırının İÇİNDE kaldığını
// kalıcı sabitlemek).
import { describe, it, expect } from 'vitest';

const ROUTER_SOURCE = import.meta.glob('../src/routes/router.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const kaynaklar = Object.entries(ROUTER_SOURCE);
const kaynak = kaynaklar[0]?.[1] ?? '';

describe('appshell-lazy-guard — kapsam özdenetimi (kör-tarama sigortası)', () => {
  it('router.tsx kaynağı gerçekten bulunuyor', () => {
    expect(kaynaklar.length).toBe(1);
    expect(kaynak.length).toBeGreaterThan(500);
  });
});

describe('appshell-lazy-guard — K1: AppShell statik import YOK', () => {
  it('"import { AppShell } from" satırı geçmez', () => {
    expect(kaynak.includes('import { AppShell } from')).toBe(false);
  });

  it('genel olarak app-shell modülüne statik (üst-seviye "import ... from") bağ yok', () => {
    const statikImportSatirlari = kaynak
      .split('\n')
      .filter((satir) => /^\s*import\s.*\sfrom\s.*app-shell/.test(satir));
    expect(statikImportSatirlari).toEqual([]);
  });
});

describe('appshell-lazy-guard — K2: AppShell dinamik import + lazy( sarmalı', () => {
  it('app-shell için dinamik import(...) çağrısı var', () => {
    expect(/import\(\s*['"]\.\.\/components\/layout\/app-shell['"]\s*\)/.test(kaynak)).toBe(true);
  });

  it('AppShell tanımı lazy( ile başlıyor (GirisSonrasiKapi İLE AYNI kalıp)', () => {
    expect(/const AppShell = lazy\(\s*\(\)\s*=>\s*import\(/.test(kaynak)).toBe(true);
  });

  it('lazy .then() adlandırılmış export\'u default\'a eşliyor (m.AppShell)', () => {
    expect(kaynak.includes('.then((m) => ({ default: m.AppShell }))')).toBe(true);
  });
});

describe('appshell-lazy-guard — K3: AppShell kullanımı suspended( ile sarmalı', () => {
  it('"element: suspended(<AppShell />)" geçiyor', () => {
    expect(kaynak.includes('suspended(<AppShell />)')).toBe(true);
  });

  it('çıplak "element: <AppShell />" (suspended sarmalı OLMADAN) ARTIK GEÇMEZ', () => {
    expect(/element:\s*<AppShell\s*\/>/.test(kaynak)).toBe(false);
  });
});

describe('appshell-lazy-guard — K4: guard sınırı korunur (dosya sırası kanıtı)', () => {
  it('<RequireOrg /> öğesi suspended(<AppShell />)\'ten ÖNCE geçiyor', () => {
    const requireOrgKonumu = kaynak.indexOf('<RequireOrg />');
    const appShellKonumu = kaynak.indexOf('suspended(<AppShell />)');
    expect(requireOrgKonumu).toBeGreaterThan(-1);
    expect(appShellKonumu).toBeGreaterThan(-1);
    expect(requireOrgKonumu).toBeLessThan(appShellKonumu);
  });

  it('tam guard zinciri (RequireAuth→RequireOrg) hepsi AppShell\'ten ÖNCE geçiyor', () => {
    const appShellKonumu = kaynak.indexOf('suspended(<AppShell />)');
    // G32 (2026-08-20) — zorunlu kurulum kapısı KALDIRILDI, zincir DÖRT guard'a
    // indi. Y2-1 (2026-11-12) — okul ağacındaki süre kapısı da sökülünce zincir
    // ÜÇ guard'a indi. Y3-4b (2026-11-16) — ikinci adım giriş kapısı da sökülünce
    // zincir İKİ guard'a indi. Y7-7 — giriş sonrası kapı kalktı; zincir
    // RequireAuth → RequireOrg → AppShell. Sıra iddiasının
    // kendisi (hepsi AppShell'ten ÖNCE) AYNEN geçerli, bekçi zayıflatılmadı.
    for (const isaret of [
      'element: <RequireAuth />',
      'element: <RequireOrg />',
    ]) {
      const konum = kaynak.indexOf(isaret);
      expect(konum, `"${isaret}" bulunamadı`).toBeGreaterThan(-1);
      expect(konum, `"${isaret}" AppShell'ten SONRA geçiyor`).toBeLessThan(appShellKonumu);
    }
  });
});

describe('appshell-lazy-guard — öz-test (kalıpların gerçekten yakaladığının kanıtı)', () => {
  it('statik import deseni statik import satırını yakalar', () => {
    const ornek = "import { AppShell } from '../components/layout/app-shell';";
    expect(ornek.includes('import { AppShell } from')).toBe(true);
  });

  it('çıplak element deseni sarmalanmamış kullanımı yakalar', () => {
    const ornek = '        element: <AppShell />,';
    expect(/element:\s*<AppShell\s*\/>/.test(ornek)).toBe(true);
    // Sarmalı biçim AYNI regex'e YAKALANMAZ (negatif kanıt):
    const sarmali = '        element: suspended(<AppShell />),';
    expect(/element:\s*<AppShell\s*\/>/.test(sarmali)).toBe(false);
  });

  it('guard-sırası deseni ters sırayı (AppShell guard\'dan ÖNCE gelseydi) yakalardı', () => {
    // Kasıtlı BOZUK örnek: AppShell guard'dan ÖNCE geçiyor. Gerçek K4
    // testindeki `toBeLessThan` iddiası (requireOrg < appShell) bu
    // örnekte BAŞARISIZ olurdu — kanıt: burada ters ilişki doğru çıkıyor.
    const bozukOrnek = 'element: suspended(<AppShell />) ... element: <RequireOrg />';
    const appShellKonumu = bozukOrnek.indexOf('suspended(<AppShell />)');
    const requireOrgKonumu = bozukOrnek.indexOf('<RequireOrg />');
    expect(requireOrgKonumu).toBeGreaterThan(appShellKonumu);
  });
});

// ──────────────────────────────────────────────────────────────────────────
// G113 dalga 1 · T9 — K5-K8: tembel yükleme hatasında tek yenileme, kök hata ekranı, iki Suspense
// sarmalayıcısı (kabuk düzeyi ve içerik düzeyi) ve yükleme kapısı fallback'i. Router yine KAYNAK
// METİN olarak taranır; router.tsx yorumlarına bu desenler YAZILMAZ (sayımlar yorumları da sayar).
// ──────────────────────────────────────────────────────────────────────────
const SATIRLAR = kaynak.split(/\r?\n/);
const TEMBEL_IMPORT_SATIRI = "import { tembelLazy as lazy } from '../lib/tembel-yukle';";
const KABUK_SUSPENDED_GOVDE =
  /function suspended\(node: ReactNode\) \{\s*return <Suspense fallback=\{<KapiYukleniyorTetik \/>\}>\{node\}<\/Suspense>;\s*\}/;
const ICERIK_SUSPENDED_GOVDE =
  /function suspendedIcerik\(node: ReactNode\) \{\s*return <Suspense fallback=\{<IcerikIskeleti \/>\}>\{node\}<\/Suspense>;\s*\}/;

/** Çakışmasız geçiş sayısı: `suspended(<` ile `suspendedIcerik(<` birbirinin alt dizesi DEĞİLDİR. */
function say(metin: string, parca: string): number {
  return metin.split(parca).length - 1;
}

/** `bas` ile `son` işaretleri arasındaki dilim (başlangıç işaretinin SONUNDAN bitiş işaretinin başına). */
function dilim(metin: string, bas: string, son: string): string {
  const basKonumu = metin.indexOf(bas);
  const sonKonumu = metin.indexOf(son, basKonumu + bas.length);
  if (basKonumu === -1 || sonKonumu === -1) return '';
  return metin.slice(basKonumu + bas.length, sonKonumu);
}

describe('appshell-lazy-guard — K5: tembel yükleme hatasında tek yenileme (tembelLazy lazy adıyla içe aktarılır)', () => {
  it("tam satır \"import { tembelLazy as lazy } from '../lib/tembel-yukle';\" var", () => {
    expect(SATIRLAR).toContain(TEMBEL_IMPORT_SATIRI);
  });

  it("'react' içe aktarma satırında lazy yok (React.lazy artık kullanılmıyor)", () => {
    const reactSatirlari = SATIRLAR.filter((satir) => /^import\s.*\sfrom 'react';?$/.test(satir));
    expect(reactSatirlari.length).toBeGreaterThan(0);
    for (const satir of reactSatirlari) expect(satir, satir).not.toMatch(/\blazy\b/);
  });
});

describe('appshell-lazy-guard — K6: kök rota hata ekranı', () => {
  it('hata ekranı özniteliği dosyada tam 1 kez geçer ve KokHataEkrani\'ne bağlıdır', () => {
    expect(say(kaynak, 'errorElement:')).toBe(1);
    expect(kaynak.includes('errorElement: <KokHataEkrani />')).toBe(true);
  });

  it('kök hata ekranı statik içe aktarılır (hata anında ek parça indirmeye gerek kalmaz)', () => {
    expect(SATIRLAR).toContain("import { KokHataEkrani } from './kok-hata';");
  });
});

describe('appshell-lazy-guard — K7: Suspense sarmalayıcıları kabuk ve içerik düzeyine ayrıldı', () => {
  const KABUK_BASI = 'element: suspended(<AppShell />)';
  const SAHNE_ROTA_BASI = "{ path: '/lottery/sahne/:lotteryId'";

  // Y2-3 — abonelik yüzeyi söküldü: ürün sahibi panelinden üç rota kalktı; içerik düzeyi çağrı sayısı
  // 85 → 82 (kabuk düzeyi 20 aynı). Y3-1 — ürün sahibi paneli bütünüyle söküldü: yönetim kabuğu (kabuk
  // düzeyi −1), 10 yönetim sayfası ve giriş sayfası rotası (içerik düzeyi −11); 20 / 82 / 102 → 19 / 71 / 90.
  // Y3-2b — destek yüzeyi söküldü: okul askısı ekranı rotası (kabuk düzeyi −1) ile iki Ayarlar › Destek
  // rotası (içerik düzeyi −2); 19 / 71 / 90 → 18 / 69 / 87.
  // Y3-3 — ön kayıt ve eski doğrulama yüzeyi söküldü: kabuk düzeyinde dört rota (eski doğrulama
  // yönlendirmesi, kura takip, iki sihirbaz rotası; −4) ve içerik düzeyinde iki rota (kuyruk, Ayarlar
  // sayfası; −2); 18 / 69 / 87 → 14 / 67 / 81.
  // Y3-4b — kimlik sayfaları söküldü: kabuk düzeyinde beş çağrı (ikinci adım giriş kapısı ile dört
  // kimlik sayfası; −5) ve içerik düzeyinde üç çağrı (üç kimlik sayfası; −3); 14 / 67 / 81 → 9 / 64 / 73.
  // Y4-2 — Görüşme Notları rotası (/meeting-notes) AppShell altında eklendi: içerik düzeyi +1;
  // 9 / 64 / 73 → 9 / 65 / 74.
  // Y4-3 — Mazeret Kayıtları rotası (/attendance/excuses) AppShell altında eklendi: içerik düzeyi +1;
  // 9 / 65 / 74 → 9 / 66 / 75.
  // Y4-4 — Dekont Onayları rotası (/fees/receipts) sayfa olmaktan çıktı, /fees'e yönlendirme oldu: içerik
  // düzeyi −1; 9 / 66 / 75 → 9 / 65 / 74.
  // Y4-6 — Öğretmen Odası sayfası (/portal/teacher) yönlendirmeye döndü (−1), Günlük Akış
  // (/daily-flow) ve Galeri (/gallery) sayfaları eklendi (+2): içerik düzeyi +1; 9 / 65 / 74 → 9 / 66 / 75.
  // Y4-9a — veli portalı (kabuk + Bugün + 11 alt sayfa haritası) ve Mesajlar sayfası yönlendirmeye döndü:
  // içerik düzeyi −14; 9 / 66 / 75 → 9 / 52 / 61.
  // Y4-9c — davet kabul sayfası ile Hesaplar ve Davetler sayfası yönlendirmeye döndü: içerik düzeyi −2;
  // 9 / 52 / 61 → 9 / 50 / 59.
  // Y7-7 (G18) — giriş sonrası kapı, kurulum, okulsuz hesap ve hukuki onay sayfaları kalktı (kabuk düzeyi
  // −4; giriş sayfası tembel değildi): 9 / 50 / 59 → 5 / 50 / 55.
  // Y8-3 (G16) — Ayarlar → Okul → Yedekleme sayfası (/settings/okul/yedekleme) eklendi: içerik düzeyi +1;
  // 5 / 50 / 55 → 5 / 51 / 56.
  // Y8-5 — Ayarlar → Okul → Güncelleme sayfası (/settings/okul/guncelleme) eklendi: içerik düzeyi +1;
  // 5 / 51 / 56 → 5 / 52 / 57.
  it('çağrı noktaları: suspended 5 + suspendedIcerik 52 = 57', () => {
    const kabuk = say(kaynak, 'suspended(<');
    const icerik = say(kaynak, 'suspendedIcerik(<');
    expect(kabuk).toBe(5);
    expect(icerik).toBe(52);
    expect(kabuk + icerik).toBe(57);
  });

  // Dilim, AppShell öğesinden Sahne sayfası rotasına kadardır (AppShell'in tüm çocukları; Sahne rotası
  // AppShell nesnesinin hemen ardındaki kardeştir, Y7-4); başlangıç işareti dilime girmez. Y3-1'den önce
  // bitiş işareti yönetim dalıydı, Y7-4'ten önce herkese açık kura rotasıydı.
  // Y4-2 — /meeting-notes rotası bu dilime girdi: 52 → 53. Y4-3 — /attendance/excuses: 53 → 54.
  // Y4-4 — /fees/receipts yönlendirmeye döndü (suspendedIcerik çağrısı yok): 54 → 53.
  // Y4-6 — /portal/teacher yönlendirmeye döndü (−1), /daily-flow ve /gallery eklendi (+2): 53 → 54.
  // Y4-9a — veli portalı kabuğu, Bugün sayfası ve /messages yönlendirmeye döndü (−3): 54 → 51. Veli alt
  // rota haritası (dilim dışındaydı, 11 çağrı) ve onu ölçen test kalktı.
  // Y4-9c — Hesaplar ve Davetler sayfası yönlendirmeye döndü: 51 → 50. Davet kabul rotası dilim dışındaydı.
  // Y8-3 (G16) — /settings/okul/yedekleme bu dilime girdi: 50 → 51.
  // Y8-5 — /settings/okul/guncelleme bu dilime girdi: 51 → 52.
  it("AppShell öğesinden Sahne sayfası rotasına kadar (AppShell'in tüm çocukları) hiç suspended(<, hepsi suspendedIcerik(<", () => {
    const govde = dilim(kaynak, KABUK_BASI, SAHNE_ROTA_BASI);
    expect(govde.length).toBeGreaterThan(1000);
    expect(say(govde, 'suspended(<')).toBe(0);
    expect(say(govde, 'suspendedIcerik(<')).toBe(52);
  });

  // Y4-9c — oturumdan bağımsız tek AuthLayout rotası (davet kabul sayfası) kalktı; onun içerik düzeyi
  // iskelete bağlı olduğunu ölçen test de kalktı. Y7-7 — AuthLayout / AuthSplitLayout ve onların
  // rotaları (giriş, okulsuz hesap, hukuki onay) kalktı: kaynakta iki kabuğun hiçbir izi kalmaz.
  it('giriş kabukları (AuthLayout, AuthSplitLayout) yönlendiricide yok; davet sayfasının tembel ithali yok', () => {
    expect(say(kaynak, 'AuthLayout')).toBe(0);
    expect(say(kaynak, 'AuthSplitLayout')).toBe(0);
    expect(kaynak.includes("import('./auth/invite')")).toBe(false);
  });

  // Y7-7 — giriş sonrası kapı, kurulum, okulsuz hesap ve hukuki onay sayfaları kalktı (her biri bir
  // `suspended(<` çağrısıydı); kalanlar AppShell, Sahne, iki hukuki metin ve 404 çağrılarıdır.
  it('kabuk düzeyinde KALAN çağrılar: AppShell, Sahne sayfası, hukuki metinler, 404 sayfası', () => {
    for (const parca of [
      'suspended(<AppShell />)',
      'suspended(<NotFoundPage />)',
      'suspended(<LotterySahnePage />)',
    ]) {
      expect(kaynak.includes(parca), parca).toBe(true);
    }
    for (const parca of ['GirisSonrasiKapi', 'OnboardingPage', 'NoOrganizationPage', 'HukukiOnayPage', 'LoginPage']) {
      expect(kaynak.includes(parca), parca).toBe(false);
    }
  });

  it('yönlendirme öğeleri ve üretici çağrıları DEĞİŞMEDİ (rota adresleri aynen)', () => {
    expect(kaynak.includes('{ path: \'/reminders/rules\', element: <Navigate to="/reminders/manual" replace /> }')).toBe(true);
    expect(kaynak.includes('{ path: \'/assistant\', element: <Navigate to="/help" replace /> }')).toBe(true);
    expect(say(kaynak, "...eskiRotaYonlendirmeleri('herkes').map(")).toBe(1);
    expect(say(kaynak, "...eskiRotaYonlendirmeleri('personel').map(")).toBe(1);
    expect(say(kaynak, '...grupKokleri().map(')).toBe(1);
  });
});

describe('appshell-lazy-guard — K8: fallback kaynakları (yükleme kapısı ve içerik iskeleti)', () => {
  it('suspended gövdesinin fallback\'i KapiYukleniyorTetik (tek tam sayfa kaplamayı sağlayıcı çizer)', () => {
    expect(KABUK_SUSPENDED_GOVDE.test(kaynak)).toBe(true);
  });

  it('suspendedIcerik gövdesinin fallback\'i IcerikIskeleti', () => {
    expect(ICERIK_SUSPENDED_GOVDE.test(kaynak)).toBe(true);
  });

  it('kök rota: yükleme kapısı sağlayıcısı FullPageLoading kaplamasını çizer ve Outlet\'i sarar', () => {
    expect(/<YuklemeKapisiProvider kaplama=\{<FullPageLoading \/>\}>\s*<Outlet \/>\s*<\/YuklemeKapisiProvider>/.test(kaynak)).toBe(true);
  });

  it('FullPageLoading dosyada tam 1 kez eleman olarak geçer (kök rotadaki kaplama)', () => {
    expect(say(kaynak, '<FullPageLoading')).toBe(1);
  });
});

describe('appshell-lazy-guard — K5-K8 öz-test (kalıpların gerçekten yakaladığının kanıtı)', () => {
  it('say(): suspended(< ile suspendedIcerik(< birbirini saymaz', () => {
    const ornek = 'a suspended(<A />) b suspendedIcerik(<B />) c suspendedIcerik(<C />) d suspended(<D />) e suspended(<E />)';
    expect(say(ornek, 'suspended(<')).toBe(3);
    expect(say(ornek, 'suspendedIcerik(<')).toBe(2);
  });

  it('dilim(): başlangıç işaretinin sonundan bitiş işaretinin başına kadar alır; işaret yoksa boş döner', () => {
    expect(dilim('x BAS içerik SON y', 'BAS', 'SON')).toBe(' içerik ');
    expect(dilim('x BAS içerik y', 'BAS', 'SON')).toBe('');
    expect(dilim('x içerik SON y', 'BAS', 'SON')).toBe('');
  });

  it('fallback kalıpları: yanlış fallback ya da sarmalayıcı değişimi yakalanır', () => {
    const dogruKabuk =
      'function suspended(node: ReactNode) {\n  return <Suspense fallback={<KapiYukleniyorTetik />}>{node}</Suspense>;\n}';
    const eskiKabuk =
      'function suspended(node: ReactNode) {\n  return <Suspense fallback={<FullPageLoading />}>{node}</Suspense>;\n}';
    expect(KABUK_SUSPENDED_GOVDE.test(dogruKabuk)).toBe(true);
    expect(KABUK_SUSPENDED_GOVDE.test(eskiKabuk)).toBe(false);
    const dogruIcerik =
      'function suspendedIcerik(node: ReactNode) {\r\n  return <Suspense fallback={<IcerikIskeleti />}>{node}</Suspense>;\r\n}';
    const yanlisIcerik =
      'function suspendedIcerik(node: ReactNode) {\n  return <Suspense fallback={<KapiYukleniyorTetik />}>{node}</Suspense>;\n}';
    expect(ICERIK_SUSPENDED_GOVDE.test(dogruIcerik)).toBe(true);
    expect(ICERIK_SUSPENDED_GOVDE.test(yanlisIcerik)).toBe(false);
  });

  it('K5 kalıbı: react satırında lazy bulunan bozuk örnek yakalanır', () => {
    const bozuk = "import { lazy, Suspense, type ReactNode } from 'react';";
    const dogru = "import { Suspense, type ReactNode } from 'react';";
    const desen = /^import\s.*\sfrom 'react';?$/;
    expect(desen.test(bozuk) && /\blazy\b/.test(bozuk)).toBe(true);
    expect(desen.test(dogru) && /\blazy\b/.test(dogru)).toBe(false);
  });
});
