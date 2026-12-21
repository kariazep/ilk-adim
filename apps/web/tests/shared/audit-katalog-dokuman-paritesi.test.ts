// apps/web/tests/shared/audit-katalog-dokuman-paritesi.test.ts
// G56 Dalga 3 Görev 6 — teknik-mimari.md §7.2c'deki "Katalog:" metin listesinin
// (dokümantasyon) `packages/shared/src/audit-actions.ts`teki AUDIT_ACTIONS
// (KOD — §7.2c'nin TEK KAYNAĞI) ile küme-eşit olduğunu denetler. Bu, audit-
// actions.test.ts'in ölçtüğü "migration literalleri katalogda mı" sorusundan
// FARKLI bir yön: burası "kod kataloğu ile DOKÜMAN metni senkron mu" sorusu.
// Uyuşmazlıkta CLAUDE.md kuralı gereği DOKÜMAN düzeltilir, KOD DEĞİL — bu
// bekçi kırmızıya düşerse teknik-mimari.md §7.2c'deki "Katalog:" satırı
// güncellenir.
import { readFileSync } from 'node:fs';
import path from 'node:path';
// `new URL('...', import.meta.url)` YAZILMAZ: Vite bu TAM sözdizimi kalıbını
// (statik asset-URL importu) derleme zamanında YAKALAYIP dev-server'ın
// `http://localhost:.../@fs/...` adresine çeviriyor — hangi `URL` bağlamı
// kullanılırsa kullanılsın (global/jsdom veya `node:url`), sonuç dosya
// sistemi yolu DEĞİL bir HTTP URL'i oluyor ve `fileURLToPath` "The URL must
// be of scheme file" ile patlıyor. Bunun yerine `path.dirname(fileURLToPath(
// import.meta.url))` + `path.resolve(...)` kalıbı kullanılır — repodaki
// AYNI ihtiyacı çözen emsal: kontrast.test.ts, ayar-rotalari-bekci.test.ts.
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { AUDIT_ACTIONS } from '@shared/audit-actions';

// apps/web/tests/shared/ → apps/web/tests → apps/web → apps → repo kökü
// (audit-actions.test.ts'in migration glob'undaki AYNI dört seviye).
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEKNIK_MIMARI_YOLU = path.resolve(__dirname, '../../../../teknik-mimari.md');

// §7.2c'deki "### 7.2c" başlığından sonraki 8000 karakterlik dilim içinde
// `Katalog:` `...` bloğunu ayıklar (dilim, dosyanın başka yerlerinde geçen
// "Katalog:" benzeri metinlerle KARIŞMASIN diye başlığa çapalanır). Katalog
// büyüdükçe bu dilim boyu YETMEZ hale gelebilir — yetmiyorsa dilim boyu
// büyütülür, regex mantığı DEĞİŞTİRİLMEZ.
function dokumanKatalogu(): string[] {
  const metin = readFileSync(TEKNIK_MIMARI_YOLU, 'utf8');
  const baslikIdx = metin.indexOf('### 7.2c');
  if (baslikIdx === -1) {
    throw new Error('teknik-mimari.md içinde "### 7.2c" başlığı bulunamadı');
  }
  const dilim = metin.slice(baslikIdx, baslikIdx + 8000);
  const esleme = dilim.match(/Katalog:\s*`([\s\S]*?)`\s*—/);
  if (!esleme) {
    throw new Error('§7.2c dilimi içinde "Katalog: `...` —" bloğu bulunamadı (dilim boyu yetersiz olabilir)');
  }
  return esleme[1]
    .split('·')
    .map((s) => s.trim())
    .filter(Boolean);
}

describe('audit-katalog / doküman parite denetimi (§7.2c)', () => {
  it('kodda olup dokümanda olmayan anahtar yok', () => {
    const dokuman = new Set(dokumanKatalogu());
    const eksik = AUDIT_ACTIONS.filter((a) => !dokuman.has(a));
    expect(eksik).toEqual([]);
  });

  it('dokümanda olup kodda olmayan anahtar yok', () => {
    const kod = new Set<string>(AUDIT_ACTIONS);
    const katalog = dokumanKatalogu();
    const fazla = katalog.filter((a) => !kod.has(a));
    expect(fazla).toEqual([]);
  });
});
