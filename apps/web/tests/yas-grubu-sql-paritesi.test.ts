import { describe, expect, it } from 'vitest';
import { yasGrubuAyristir } from '@shared/yas-grubu';
// Yol notu: bu dosya apps/web/tests/ KÖKÜNDE (apps/web/tests/shared/ DEĞİL,
// legal-sql-paritesi.test.ts ile AYNI derinlik) — SQL aynasına repo köküne
// çıkan 3 seviye (`../../../supabase/…`, apps/web/tests → apps/web → apps →
// repo kökü); TS tarafı `@shared/*` alias'ıyla (vite.config.ts) okunur —
// legal-sql-paritesi.test.ts'in istemci importu (`../src/…`, apps/web/src
// içindir) burada uygulanamaz çünkü hedef `packages/shared`, alias BUNUN
// İÇİN VAR.

// G66 Dalga A — SQL↔TS yaş grubu deseni paritesi (kalıp: legal-sql-paritesi.test.ts).
//
// `20260917120000_g66_sube_dagitimi.sql`'deki (Sonnet-A yazar) yaş grubu kısıtı
// `substring(age_group from E'^\\s*(\\d{1,2})\\s*-\\s*(\\d{1,2})\\s*[yY][aA][şŞsS]\\s*$')`
// biçimindedir (spec §1 F2, §3 "apply_distribution" maddesi) — `packages/shared/
// src/yas-grubu.ts`'teki `YAS_GRUBU_DESENI`'nin SQL AYNASIDIR, elle senkron
// tutulur, otomatik üretilmez. Bu dosya o aynanın kırılmadığını denetler.
//
// MUTASYON NOTU: SQL'deki `substring(age_group from E'…')` deseni değişirse
// (ör. yaş aralığı basamak sayısı değişir, "yaş"/"yas" varyantı daralır/
// genişler) örnek dizisi (aşağıdaki ORNEKLER, apps/web/tests/shared/
// yas-grubu.test.ts ile AYNI) SQL deseninde farklı bir sonuç dizisi üretir ve
// TEST 3 KIRMIZI döner — desen sürüklenmesi bu şekilde yakalanır.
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

// Kör-tarama sigortası: migration dosya adında `g66_sube_dagitimi` geçen TAM 1
// kaynak bulunmalı ve o kaynak > 500 karakter olmalı (boş/iskelet dosya ya da
// yanlış dosya bu eşiği geçemez) — aksi hâlde açık hata fırlatılır. Sonnet-A'nın
// migration dosyası diske düşmeden bu fonksiyon 0 dosya bulur ve fırlatır —
// AŞAĞIDAKİ TÜM TESTLER O ANA KADAR KIRMIZIDIR (beklenen, bkz. görev kartı).
function g66MigrationBul(): { yol: string; ham: string; govde: string } {
  const dosyalar = Object.keys(KAYNAKLAR).filter((yol) => yol.includes('g66_sube_dagitimi'));
  if (dosyalar.length !== 1) {
    throw new Error(
      `g66MigrationBul: 'g66_sube_dagitimi' içeren TAM 1 migration dosyası bekleniyordu, ${dosyalar.length} bulundu: ${dosyalar.join(', ')}`,
    );
  }
  const [yol] = dosyalar;
  const ham = KAYNAKLAR[yol];
  if (ham.length <= 500) {
    throw new Error(`g66MigrationBul: '${yol}' dosyası ${ham.length} karakter — 500 karakter tavanını geçmiyor (kör-tarama sigortası)`);
  }
  return { yol, ham, govde: yorumsuz(ham) };
}

// `age_group from E'…'` (Dalga A biçimi, `substring(... from ...)`) VEYA
// `age_group, E'…'` (B0 biçimi, `regexp_match(age_group, E'...')` — tek
// literale indirilmiş hâl, plan Dalga B "B0" maddesi) bağlamına çapalı
// literal deseni — E-kaçışlı SQL string'i (`''` kaçışlı tek tırnak da dahil,
// legal-sql-paritesi ile aynı kalıp) yakalar. `(?:from|,)` iki çağrı
// biçimini de kapsar ki desen migration'ın HANGİ fonksiyon çağrısını
// kullandığından bağımsız kalsın. Global BAYRAKSIZ (legal-sql-paritesi'nin
// SURUM_LITERAL_DESENI'yle AYNI kalıp) — "TÜMÜ aynı mı" testi kendi yerel
// `g` kopyasını kurar, burası tekil `.exec()` için kullanılır (state
// paylaşımı yok).
const AGE_GROUP_LITERAL_DESENI = /age_group\s*(?:from|,)\s*E'((?:[^']|'')*)'/;

// GEÇERLİ/GEÇERSİZ örnek dizisi — apps/web/tests/shared/yas-grubu.test.ts ile
// AYNI (min>max hâriç — o kural yasGrubuAyristir'in KENDİ ek kısıtı, SQL
// deseninin DEĞİL: SQL deseni yalnız biçimi ölçer, aralık yönünü değil).
const ORNEKLER = ['3-4 yaş', '3 - 4 YAŞ', ' 4-5 yas ', 'karışık', '3+', ''];

describe('yas-grubu-sql-paritesi (G66 Dalga A)', () => {
  it('öz-test: g66 migration dosyası TAM 1 tane ve > 500 karakter (kör-tarama sigortası)', () => {
    expect(() => g66MigrationBul()).not.toThrow();
  });

  it("age_group deseni literal'i migration içinde en az 1 kez geçiyor ve TÜMÜ BİREBİR aynı", () => {
    const { govde } = g66MigrationBul();
    const desen = /age_group\s*(?:from|,)\s*E'((?:[^']|'')*)'/g;
    const eslesmeler = [...govde.matchAll(desen)].map((e) => e[1]);
    expect(eslesmeler.length, "en az 1 'age_group (from|,) E\\'…\\'' literal bekleniyordu, 0 bulundu").toBeGreaterThan(0);
    expect(new Set(eslesmeler).size, 'TÜM age_group literalleri BİREBİR aynı olmalıydı').toBe(1);
  });

  it('SQL deseni ile yasGrubuAyristir, örnek dizisinde AYNI sonucu üretir', () => {
    const { govde } = g66MigrationBul();
    const eslesme = AGE_GROUP_LITERAL_DESENI.exec(govde);
    expect(eslesme, "'age_group from E\\'...\\'' bağlamlı literal bulunamadı").not.toBeNull();
    const hamLiteral = (eslesme as RegExpExecArray)[1];
    // E-kaçışlı SQL string'inde ters bölüler ÇİFT yazılıdır (Postgres'in
    // gördüğü desende TEK) — çift ters bölüyü teke indir, sonra kur.
    const cozulmus = hamLiteral.replace(/\\\\/g, '\\');
    const sqlDeseni = new RegExp(cozulmus);

    const sqlSonuc = ORNEKLER.map((s) => sqlDeseni.test(s));
    const tsSonuc = ORNEKLER.map((s) => yasGrubuAyristir(s) !== null);
    expect(sqlSonuc).toEqual(tsSonuc);
  });
});
