import { describe, expect, it } from 'vitest';
import {
  HUKUKI_METIN_SURUMLERI,
  HUKUKI_METIN_TURLERI,
  HUKUKI_SURUM_DESENI,
} from '../src/features/legal/surumler';
// Yol notu: bu dosya apps/web/tests/ KÖKÜNDE (apps/web/tests/features/ DEĞİL)
// — migration glob'u 3 seviye (`../../../supabase/…`), istemci aynasının
// import satırı 1 seviye (`../src/…`) yukarı çıkar.

// G61 Dalga A — SQL↔TS sabit paritesi bekçisi.
//
// `20260916100000_g61_hukuki_onay.sql`'deki hukuki sürüm biçim deseni
// (`surum ~ '^v[0-9]+\.[0-9]+-[0-9]{4}-[0-9]{2}$'`, tabloda CHECK + `handle_new_user`
// gövdesinde iki kez, toplam ÜÇ literal) `features/legal/surumler.ts`'teki
// `HUKUKI_SURUM_DESENI`'nin AYNASIDIR (sunucu programlarındaki ikinci kopya
// Y5-7'de silindi) — SQL elle senkron tutulur, otomatik
// üretilmez. Bu dosya o aynanın kırılmadığını denetler. Ayrıca `metin_turu`
// CHECK kümesinin (`platform_aydinlatma`/`kullanim_kosullari`) sabit kaldığını
// ölçer (Dalga B bu asserti `HUKUKI_METIN_TURLERI` importuna bağlayacak).
//
// MUTASYON NOTU: SQL'deki `~ '…'` deseni değişirse (ör. yıl kısmı `[0-9]{2}`
// olursa) örnek dizisi (aşağıdaki GEÇERLİ/GEÇERSİZ liste) SQL deseninde
// farklı bir sonuç dizisi üretir ve TEST 3 KIRMIZI
// döner — desen sürüklenmesi bu şekilde yakalanır. Her iki literal çıkarımı da
// (TEST 3 ve HUKUKI_METIN_SURUMLERI testi) artık `surum ~ '…'` bağlamına
// çapalıdır; SQL'deki bu literal değişirse TEST 3 kırmızı döner.
const KAYNAKLAR = import.meta.glob('../../../supabase/migrations/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function yorumsuz(sql: string): string {
  return sql
    .split('\n')
    .filter((s) => !s.trimStart().startsWith('--'))
    .join('\n');
}

// Kör-tarama sigortası: migration dosya adında `g61_hukuki_onay` geçen TAM 1
// kaynak bulunmalı ve o kaynak > 500 karakter olmalı (boş/iskelet dosya ya da
// yanlış dosya bu eşiği geçemez) — aksi hâlde açık hata fırlatılır.
function g61MigrationBul(): { yol: string; ham: string; govde: string } {
  const dosyalar = Object.keys(KAYNAKLAR).filter((yol) => yol.includes('g61_hukuki_onay'));
  if (dosyalar.length !== 1) {
    throw new Error(
      `g61MigrationBul: 'g61_hukuki_onay' içeren TAM 1 migration dosyası bekleniyordu, ${dosyalar.length} bulundu: ${dosyalar.join(', ')}`,
    );
  }
  const [yol] = dosyalar;
  const ham = KAYNAKLAR[yol];
  if (ham.length <= 500) {
    throw new Error(`g61MigrationBul: '${yol}' dosyası ${ham.length} karakter — 500 karakter tavanını geçmiyor (kör-tarama sigortası)`);
  }
  return { yol, ham, govde: yorumsuz(ham) };
}

// `surum` bağlamına çapalı literal deseni — aşağıdaki TEST 3 ve TEST 7
// (HUKUKI_METIN_SURUMLERI paritesi) literal'i bu TEK sabitten çıkarır
// (bkz. üstteki MUTASYON NOTU).
const SURUM_LITERAL_DESENI = /\bsurum\s*~\s*'([^']+)'/;

// GEÇERLİ/GEÇERSİZ örnek dizisi (§A5). Sürüm
// deseni tek yerde tanımlı olduğu iddiasının kanıtı: iki farklı motor
// (JS RegExp'ten kurulan SQL aynası ve TS'in kendi `HUKUKI_SURUM_DESENI`'si)
// bu dizide AYNI sonuç dizisini üretmeli.
const ORNEKLER = [
  'v0.1-2026-09',
  'v1.0-2026-12',
  'v12.34-2030-01',
  '1.0',
  'v1-2026-09',
  'v1.0-26-09',
  'v1.0-2026-9',
  'V1.0-2026-09',
  ' v1.0-2026-09',
  'v1.0-2026-09\n',
  '',
];

describe('legal-sql-paritesi (G61 Dalga A)', () => {
  it('öz-test: g61 migration dosyası TAM 1 tane ve > 500 karakter (kör-tarama sigortası)', () => {
    expect(() => g61MigrationBul()).not.toThrow();
  });

  it('sürüm deseni literal\'i migration içinde TAM 3 kez geçiyor ve üçü de BİREBİR aynı', () => {
    const { govde } = g61MigrationBul();
    const desen = /~\s*'([^']+)'/g;
    const eslesmeler = [...govde.matchAll(desen)].map((e) => e[1]);
    expect(eslesmeler.length, `tam 3 '~ \\'…\\'' literal bekleniyordu, ${eslesmeler.length} bulundu`).toBe(3);
    expect(new Set(eslesmeler).size, 'üç literal BİREBİR aynı olmalıydı').toBe(1);
  });

  it('SQL deseni ile HUKUKI_SURUM_DESENI, örnek dizisinde AYNI sonucu üretir', () => {
    const { govde } = g61MigrationBul();
    const eslesme = SURUM_LITERAL_DESENI.exec(govde);
    expect(eslesme, "'surum ~ ...' bağlamlı sürüm deseni literal'i bulunamadı").not.toBeNull();
    const literal = (eslesme as RegExpExecArray)[1];
    // POSIX ERE bu desende (karakter sınıfları, nicelik belirteçleri, ^…$
    // çapaları) JS RegExp ile birebirdir — doğrudan kurulabilir.
    const sqlDeseni = new RegExp(literal);

    const sqlSonuc = ORNEKLER.map((s) => sqlDeseni.test(s));
    const tsSonuc = ORNEKLER.map((s) => HUKUKI_SURUM_DESENI.test(s));
    expect(sqlSonuc).toEqual(tsSonuc);
  });

  it('metin_turu CHECK kümesi platform_aydinlatma/kullanim_kosullari ile birebir aynı', () => {
    const { govde } = g61MigrationBul();
    const desen = /metin_turu\s+in\s*\(\s*('(?:[a-z_]+)'(?:\s*,\s*'(?:[a-z_]+)')*)\s*\)/i;
    const eslesme = desen.exec(govde);
    expect(eslesme, 'metin_turu CHECK listesi bulunamadı').not.toBeNull();
    const kume = (eslesme as RegExpExecArray)[1]
      .split(',')
      .map((s) => s.trim().replace(/^'|'$/g, ''))
      .sort();
    expect(kume).toEqual(['kullanim_kosullari', 'platform_aydinlatma'].sort());
  });

  // G61 Dalga B eklentisi — istemci sabitlerinin (features/legal/surumler.ts)
  // SQL CHECK kümesi ve SQL sürüm deseniyle paritesi.
  it('metin_turu CHECK kümesi HUKUKI_METIN_TURLERI ile birebir aynı (istemci↔SQL)', () => {
    const { govde } = g61MigrationBul();
    const desen = /metin_turu\s+in\s*\(\s*('(?:[a-z_]+)'(?:\s*,\s*'(?:[a-z_]+)')*)\s*\)/i;
    const eslesme = desen.exec(govde);
    expect(eslesme, 'metin_turu CHECK listesi bulunamadı').not.toBeNull();
    const kume = (eslesme as RegExpExecArray)[1]
      .split(',')
      .map((s) => s.trim().replace(/^'|'$/g, ''))
      .sort();
    expect(kume).toEqual([...HUKUKI_METIN_TURLERI].sort());
  });

  it('HUKUKI_METIN_SURUMLERI değerlerinin TAMAMI SQL desenden geçer', () => {
    const { govde } = g61MigrationBul();
    // NOT: literal `surum ~ '…'` bağlamına ÇAPALANIR (yalnız ilk `~ '…'`
    // eşleşmesini almaz) — migration'a ileride ALAKASIZ bir `~ '…'` deseni
    // eklenirse (ör. başka bir kolonda) bu test o deseni YANLIŞLIKLA ölçmeye
    // başlamaz; yukarıdaki 'sürüm deseni literal'i migration içinde TAM 3 kez geçiyor' testi üç literalin BİREBİR aynı
    // olduğunu zaten doğruluyor, bu yüzden `surum` kolonundaki literal =
    // fonksiyon gövdesindeki ikisiyle de aynı.
    const eslesme = SURUM_LITERAL_DESENI.exec(govde);
    expect(eslesme, "'surum ~ ...' bağlamlı sürüm deseni literal'i bulunamadı").not.toBeNull();
    const literal = (eslesme as RegExpExecArray)[1];
    const sqlDeseni = new RegExp(literal);
    for (const tur of HUKUKI_METIN_TURLERI) {
      const surum = HUKUKI_METIN_SURUMLERI[tur];
      expect(sqlDeseni.test(surum), `${tur}: '${surum}' SQL desenden GEÇMEDİ`).toBe(true);
      expect(HUKUKI_SURUM_DESENI.test(surum), `${tur}: '${surum}' istemci desenden GEÇMEDİ`).toBe(true);
    }
  });
});

// G108: giriş sonrası onay kapısı yüzünden seed demo hesapları güncel sürümleri taşır (taşımazsa her
// hesap ilk girişte onay ekranına düşer); bu bölüm fikstürün HUKUKI_METIN_SURUMLERI ile senkronunu
// metin taramasıyla ölçer. Kaynak metin okunur, hiçbir modül çalıştırılmaz. Y7-7 (2026-12-15): tarayıcı
// e2e ağacı silindi; onun kurulum yardımcısının parite testi de kalktı.
const SEED_KAYNAKLARI = import.meta.glob('../../../supabase/seed.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// Kör-tarama sigortası (g61MigrationBul kalıbı): glob TAM 1 kaynak bulmalı ve kaynak > 500
// karakter olmalı — aksi hâlde açık hata fırlatılır.
function tekKaynak(ad: string, kaynaklar: Record<string, string>): string {
  const yollar = Object.keys(kaynaklar);
  if (yollar.length !== 1) {
    throw new Error(`tekKaynak: '${ad}' için TAM 1 kaynak bekleniyordu, ${yollar.length} bulundu: ${yollar.join(', ')}`);
  }
  const ham = kaynaklar[yollar[0]];
  if (ham.length <= 500) {
    throw new Error(`tekKaynak: '${yollar[0]}' ${ham.length} karakter — 500 karakter tavanını geçmiyor (kör-tarama sigortası)`);
  }
  return ham;
}

// `"anahtar":"değer"` çiftlerinin değerleri (JSON literal; iki nokta çevresinde boşluk toleranslı).
function jsonAnahtarDegerleri(kaynak: string, anahtar: string): string[] {
  const desen = new RegExp(`"${anahtar}"\\s*:\\s*"([^"]*)"`, 'g');
  return [...kaynak.matchAll(desen)].map((e) => e[1]);
}

describe('G108 — seed fikstür sürüm paritesi', () => {
  it('seed.sql demo hesaplarının hukuki meta verisi HUKUKI_METIN_SURUMLERI ile aynı (üç anahtar, en az bir hesap)', () => {
    const seed = tekKaynak('seed.sql', SEED_KAYNAKLARI);
    const aydinlatma = jsonAnahtarDegerleri(seed, 'legal_aydinlatma_surum');
    const kosullar = jsonAnahtarDegerleri(seed, 'legal_kosullar_surum');
    const kanallar = jsonAnahtarDegerleri(seed, 'legal_kanal');

    // Y5-4 (2026-12-07): tohum tek kurucu hesabına indi, 4 → 1.
    expect(aydinlatma.length, "'legal_aydinlatma_surum' en az 1 kez bekleniyordu (tek demo hesap)").toBeGreaterThanOrEqual(1);
    expect(kosullar.length, "'legal_kosullar_surum' en az 1 kez bekleniyordu (tek demo hesap)").toBeGreaterThanOrEqual(1);
    expect(kanallar.length, "'legal_kanal' en az 1 kez bekleniyordu (tek demo hesap)").toBeGreaterThanOrEqual(1);

    for (const deger of aydinlatma) expect(deger, 'seed platform aydınlatma sürümü').toBe(HUKUKI_METIN_SURUMLERI.platform_aydinlatma);
    for (const deger of kosullar) expect(deger, 'seed kullanım koşulları sürümü').toBe(HUKUKI_METIN_SURUMLERI.kullanim_kosullari);
    for (const deger of kanallar) expect(deger, 'seed hukuki onay kanalı').toBe('register');
  });
});
