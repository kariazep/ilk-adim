// apps/web/tests/features/ayar-rotalari-bekci.test.ts — G55 (spec R2/R3, KARAR-023)
// Ayar rota sözleşmesinin bekçisi. Dalga 0: (a) tavan, (b) tekillik/şema/8 çift.
// Dalga 1 ekler: (c) her rota router'da kayıtlı, (d) eski yol elle yazılmamış,
// (e) kaynakta eski literal kalmamış, (f) arama dizini ↔ sözleşme ↔ çıpa. (g) e2e duman senkronu Y7-7'de
// tarayıcı e2e ağacıyla kalktı: çiftlerin varışı tests/routes/eski-yol-yonlendirme.test.tsx'te gerçek
// bileşenle ölçülür.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AYARLAR_KOK,
  AYAR_GRUP_TAVANI,
  AYAR_ROTALARI,
  GRUP_SLUGLARI,
  eskiRotaYonlendirmeleri,
  grupIlkRotasi,
  grupKokleri,
  konumBul,
  sayfaRotasi,
  type AyarRotasi,
} from '../../src/features/settings/ayar-rotalari';
import { AYAR_DIZINI, aramaEslesenler } from '../../src/features/settings/ayar-dizini';

// Spec §4 tablosu — 8 satır, ELLE yazılı beklenti (sözleşme bunu üretmek zorunda).
// G67-C Görev 2 (Sonnet-B) — /settings/academic-year → /settings/okul/egitim-yili çifti eklendi.
// Y2-1: abonelik planı sayfası söküldü, çifti de tablodan çıktı (13 → 12).
// Y3-2b: destek sayfası söküldü, iki çifti (sayfa + alt rota) tablodan çıktı (12 → 10).
// Y3-3: ön kayıt sayfası söküldü, çifti tablodan çıktı (10 → 9).
// Y4-9c: Hesaplar ve Davetler sayfası kalktı, çifti tablodan çıktı (9 → 8); eski adresleri router.tsx'te
// elle yazılmış yönlendirmedir (eski-yol-yonlendirme.test.tsx ölçer).
const SPEC_TABLOSU = [
  ['/settings/organization', '/settings/okul/bilgiler'],
  ['/settings/locations', '/settings/okul/kampusler'],
  ['/settings/academic-year', '/settings/okul/egitim-yili'],
  ['/settings/evrak', '/settings/kayit/evrak'],
  ['/settings/privacy', '/settings/kayit/kvkk'],
  ['/settings/bulletins', '/settings/isleyis/gunluk-akis'],
  ['/settings/attendance-alerts', '/settings/isleyis/devamsizlik'],
  ['/settings/profile', '/settings/hesabim'],
] as const;

// Y8-3 (G16) — eski adresi olan sayfaların eski yolları (`eskiRota` isteğe bağlı).
function eskiRotalar(): string[] {
  return (AYAR_ROTALARI as readonly AyarRotasi[]).flatMap((r) => (r.eskiRota === undefined ? [] : [r.eskiRota]));
}

describe('(a) grup tavanı (KARAR-017)', () => {
  // Tavan sabiti 5 KALIR (KARAR-017, teknik-mimari §9.4 md.12: "en fazla beş grup");
  // Y3-2b'de Destek grubu söküldü, grup sayısı 5 → 4.
  it('grup tavanı 5, grup sayısı 4 ve tavanı aşmıyor', () => {
    expect(AYAR_GRUP_TAVANI).toBe(5);
    expect(GRUP_SLUGLARI).toHaveLength(4);
    expect(GRUP_SLUGLARI.length).toBeLessThanOrEqual(AYAR_GRUP_TAVANI);
  });
  it('her grubun en az bir sayfası var (boş grup yok)', () => {
    for (const g of GRUP_SLUGLARI) expect(AYAR_ROTALARI.some((r) => r.grup === g)).toBe(true);
  });
});

describe('(b) rota şeması ve tekillik', () => {
  // Y4-9c (F1) — sıra da sabittir: kalan sekiz sayfanın sırası ve yolu değişmedi (Y5-5b: izin alanı kalktı).
  // Y8-3 (G16): Okul grubunun sonuna Yedekleme sayfası girdi (8 → 9).
  // Y8-5 (G16): Yedekleme'den sonra Güncelleme sayfası girdi (9 → 10).
  it('10 sayfa, sırasıyla; hesaplar sayfası yok', () => {
    expect(AYAR_ROTALARI.map((r): string => r.rota)).toEqual([
      '/settings/okul/bilgiler',
      '/settings/okul/kampusler',
      '/settings/okul/egitim-yili',
      '/settings/okul/yedekleme',
      '/settings/okul/guncelleme',
      '/settings/kayit/evrak',
      '/settings/kayit/kvkk',
      '/settings/isleyis/gunluk-akis',
      '/settings/isleyis/devamsizlik',
      '/settings/hesabim',
    ]);
    expect(AYAR_ROTALARI.map((r): string => r.sayfa)).not.toContain('hesaplar');
  });
  // Y8-3 (G16): `eskiRota` isteğe bağlıdır; eski adresi olmayan ilk sayfa Yedekleme'dir.
  it('rota/eskiRota tekil, /settings/ ile başlıyor, kümeler kesişmiyor', () => {
    const rotalar: string[] = AYAR_ROTALARI.map((r) => r.rota);
    const eskiler = eskiRotalar();
    expect(new Set(rotalar).size).toBe(rotalar.length);
    expect(new Set(eskiler).size).toBe(eskiler.length);
    expect(rotalar.filter((r) => eskiler.includes(r))).toEqual([]);
    for (const r of AYAR_ROTALARI) expect(r.rota.startsWith(`${AYARLAR_KOK}/`)).toBe(true);
    for (const e of eskiler) expect(e.startsWith(`${AYARLAR_KOK}/`)).toBe(true);
  });
  // Y8-5 (G16): Güncelleme sayfasının da eski adresi yoktur.
  it('eski adresi olmayan sayfalar okul/yedekleme ve okul/guncelleme; yönlendirme üretmez', () => {
    const adressizler = (AYAR_ROTALARI as readonly AyarRotasi[])
      .filter((r) => r.eskiRota === undefined)
      .map((r) => `${r.grup}/${r.sayfa}`);
    expect(adressizler).toEqual(['okul/yedekleme', 'okul/guncelleme']);
    const yeniler = eskiRotaYonlendirmeleri('personel').map((c) => c.yeni);
    expect(yeniler).not.toContain('/settings/okul/yedekleme');
    expect(yeniler).not.toContain('/settings/okul/guncelleme');
  });
  it('çok sayfalı grup /settings/<grup>/<sayfa>, tek sayfalı grup /settings/<grup> (KARAR-020)', () => {
    for (const r of AYAR_ROTALARI) {
      const grupSayfaSayisi = AYAR_ROTALARI.filter((x) => x.grup === r.grup).length;
      expect(r.rota).toBe(grupSayfaSayisi === 1 ? `${AYARLAR_KOK}/${r.grup}` : `${AYARLAR_KOK}/${r.grup}/${r.sayfa}`);
    }
    expect(grupKokleri()).toEqual(['okul', 'kayit', 'isleyis']);
  });
  it('yalnız hesabim/profil herkese açık; hiçbir sayfa izin alanı taşımaz (Y5-5b)', () => {
    for (const r of AYAR_ROTALARI as readonly AyarRotasi[]) {
      expect('izin' in r).toBe(false);
      if (r.grup === 'hesabim') {
        expect(r.herkes).toBe(true);
      } else {
        expect(r.herkes).toBeUndefined();
      }
    }
  });
  it('spec §4 tablosu: 8 eski→yeni çifti veriden üretiliyor (elle 8 satır YOK)', () => {
    const uretilen = [...eskiRotaYonlendirmeleri('herkes'), ...eskiRotaYonlendirmeleri('personel')].map((c) => [c.eski, c.yeni]);
    expect(uretilen).toHaveLength(SPEC_TABLOSU.length);
    for (const [eski, yeni] of SPEC_TABLOSU) expect(uretilen).toContainEqual([eski, yeni]);
    expect(eskiRotaYonlendirmeleri('herkes')).toEqual([{ eski: '/settings/profile', yeni: '/settings/hesabim' }]);
  });
});

describe('konum ve erişim yardımcıları', () => {
  it('konumBul: tam yol, sondaki eğik çizgi, alt rotasız sayfanın altı eşleşmez, bilinmeyen yol', () => {
    expect(konumBul('/settings/okul/kampusler')?.sayfa.sayfa).toBe('kampusler');
    expect(konumBul('/settings/okul/kampusler/')?.sayfa.sayfa).toBe('kampusler');
    expect(konumBul('/settings/okul/kampusler/tk-1')).toBeNull();
    expect(konumBul('/settings/hesabim')?.grup).toBe('hesabim');
    expect(konumBul('/settings')).toBeNull();
    expect(konumBul('/settings/okul')).toBeNull();
    expect(konumBul('/settings/organization')).toBeNull();
  });
  it('grupIlkRotasi: her grubun katalogdaki ilk sayfası', () => {
    expect(grupIlkRotasi('okul')).toBe('/settings/okul/bilgiler');
    expect(grupIlkRotasi('kayit')).toBe('/settings/kayit/evrak');
    expect(grupIlkRotasi('isleyis')).toBe('/settings/isleyis/gunluk-akis');
    expect(grupIlkRotasi('hesabim')).toBe('/settings/hesabim');
  });
  it('sayfaRotasi tip düzeyinde yalnız gerçek çiftleri kabul eder', () => {
    expect(sayfaRotasi('okul/kampusler').eskiRota).toBe('/settings/locations');
    // @ts-expect-error — çapraz eşleşme (okul grubunda kvkk yok) DERLENMEZ; tsc bunu doğrular.
    expect(sayfaRotasi('okul/kvkk')).toBeUndefined();
  });
});

// G55 Dalga 1 — (c)-(f) router.tsx/guards.tsx senkronunu ZORLAR (e2e senkronu (g) Y7-7'de kalktı).
const dirname = path.dirname(fileURLToPath(import.meta.url));
const oku = (rel: string) => readFileSync(path.resolve(dirname, rel), 'utf8');
const ROUTER = oku('../../src/routes/router.tsx');
const GUARDS = oku('../../src/routes/guards.tsx');

const TUM_KAYNAK = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const ROTA_DOSYALARI = import.meta.glob('/src/routes/settings/**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const AYAR_BILESENLERI = import.meta.glob('/src/features/settings/components/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const MASAUSTU_BILESENLERI = import.meta.glob('/src/features/masaustu/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('(c) her yeni rota router.tsx\'te literal kayıtlı', () => {
  // Dalga 0 dersi (bkz. ayar-rotalari.ts başlığı) — bugün hiçbir kayıtta `altRota`
  // yok (alan genel sözleşmedir); `as const satisfies` her kaydı KENDİ dar tipinde
  // tuttuğu için genişletme (`readonly AyarRotasi[]`) olmadan TS2339 verir.
  it.each((AYAR_ROTALARI as readonly AyarRotasi[]).map((r) => [r.rota, r] as const))('%s', (_, r) => {
    expect(ROUTER).toContain(`path: '${r.rota}'`);
    if (r.altRota) expect(ROUTER).toContain(`path: '${r.rota}/${r.altRota}'`);
  });
});

describe('(d) eski yollar elle yazılmaz — veriden üretilir', () => {
  it('router.tsx\'te hiçbir eskiRota literal\'i yok; iki üretim çağrısı var', () => {
    for (const e of eskiRotalar()) expect(ROUTER).not.toContain(`path: '${e}'`);
    expect(ROUTER).toContain("eskiRotaYonlendirmeleri('herkes')");
    expect(ROUTER).toContain("eskiRotaYonlendirmeleri('personel')");
    expect(ROUTER).toContain('grupKokleri()');
  });
  it("guards.tsx'te elle /settings literal'i yok", () => {
    expect(GUARDS).not.toMatch(/['"]\/settings\//);
  });
});

describe('(e) kaynak ağacında eski /settings literal\'i kalmadı (yorum satırları hariç)', () => {
  const eskiler = eskiRotalar().map((e) => e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  // Yalnız dizge literal'leri: tırnak + eski yol + (tırnak | / | # | ?). Yorum satırları atlanır.
  const DESEN = new RegExp(`['"\`](?:${eskiler.join('|')})(?=['"\`/#?])`);
  const YORUM = /^\s*(\/\/|\*|\/\*|\{\/\*)/;
  const MUAF = ['/src/features/settings/ayar-rotalari.ts'];
  it('öz-test: desen literal\'i yakalar, yeni yolu ve yorumu yakalamaz', () => {
    expect(DESEN.test("to: '/settings/privacy'")).toBe(true);
    expect(DESEN.test("href: '/settings/locations/'")).toBe(true);
    expect(DESEN.test("to: '/settings/kayit/kvkk'")).toBe(false);
    expect(DESEN.test("'/settings/evraklar'")).toBe(false);
    expect(YORUM.test("  // `/settings/privacy`'den yönetilir")).toBe(true);
  });
  // Düzeltme turu 1 (Opus [yuksek]) — YORUM yalnız bir blok yorumun İLK satırını
  // (ya da `*` önekli devam satırını) tanıyordu; çok satırlı bir JSX yorumunun
  // ({/* ... */}) düz metinle devam eden gövde satırları (child-form.tsx'teki "KVKK Onayları" kartı yorumu
  // gibi, `*` öneksiz) yanlış-pozitif üretiyordu. Blok durumu artık satır satır
  // İZLENİYOR: bir satır blok açıp aynı satırda kapatmıyorsa, kapanan `*/` satırına
  // KADAR sonraki TÜM satırlar (önekleri ne olursa olsun) yorum sayılır.
  const BLOK_ACAR = /(\/\*|\{\/\*)/;
  const BLOK_KAPAR = /\*\//;
  it('ihlal listesi boş', () => {
    const ihlaller: string[] = [];
    for (const [dosya, kaynak] of Object.entries(TUM_KAYNAK)) {
      if (MUAF.includes(dosya)) continue;
      let blokIcinde = false;
      kaynak.split('\n').forEach((satir, i) => {
        const buSatirYorum = blokIcinde || YORUM.test(satir);
        if (blokIcinde) {
          if (BLOK_KAPAR.test(satir)) blokIcinde = false;
        } else if (BLOK_ACAR.test(satir) && !BLOK_KAPAR.test(satir)) {
          blokIcinde = true;
        }
        if (!buSatirYorum && DESEN.test(satir)) ihlaller.push(`${dosya}:${i + 1}: ${satir.trim()}`);
      });
    }
    expect(ihlaller).toEqual([]);
  });
});

describe('(f) arama dizini ↔ sözleşme ↔ DOM çıpası', () => {
  // NOT (Sonnet-B, G55-D1) — plan taslağı burada 38 yazıyordu; canlı dosyada
  // ÖLÇÜLEN kayıt sayısı 39'dur (`grep -c "cipa: '"` — evrak/uyeler'de kasıtlı
  // tekrarlanan çıpalar dahil, hiçbiri SİLİNMEDİ). En küçük düzeltme: beklenti
  // ÖLÇÜLEN sayıya çekildi; rapora kanıtla yazıldı (Opus denetiminde yeniden
  // ölçülebilir).
  // G46 Dalga B: ayar-sozlesme-ozel-hususlar eklendi (39 → 40).
  // G67-C Görev 2 (Sonnet-B): ayar-cari-yil/ayar-yil-devri/ayar-devir-gecmisi eklendi (40 → 43).
  // G108 T19c (Sonnet-B): ayar-giris-yontemi eklendi (43 → 44).
  // Y2-1: ayar-abonelik kaydı çıktı (44 → 43).
  // Y3-2b: ayar-destek kaydı çıktı (43 → 42).
  // Y3-3: ayar-on-kayit-durum kaydı çıktı (42 → 41).
  // Y3-4b: iki Profilim kaydı çıktı (41 → 39).
  // Y3-5b: kısa mesaj şablonu kaydı çıktı (39 → 38).
  // Y4-9c: Hesaplar ve Davetler sayfasının üç kaydı çıktı (38 → 35).
  // Y5-4 (2026-12-07): kampüs personeli kaydı çıktı (35 → 34).
  // Y7-5 P2 (2026-12-15): ayar-okul-muduru kaydı eklendi (34 → 35).
  // Y7-7 (G6, 2026-12-15): ayar-eposta kaydı çıktı, ayar-tanilama kaydı eklendi (35 → 35); ayar-giris-yontemi
  // kaydının çıpası ayar-uygulama-kilidi oldu.
  // Y8-3 (G16, 2026-12-17): ayar-yedek ve ayar-yedek-klasoru kayıtları eklendi (35 → 37).
  // Y8-4 (2026-12-17): ayar-geri-yukleme ve ayar-kopya-kapat kayıtları eklendi (37 → 39).
  // Y8-5 (2026-12-18): ayar-guncelleme ve ayar-guncelleme-kur kayıtları eklendi (39 → 41).
  it('41 kayıt; her kayıt gerçek bir sayfaya bağlı; hiçbir kayıt izin alanı taşımaz; hesaplar sayfasının kaydı yok', () => {
    expect(AYAR_DIZINI).toHaveLength(41);
    expect(AYAR_DIZINI.filter((k) => k.sayfa.endsWith('/hesaplar')).map((k) => k.ad)).toEqual([]);
    for (const k of AYAR_DIZINI) {
      expect(sayfaRotasi(k.sayfa)).toBeDefined();
      expect('izin' in k).toBe(false);
    }
  });
  // G55 Dalga 4 (KARAR-022) — "İşlem ve Erişim Kayıtları" kaydı eskiden sayfanın izninden DAR bir izin
  // (`org.audit`, yalnız kurucu) taşıyordu. Y5-5b (2026-12-08, K-Y5-16 (a)): dar izin kalktı, kayıt sayfasının
  // öbür kayıtları gibi aramada koşulsuz listelenir.
  it('ayar-erisim-kayitlari kaydı kayit/kvkk sayfasına bağlı ve aramada listelenir', () => {
    const kayit = AYAR_DIZINI.find((k) => k.cipa === 'ayar-erisim-kayitlari');
    expect(kayit?.sayfa).toBe('kayit/kvkk');
    expect(kayit && 'izin' in kayit).toBe(false);
    expect(aramaEslesenler('erişim kayıtları', 1).map((s) => s.cipa)).toContain('ayar-erisim-kayitlari');
  });

  // Y7-5 kartı P2-3 — "Okul müdürü" alanının çapası ve dizin kaydı; ad ve açıklama alan metninden gelir.
  it('ayar-okul-muduru kaydı okul/bilgiler sayfasına bağlı; ayar aramasında "müdür" onu bulur', () => {
    const kayit = AYAR_DIZINI.find((k) => k.cipa === 'ayar-okul-muduru');
    expect(kayit?.sayfa).toBe('okul/bilgiler');
    expect(kayit?.ad).toBe('Okul müdürü');
    expect(kayit?.aciklama).toBe(
      'Resmî yazıların ve devamsızlık yazısının imza alanında görünür. Boş bırakırsanız ad yazılmaz.',
    );
    expect(aramaEslesenler('müdür', 1).map((s) => s.cipa)).toContain('ayar-okul-muduru');
  });

  // Y7-7 (G6) — giriş adresi alanı ve "Giriş yöntemi" kartı kalktı; kilit kartının çıpası ve tanılama kartı
  // aramaya girdi. Kayıtlar köprüden bağımsızdır (masaüstüne özel ad eşlemesi kalktı).
  it('ayar-eposta ve ayar-giris-yontemi kaydı yok; ayar-uygulama-kilidi ve ayar-tanilama Profilim sayfasına bağlı ve aranır', () => {
    const cipalar = AYAR_DIZINI.map((k) => k.cipa);
    expect(cipalar).not.toContain('ayar-eposta');
    expect(cipalar).not.toContain('ayar-giris-yontemi');

    const kilit = AYAR_DIZINI.find((k) => k.cipa === 'ayar-uygulama-kilidi');
    expect(kilit).toMatchObject({
      sayfa: 'hesabim/profil',
      ad: 'Uygulama kilidi',
      aciklama: 'İLK ADIM açılışta ve bir süre kullanılmadığında parola sorar.',
    });
    expect(aramaEslesenler('kilidi', 1).map((s) => s.cipa)).toContain('ayar-uygulama-kilidi');

    const tanilama = AYAR_DIZINI.find((k) => k.cipa === 'ayar-tanilama');
    expect(tanilama).toMatchObject({
      sayfa: 'hesabim/profil',
      ad: 'Tanılama dosyası',
      aciklama: 'Bir sorun yaşadığınızda destek için teknik kayıtları tek dosyada toplar.',
    });
    expect(aramaEslesenler('tanılama', 1).map((s) => s.cipa)).toContain('ayar-tanilama');
    expect(aramaEslesenler('e-posta', 1).map((s) => s.cipa)).not.toContain('ayar-eposta');
  });

  // Y8-3 kartı P3-6 — Yedekleme sayfasının iki kaydı; aramada "yedek" ikisini de bulur.
  it('ayar-yedek ve ayar-yedek-klasoru okul/yedekleme sayfasına bağlı ve aranır', () => {
    const yedek = AYAR_DIZINI.find((k) => k.cipa === 'ayar-yedek');
    const klasor = AYAR_DIZINI.find((k) => k.cipa === 'ayar-yedek-klasoru');
    expect(yedek?.sayfa).toBe('okul/yedekleme');
    expect(klasor?.sayfa).toBe('okul/yedekleme');
    const bulunan = aramaEslesenler('yedek', 1).map((s) => s.cipa);
    expect(bulunan).toEqual(expect.arrayContaining(['ayar-yedek', 'ayar-yedek-klasoru']));
    expect(aramaEslesenler('klasör', 1).map((s) => s.rota)).toContain('/settings/okul/yedekleme');
  });

  // Y8-5 kartı G18 — Güncelleme sayfasının iki kaydı (sürüm ve denetim; güncellemeyi kurma); "güncelle" ikisini de bulur.
  it('ayar-guncelleme ve ayar-guncelleme-kur okul/guncelleme sayfasına bağlı; "güncelle" ikisini de bulur', () => {
    const surum = AYAR_DIZINI.find((k) => k.cipa === 'ayar-guncelleme');
    const kur = AYAR_DIZINI.find((k) => k.cipa === 'ayar-guncelleme-kur');
    expect(surum?.sayfa).toBe('okul/guncelleme');
    expect(kur?.sayfa).toBe('okul/guncelleme');
    const bulunan = aramaEslesenler('güncelle', 1);
    expect(bulunan.map((s) => s.cipa)).toEqual(expect.arrayContaining(['ayar-guncelleme', 'ayar-guncelleme-kur']));
    for (const s of bulunan.filter((b) => b.sayfa === 'okul/guncelleme')) {
      expect(s.rota).toBe('/settings/okul/guncelleme');
    }
  });

  it('her çıpa hedef sayfanın dosyasında ya da ayar bileşenlerinde id olarak geçiyor', () => {
    const eksikler: string[] = [];
    for (const k of AYAR_DIZINI) {
      const s = sayfaRotasi(k.sayfa);
      const dosya = `/src/routes/settings/${s.grup}/${s.sayfa}.tsx`;
      const rotaKaynak = ROTA_DOSYALARI[dosya];
      if (!rotaKaynak) { eksikler.push(`${k.cipa}: dosya yok ${dosya}`); continue; }
      const sablonOneki = '`' + k.cipa.replace(/-[^-]+$/, '-${');
      // Y7-7 (G6) — `ayar-tanilama` çıpası Profilim'in çizdiği masaüstü kartındadır
      // (`features/masaustu/tanilama-karti.tsx`); masaüstü bileşenleri de kaynak sayılır.
      const kaynaklar = [rotaKaynak, ...Object.values(AYAR_BILESENLERI), ...Object.values(MASAUSTU_BILESENLERI)];
      const var_ = kaynaklar.some((src) => src.includes(`id="${k.cipa}"`) || src.includes(sablonOneki));
      if (!var_) eksikler.push(`${k.cipa} (${dosya})`);
    }
    expect(eksikler).toEqual([]);
  });
});
