// apps/web/tests/shared/inter-font-bekcisi.test.ts
// G65 K9-b (2026-09-17) — Inter font boyut/düzen-tablosu bekçisi. Kök neden:
// `lottery-report`/`manage-attendance-alerts` Edge Function'larının gömülü
// Inter-Regular.ttf'i (411.640 bayt, 90 GSUB + 10 GPOS lookup) her PDF
// üretiminde fontkit'e veriyordu — fontkit her `widthOfTextAtSize`/`drawText`
// çağrısında bu düzen (layout) tablolarını İŞLETİYOR, 60 satırlık bir
// tutanakta 846 ms'ye, 300 satırda 3846 ms'ye çıkıp edge-runtime'in CPU sert
// sınırını (2000 ms) aşıp isolate'i düşürüyordu (canlı kanıt: CI otomatik
// e2e `kura-kabul` düşüşü, 2026-09-17). Font `../_shared/inter-base64.ts`'te
// artık OpenType düzen tabloları (GSUB/GPOS) OLMADAN, yalnız Latin +
// Latin-ext + Türkçe alt kümeyle (~27 KB) tutuluyor — bu bekçi fontun bir
// daha yanlışlıkla tam sürüme (veya düzen tablolu bir alt kümeye) DÖNMESİNİ
// engeller.
//
// Tarama mekanizması `use-locations-mock-bekcisi.test.ts` ile AYNI ilke
// (`import.meta.glob`, `node:fs` DEĞİL — `@types/node` yalnız `tsconfig.node.json` programında;
// ana programın `types` listesinde değil, G117) ama hedef repo KÖKÜ dışında (`supabase/functions/`)
// olduğundan yol DÖRT seviye yukarı çıkar (`../../../../`) — bu dosya `tests/shared/` altında,
// `tests/bulut-bekcisi.test.ts`in (`tests/` kökü, ÜÇ seviye) bir dizin
// DAHA derininde; ÜÇ seviye burada YANLIŞ sonuç verir (bir üst dizine,
// `apps/`e düşer). `Buffer` KULLANILMAZ (ana programda Node tipi yok;
// `tests/node-globals.d.ts` `Buffer` bildirmez) — global `atob` + `charCodeAt` ile
// baytlara bakılır.
import { describe, it, expect } from 'vitest';

// '?raw' modülü tipi vite/client'tan gelir (string), ek bildirim gerekmez —
// bkz. tests/tokens.test.ts'teki aynı düz `?raw` import kalıbı.
import interKaynak from '../../../../supabase/functions/_shared/inter-base64.ts?raw';

const EF_INDEX_DOSYALARI = import.meta.glob('../../../../supabase/functions/*/index.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// Modül biçimi sözleşmesi: dosyada satır başında (girintisiz) TEK bir
// `export const INTER_REGULAR_BASE64 =` satırı; öncesindeki yorum bloğunda
// aynı ifade geçebilir (girintili, `//` içinde) ama capa yeni-satır + tam
// ifadeyle arandığından yalnız gerçek `export` satırını bulur.
const CAPA = '\nexport const INTER_REGULAR_BASE64 =';

function fontBaytlariniCoz(): Uint8Array {
  const capaIndex = interKaynak.indexOf(CAPA);
  if (capaIndex === -1) {
    throw new Error('inter-base64.ts: export const INTER_REGULAR_BASE64 = capası bulunamadı');
  }
  const govde = interKaynak.slice(capaIndex + CAPA.length);
  const literaller = govde.match(/"([^"]*)"/g) ?? [];
  const base64 = literaller.map((l) => l.slice(1, -1)).join('');
  const ikili = atob(base64);
  const baytlar = new Uint8Array(ikili.length);
  for (let i = 0; i < ikili.length; i += 1) baytlar[i] = ikili.charCodeAt(i);
  return baytlar;
}

// Tablo dizini: offset 4 numTables (big-endian uint16), kayıtlar offset
// 12'den itibaren 16'şar bayt, her kaydın ilk 4 baytı ASCII etiket.
function tabloEtiketleri(baytlar: Uint8Array): string[] {
  const numTables = (baytlar[4] << 8) | baytlar[5];
  const etiketler: string[] = [];
  for (let i = 0; i < numTables; i += 1) {
    const offset = 12 + i * 16;
    const etiket = String.fromCharCode(
      baytlar[offset],
      baytlar[offset + 1],
      baytlar[offset + 2],
      baytlar[offset + 3],
    );
    etiketler.push(etiket);
  }
  return etiketler;
}

describe('Inter font bekçisi (G65 K9-b — düzen tabloları olmadan alt küme)', () => {
  const baytlar = fontBaytlariniCoz();
  const tablolar = tabloEtiketleri(baytlar);

  it('TTF sihirli baytları (00 01 00 00) doğru', () => {
    expect([baytlar[0], baytlar[1], baytlar[2], baytlar[3]]).toEqual([0x00, 0x01, 0x00, 0x00]);
  });

  it('çözülmüş boyut 65.536 bayttan küçük/eşit (tam font 411.640 bayttı)', () => {
    expect(baytlar.length).toBeLessThanOrEqual(65_536);
  });

  it('tablo dizini cmap, glyf, hmtx İÇERİR', () => {
    expect(tablolar).toEqual(expect.arrayContaining(['cmap', 'glyf', 'hmtx']));
  });

  it('tablo dizini GSUB ve GPOS İÇERMEZ (kök neden — düzen tabloları CPU\'yu tüketiyordu)', () => {
    expect(tablolar).not.toEqual(expect.arrayContaining(['GSUB']));
    expect(tablolar).not.toEqual(expect.arrayContaining(['GPOS']));
  });

  it('inter-base64.ts\'i import eden Edge Function sayısı TAM 2 (lottery-report, manage-attendance-alerts)', () => {
    const tuketenler = Object.entries(EF_INDEX_DOSYALARI)
      .filter(([, icerik]) => icerik.includes('inter-base64.ts'))
      .map(([yol]) => yol);
    expect(tuketenler).toHaveLength(2);
  });

  // Kör-tarama sigortası: glob yol kayması yüzünden boş dönerse yukarıdaki
  // "TAM 2" testi yanlışlıkla YEŞİL görünmez — bu test onu yakalar.
  // Y4-9c (2026-11-29): accept-invite programı silindi, 18 → 17.
  // Y4-10 (2026-11-30): üyelik ve davet programı silindi, 17 → 16.
  // Y7-4 (2026-12-14): `lottery-verify` programı silindi, 16 → 15.
  it('sigorta: glob toplam EF index.ts sayısı >= 15 (bugün 15)', () => {
    expect(Object.keys(EF_INDEX_DOSYALARI).length).toBeGreaterThanOrEqual(15);
  });
});
