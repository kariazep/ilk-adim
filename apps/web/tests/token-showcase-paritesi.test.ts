// apps/web/tests/token-showcase-paritesi.test.ts
// G62-E1 — Token paritesi bekçisi (teknik-mimari.md §9.2 / §9.5).
//
// Amaç: apps/web/src/styles/app.css TEK DOĞRU KAYNAKTIR (CLAUDE.md). Showcase
// dökümü (/dev/showcase, tokens-section.tsx) app.css'in bir KOPYASINI JSX'te
// elle tutar; token değeri app.css'te değişir ama showcase güncellenmezse bu
// döküm sessizce bayatlar — kimse fark etmez. Bu bekçi app.css'i tek doğru
// kaynak olarak OKUYUP showcase'in 9 açık-tema dizisini + DARK_OVERRIDE_TOKENS
// dizisini onunla karşılaştırır; sapma varsa test KIRMIZIYA döner.
//
// apps/web/tests/design-guard.test.ts bu bekçiyi TAMAMLAR, YERİNİ TUTMAZ:
// design-guard yalnız tokens-section.tsx'in ALLOWLIST'iyle "ham hex burada
// serbest" der (biçim kuralı); bu dosya o hex'lerin app.css'teki GERÇEK
// DEĞERLERLE eşleştiğini (içerik doğruluğu) ölçer.
//
// `apps/web/package.json`'da "type": "module" — CJS'in __dirname'i YOKTUR;
// apps/web/tests/kontrast.test.ts İLE AYNI köprü (import.meta.url) kullanılır.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import {
  ACCENT_TOKENS,
  ATTENDANCE_TOKENS,
  BRAND_TOKENS,
  CLASS_TOKENS,
  DARK_OVERRIDE_TOKENS,
  LOGO_TOKENS,
  PATH_TOKENS,
  SEMANTIC_TOKENS,
  SIDEBAR_TOKENS,
  SURFACE_TEXT_TOKENS,
  type TokenEntry,
} from '../src/routes/dev/showcase/tokens-section';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cssHam = readFileSync(path.resolve(__dirname, '../src/styles/app.css'), 'utf-8');

// TUZAK 1 — app.css, `natural-beige:` ile başlayan bir CSS YORUMU içinde SAHTE bir "--color-natural-
// beige: var(--theme-card-bg)" metni taşır (tarihsel not, gerçek bildirim
// DEĞİL). Ayrıştırmadan ÖNCE TÜM yorumlar silinir; aksi halde bu sahte metin
// natural-beige'in gerçek (beyaz) app.css bildirimiyle çakışıp haritayı bozar.
const css = cssHam.replace(/\/\*[\s\S]*?\*\//g, '');

/** Bir `{`'tan başlayıp süslü parantez DENGESİYLE eşleşen `}`'a kadar olan
 * gövdeyi (parantezler HARİÇ) döndürür. TUZAK 3 — sabit bir bitiş dizesi
 * (ör. ilk `.dark {`) yerine gerçek iç içe geçme derinliği sayılır; dosyanın
 * ilerisindeki `.dark .marka-doku-yan {}` / `.dark .filiz-yan {}` türev
 * seçicileri .dark bloğunun İÇİNDE DEĞİL, sonrasında ayrı kurallardır — bu
 * yüzden blok sınırı metin araması değil parantez sayacıyla belirlenir. */
function parantezDengesiyleAyikla(kaynak: string, acilisParantezIndex: number): string {
  let derinlik = 0;
  for (let i = acilisParantezIndex; i < kaynak.length; i += 1) {
    if (kaynak[i] === '{') derinlik += 1;
    else if (kaynak[i] === '}') {
      derinlik -= 1;
      if (derinlik === 0) return kaynak.slice(acilisParantezIndex + 1, i);
    }
  }
  throw new Error('app.css: eşleşen kapanış parantezi bulunamadı — blok sınırı tespit edilemedi');
}

const temaAnahtarKelimeIndex = css.indexOf('@theme');
if (temaAnahtarKelimeIndex === -1) throw new Error('app.css: @theme bloğu bulunamadı');
const temaAcilisParantez = css.indexOf('{', temaAnahtarKelimeIndex);
const temaBlogu = parantezDengesiyleAyikla(css, temaAcilisParantez);

// TUZAK 3 (devamı) — `.dark {` başlangıcı yalnız dosya başında ya da bir
// `}`'dan hemen sonra gelen tam eşleşmeyle bulunur; `.dark .marka-doku-yan {`
// gibi türev seçiciler ".dark" ile "{" arasında ekstra metin taşıdığından bu
// desenle zaten eşleşmez — yine de niyeti AÇIKÇA belgelemek için (^|\}) çapası
// kullanılır.
const koyuBaslangicEslesme = /(^|\})\s*\.dark\s*\{/.exec(css);
if (!koyuBaslangicEslesme) throw new Error('app.css: .dark bloğu bulunamadı');
const koyuAcilisParantez = koyuBaslangicEslesme.index + koyuBaslangicEslesme[0].length - 1;
const koyuBlok = parantezDengesiyleAyikla(css, koyuAcilisParantez);

interface CssTokenDegeri {
  /** app.css'teki ham (trim'lenmiş) yazım — hex-dışı değerler (rgb/var/…)
   * karşılaştırmada AYNEN bu haliyle kullanılır. */
  ham: string;
  hexMi: boolean;
  /** Yalnız hexMi=true iken dolu — küçük harfe indirilmiş, 3 haneli kısaltma
   * varsa 6 haneye genişletilmiş biçim. */
  hexKucukHarf: string | null;
}

/** TUZAK 2 — bazı bildirimler TEK SATIRDA ÇİFT yazılmış (ör. app.css
 * "--color-semantic-success: …;  --color-semantic-success-bg: …;" gibi aynı
 * satırda iki token). Satır-çapalı (`^\s*--color-`) bir regex bunları
 * KAÇIRIRDI; burada blok METNİ üzerinde GLOBAL arama yapılır — satır
 * sınırlarının hiçbir önemi yok, aynı satırdaki ikinci bildirim de yakalanır. */
function renkTokenlariniAyikla(blokMetni: string): Map<string, CssTokenDegeri> {
  const harita = new Map<string, CssTokenDegeri>();
  const desen = /--color-([a-z0-9-]+):\s*([^;]+);/g;
  for (const esleme of blokMetni.matchAll(desen)) {
    const ad = esleme[1];
    const ham = esleme[2].trim();
    if (ham.startsWith('#')) {
      let hex = ham.toLowerCase();
      if (hex.length === 4) {
        // #rgb → #rrggbb (bugün app.css'te 0 adet — sigorta olarak yazıldı).
        hex = `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
      }
      harita.set(ad, { ham, hexMi: true, hexKucukHarf: hex });
    } else {
      harita.set(ad, { ham, hexMi: false, hexKucukHarf: null });
    }
  }
  return harita;
}

const acikTemaHaritasi = renkTokenlariniAyikla(temaBlogu);
const koyuTemaHaritasi = renkTokenlariniAyikla(koyuBlok);

// Hex-dışı (rgb()/var()/oklch()/color-mix() …) değerler parite karşılaştırmasının
// DIŞINDA tutulur (ADIM 5b) — yarı-saydam zeminler/gradyanlar/alias'lar bu
// bekçinin kapsamı değil (V2_TRANSPARENT_TOKENS zaten export edilmiyor).
// Sayılar rapor amaçlı: beklenen @theme 10, .dark 14 (2026-09-15 ölçümü).
const acikTemaHexDisiSayisi = [...acikTemaHaritasi.values()].filter((v) => !v.hexMi).length;
const koyuTemaHexDisiSayisi = [...koyuTemaHaritasi.values()].filter((v) => !v.hexMi).length;
console.info(
  `[token-showcase-paritesi] hex-dışı (parite dışı) CSS değeri — @theme: ${acikTemaHexDisiSayisi}, .dark: ${koyuTemaHexDisiSayisi}`,
);

const DOKUZ_DIZI: { etiket: string; tokenlar: TokenEntry[] }[] = [
  { etiket: 'BRAND_TOKENS', tokenlar: BRAND_TOKENS },
  { etiket: 'SURFACE_TEXT_TOKENS', tokenlar: SURFACE_TEXT_TOKENS },
  { etiket: 'SEMANTIC_TOKENS', tokenlar: SEMANTIC_TOKENS },
  { etiket: 'ACCENT_TOKENS', tokenlar: ACCENT_TOKENS },
  { etiket: 'CLASS_TOKENS', tokenlar: CLASS_TOKENS },
  { etiket: 'SIDEBAR_TOKENS', tokenlar: SIDEBAR_TOKENS },
  { etiket: 'PATH_TOKENS', tokenlar: PATH_TOKENS },
  { etiket: 'ATTENDANCE_TOKENS', tokenlar: ATTENDANCE_TOKENS },
  { etiket: 'LOGO_TOKENS', tokenlar: LOGO_TOKENS },
];

describe('token-showcase paritesi (app.css TEK DOĞRU KAYNAK — teknik-mimari.md §9.2/§9.5)', () => {
  it('(1) 9 açık-tema dizisi → app.css @theme (ileri yön)', () => {
    const sapmalar: string[] = [];
    for (const { etiket, tokenlar } of DOKUZ_DIZI) {
      for (const token of tokenlar) {
        const cssDegeri = acikTemaHaritasi.get(token.name);
        if (!cssDegeri) {
          sapmalar.push(
            `${etiket}.${token.name}: app.css @theme içinde "--color-${token.name}" YOK`,
          );
          continue;
        }
        if (!cssDegeri.hexMi) {
          sapmalar.push(
            `${etiket}.${token.name}: app.css @theme değeri hex DEĞİL (${cssDegeri.ham}) — showcase=${token.hex}`,
          );
          continue;
        }
        if (cssDegeri.hexKucukHarf !== token.hex.trim().toLowerCase()) {
          sapmalar.push(
            `${etiket}.${token.name}: showcase=${token.hex} ≠ app.css @theme=${cssDegeri.ham}`,
          );
        }
      }
    }
    expect(sapmalar, sapmalar.join('\n')).toEqual([]);
  });

  it('(2) DARK_OVERRIDE_TOKENS → app.css .dark (ileri yön)', () => {
    const sapmalar: string[] = [];
    for (const token of DARK_OVERRIDE_TOKENS) {
      const cssDegeri = koyuTemaHaritasi.get(token.name);
      if (!cssDegeri) {
        sapmalar.push(`DARK_OVERRIDE_TOKENS.${token.name}: app.css .dark içinde "--color-${token.name}" YOK`);
        continue;
      }
      const showcaseHexMi = token.hex.trim().startsWith('#');
      if (showcaseHexMi !== cssDegeri.hexMi) {
        sapmalar.push(
          `DARK_OVERRIDE_TOKENS.${token.name}: tür uyuşmazlığı — showcase=${token.hex} app.css=${cssDegeri.ham}`,
        );
        continue;
      }
      if (showcaseHexMi) {
        if (cssDegeri.hexKucukHarf !== token.hex.trim().toLowerCase()) {
          sapmalar.push(
            `DARK_OVERRIDE_TOKENS.${token.name}: showcase=${token.hex} ≠ app.css .dark=${cssDegeri.ham}`,
          );
        }
      } else if (cssDegeri.ham !== token.hex.trim()) {
        sapmalar.push(
          `DARK_OVERRIDE_TOKENS.${token.name}: showcase=${token.hex} ≠ app.css .dark=${cssDegeri.ham}`,
        );
      }
    }
    expect(sapmalar, sapmalar.join('\n')).toEqual([]);
  });

  it('(3) app.css @theme hex değerleri → 9 dizi (ters yön)', () => {
    const showcaseAdlari = new Set(DOKUZ_DIZI.flatMap(({ tokenlar }) => tokenlar.map((t) => t.name)));
    const sapmalar: string[] = [];
    for (const [ad, deger] of acikTemaHaritasi) {
      if (!deger.hexMi) continue;
      if (!showcaseAdlari.has(ad)) {
        sapmalar.push(`app.css @theme "--color-${ad}: ${deger.ham}" 9 diziden hiçbirinde YOK`);
      }
    }
    expect(sapmalar, sapmalar.join('\n')).toEqual([]);
  });

  it('(3b) app.css .dark hex değerleri → DARK_OVERRIDE_TOKENS (ters yön)', () => {
    const dovAdlari = new Set(DARK_OVERRIDE_TOKENS.map((t) => t.name));
    const sapmalar: string[] = [];
    for (const [ad, deger] of koyuTemaHaritasi) {
      if (!deger.hexMi) continue;
      if (!dovAdlari.has(ad)) {
        sapmalar.push(`app.css .dark "--color-${ad}: ${deger.ham}" DARK_OVERRIDE_TOKENS'ta YOK`);
      }
    }
    expect(sapmalar, sapmalar.join('\n')).toEqual([]);
  });

  it('(4) boş-import sigortası — toplam girdi eşiği', () => {
    const toplamShowcaseGirdisi = DOKUZ_DIZI.reduce((toplam, { tokenlar }) => toplam + tokenlar.length, 0);
    expect(toplamShowcaseGirdisi).toBeGreaterThanOrEqual(30);
    expect(acikTemaHaritasi.size).toBeGreaterThanOrEqual(30);
  });
});
