// Sunucu programı derleyicisi (Y6-4 kartı A3, G2, G3):
//
//   node arac/ef-derle.ts    <depo>\supabase\functions ağacını apps\desktop\dist\ef altına JavaScript'e çevirir
//
// Bulut için Deno'ya yazılmış programlar kaynakları DEĞİŞMEDEN ana süreçte çalışsın diye derleme anında çevrilir;
// çalışma anında yükleyici kancası ya da tip ayıklama yoktur (G2). Her `.ts` dosyası (`*.test.ts` hariç)
// `ts.transpileModule` ile tek başına çevrilir; ithal belirteçleri bir dönüştürücüyle yeniden yazılır:
//   npm:<paket>@<sürüm>[/<alt yol>]  →  <paket>[/<alt yol>]   (sürüm, ^ / ~ atılarak package.json'dakine eşit olmalı)
//   ./x.ts · ../_shared/y.ts         →  ./x.js · ../_shared/y.js
// Hata (G3): çeviri tanısı · jsr: ya da http(s): ithali · bağımlılıklarda olmayan paket ya da uyuşmayan sürüm ·
// çıktıda kalan npm: ya da .ts ithali. Hata mesajı kaynak dosyanın göreli adını ve nedeni taşır. Bütün dosyalar
// önce bellekte çevrilir; hata varsa hedefe hiçbir şey yazılmaz. Yorumlar atılır (çıktıda belirteç benzeri yorum
// kalmasın, `grep` denetimi yalnız kodu görsün).
//
// Çıktı düzeni: <hedef>\<program>\index.js, <hedef>\_shared\*.js. Program: adı `_` ile başlamayan ve `index.ts`
// taşıyan klasör. Son satır sözleşmesi: `EF_DERLE dosya=<n> program=<n>` (çıkış 0) ya da stderr'de hata (çıkış 1).
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

export interface EfDerlemeSonucu {
  dosyaSayisi: number;
  programlar: string[];
}

export class EfDerlemeHatasi extends Error {
  constructor(dosya: string, neden: string) {
    super(`${dosya}: ${neden}`);
    this.name = 'EfDerlemeHatasi';
  }
}

const KOK = path.resolve(import.meta.dirname, '..');

const DERLEYICI_AYARLARI: ts.CompilerOptions = {
  module: ts.ModuleKind.ESNext,
  target: ts.ScriptTarget.ES2023,
  verbatimModuleSyntax: true,
  removeComments: true,
};

const NPM_BELIRTECI = /^npm:((?:@[^/@]+\/)?[^/@]+)(?:@([^/]+))?(\/.*)?$/;
const KALAN_NPM = /(?:\bfrom|\bimport)\s*\(?\s*['"`](?:npm|jsr|https?):/;
const KALAN_TS = /(?:\bfrom|\bimport)\s*\(?\s*['"`]\.{1,2}\/[^'"`]*\.ts['"`]/;

function goreliMi(belirtec: string): boolean {
  return belirtec.startsWith('./') || belirtec.startsWith('../');
}

function belirteciCevir(belirtec: string, dosya: string, bagimliliklar: Record<string, string>): string {
  if (/^(?:jsr|https?):/.test(belirtec)) {
    throw new EfDerlemeHatasi(dosya, `izin verilmeyen ithal belirteci (${belirtec})`);
  }
  if (belirtec.startsWith('npm:')) {
    const eslesme = NPM_BELIRTECI.exec(belirtec);
    if (!eslesme) throw new EfDerlemeHatasi(dosya, `çözümlenemeyen npm belirteci (${belirtec})`);
    const [, ad, surum, altYol = ''] = eslesme;
    const beklenen = bagimliliklar[ad];
    if (beklenen === undefined) throw new EfDerlemeHatasi(dosya, `${ad} package.json bağımlılıklarında yok`);
    if (surum === undefined) throw new EfDerlemeHatasi(dosya, `${ad} belirtecinde sürüm yok`);
    const yalin = surum.replace(/^[~^]/, '');
    if (yalin !== beklenen) {
      throw new EfDerlemeHatasi(dosya, `${ad} sürümü ${yalin}, package.json bağımlılığı ${beklenen}`);
    }
    return `${ad}${altYol}`;
  }
  if (goreliMi(belirtec) && belirtec.endsWith('.ts')) return `${belirtec.slice(0, -3)}.js`;
  return belirtec;
}

function donusturucu(dosya: string, bagimliliklar: Record<string, string>): ts.TransformerFactory<ts.SourceFile> {
  return (baglam) => {
    const { factory } = baglam;
    const yeni = (dugum: ts.StringLiteralLike): ts.StringLiteral =>
      factory.createStringLiteral(belirteciCevir(dugum.text, dosya, bagimliliklar), true);
    const ziyaret = (dugum: ts.Node): ts.Node => {
      let sonuc: ts.Node = dugum;
      if (ts.isImportDeclaration(dugum) && ts.isStringLiteral(dugum.moduleSpecifier)) {
        sonuc = factory.updateImportDeclaration(
          dugum,
          dugum.modifiers,
          dugum.importClause,
          yeni(dugum.moduleSpecifier),
          dugum.attributes,
        );
      } else if (ts.isExportDeclaration(dugum) && dugum.moduleSpecifier && ts.isStringLiteral(dugum.moduleSpecifier)) {
        sonuc = factory.updateExportDeclaration(
          dugum,
          dugum.modifiers,
          dugum.isTypeOnly,
          dugum.exportClause,
          yeni(dugum.moduleSpecifier),
          dugum.attributes,
        );
      } else if (
        ts.isCallExpression(dugum) &&
        dugum.expression.kind === ts.SyntaxKind.ImportKeyword &&
        dugum.arguments.length > 0 &&
        ts.isStringLiteralLike(dugum.arguments[0])
      ) {
        sonuc = factory.updateCallExpression(dugum, dugum.expression, dugum.typeArguments, [
          yeni(dugum.arguments[0]),
          ...dugum.arguments.slice(1),
        ]);
      }
      return ts.visitEachChild(sonuc, ziyaret, baglam);
    };
    return (kaynak) => ts.visitNode(kaynak, ziyaret) as ts.SourceFile;
  };
}

function cevir(metin: string, dosya: string, bagimliliklar: Record<string, string>): string {
  const sonuc = ts.transpileModule(metin, {
    compilerOptions: DERLEYICI_AYARLARI,
    fileName: dosya,
    reportDiagnostics: true,
    transformers: { before: [donusturucu(dosya, bagimliliklar)] },
  });
  const tani = sonuc.diagnostics ?? [];
  if (tani.length > 0) {
    throw new EfDerlemeHatasi(dosya, `çeviri tanısı: ${ts.flattenDiagnosticMessageText(tani[0].messageText, ' ')}`);
  }
  if (KALAN_NPM.test(sonuc.outputText)) throw new EfDerlemeHatasi(dosya, 'çıktıda npm:, jsr: ya da http(s): ithali kaldı');
  if (KALAN_TS.test(sonuc.outputText)) throw new EfDerlemeHatasi(dosya, 'çıktıda .ts ithali kaldı');
  return sonuc.outputText;
}

export function efDerle(girdi: {
  kaynakDizini: string; // <depo>\supabase\functions
  hedefDizini: string; // apps\desktop\dist\ef
  bagimliliklar: Record<string, string>; // apps/desktop/package.json "dependencies"
}): EfDerlemeSonucu {
  const { kaynakDizini, hedefDizini, bagimliliklar } = girdi;
  fs.rmSync(hedefDizini, { recursive: true, force: true });

  const kaynaklar = fs
    .readdirSync(kaynakDizini, { recursive: true, withFileTypes: true })
    .filter((g) => g.isFile() && g.name.endsWith('.ts') && !g.name.endsWith('.test.ts'))
    .map((g) => path.relative(kaynakDizini, path.join(g.parentPath, g.name)).split(path.sep).join('/'))
    .sort();

  const ciktilar = kaynaklar.map((goreli) => ({
    goreli: `${goreli.slice(0, -3)}.js`,
    metin: cevir(fs.readFileSync(path.join(kaynakDizini, goreli), 'utf8'), goreli, bagimliliklar),
  }));

  for (const { goreli, metin } of ciktilar) {
    const tam = path.join(hedefDizini, goreli);
    fs.mkdirSync(path.dirname(tam), { recursive: true });
    fs.writeFileSync(tam, metin);
  }

  const programlar = fs
    .readdirSync(kaynakDizini, { withFileTypes: true })
    .filter((g) => g.isDirectory() && !g.name.startsWith('_') && fs.existsSync(path.join(kaynakDizini, g.name, 'index.ts')))
    .map((g) => g.name)
    .sort();
  return { dosyaSayisi: ciktilar.length, programlar };
}

if (import.meta.main) {
  try {
    const paket = JSON.parse(fs.readFileSync(path.join(KOK, 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>;
    };
    const sonuc = efDerle({
      kaynakDizini: path.join(KOK, '..', '..', 'supabase', 'functions'),
      hedefDizini: path.join(KOK, 'dist', 'ef'),
      bagimliliklar: paket.dependencies,
    });
    process.stdout.write(`EF_DERLE dosya=${sonuc.dosyaSayisi} program=${sonuc.programlar.length}\n`);
  } catch (hata) {
    process.stderr.write(`EF_DERLE_HATA ${hata instanceof Error ? hata.message : String(hata)}\n`);
    process.exitCode = 1;
  }
}
