// apps/web/tests/types-node-kapsam-bekcisi.test.ts
// G117 (2026-10-29), K-G117-2 — `@types/node` kapsam bekçisi. K9 bulgusu: `vite.config.ts` hiçbir `tsc`
// programında değildi; o günkü hata gönderimi derleme eklentisinin seçeneklerindeki bir yazım hatası tip
// denetiminden geçiyor, ancak build anında (ya da hiç) ortaya çıkıyordu. Çözüm iki programdır:
//   - ana `tsconfig.json` (`src`, `tests`) `types: ['vite/client']` ile Node tiplerini BİLEREK
//     dışarıda tutar: tarayıcı koduna küresel Node tipleri (`process`, `Buffer`, `setTimeout` dönüş
//     tipi) sızmasın; testlerin dar ihtiyacı `tests/node-globals.d.ts` shim'iyle karşılanır (Y7-7'ye
//     dek tarayıcı e2e ağacındaydı);
//   - `tsconfig.node.json` yalnız `vite.config.ts`'yi alır ve `@types/node`'u YALNIZ o programa sokar;
//     `npm run typecheck` ikinci `tsc` çağrısıyla onu da koşar.
// Bu bekçi üç sözleşmeyi kilitler: ana programın `types` listesi tam `['vite/client']`; ikinci programın
// `extends` / `types` / `include` alanları; `package.json`'daki `@types/node` devDependency'si ve
// `typecheck` betiğindeki ikinci `tsc` çağrısı. Biri bozulursa ya Node tipleri ana programa sızar ya da
// `vite.config.ts` yeniden tip denetimsiz kalır.
//
// Dosyalar Vite `?raw` ile okunur, `node:fs` KULLANILMAZ: Node tipleri ana programın `types` listesinde
// değildir ve bu test ana programa girer (tests/tokens.test.ts ve tests/shared/inter-font-bekcisi.test.ts
// ile aynı düz `?raw` import kalıbı). `tsconfig.json` JSONC'tur (satır başı `//` yorumları taşır) ve
// çalışma kopyası CRLF olabilir; `jsoncAyikla` yalnız satır başı `//` satırlarını atar. Blok yorum ya da
// satır içi `//` ayıklamaz: `@shared/*` ve `../../packages/shared/src/*` dizeleri `/*` içerir.
import { describe, it, expect } from 'vitest';

// '?raw' modülü tipi vite/client'tan gelir (string), ek bildirim gerekmez.
import tsconfigRaw from '../tsconfig.json?raw';
import tsconfigNodeRaw from '../tsconfig.node.json?raw';
import packageRaw from '../package.json?raw';

type Nesne = Record<string, unknown>;

const ANA_TYPES = ['vite/client'];
const NODE_TYPES = ['node'];
const NODE_INCLUDE = ['vite.config.ts'];
const IKINCI_TSC = 'tsc -p tsconfig.node.json --noEmit';

function nesneMi(deger: unknown): deger is Nesne {
  return typeof deger === 'object' && deger !== null && !Array.isArray(deger);
}

function nesneyiAl(deger: unknown): Nesne {
  if (!nesneMi(deger)) throw new Error('nesne bekleniyordu');
  return deger;
}

// Dizi, beklenenle öğe öğe BİREBİR aynı olmalı: fazla öğe de eksik öğe de ihlaldir.
function tamDizi(deger: unknown, beklenen: readonly string[]): boolean {
  return (
    Array.isArray(deger) &&
    deger.length === beklenen.length &&
    beklenen.every((oge, sira) => deger[sira] === oge)
  );
}

function jsoncAyikla(metin: string): unknown {
  const kalan = metin.split(/\r?\n/).filter((satir) => !satir.trimStart().startsWith('//'));
  return JSON.parse(kalan.join('\n'));
}

function anaTsconfigIhlalleri(cfg: unknown): string[] {
  const secenekler = nesneMi(cfg) ? cfg.compilerOptions : undefined;
  if (!nesneMi(secenekler)) return ['tsconfig.json: compilerOptions nesnesi okunamadı'];
  if (!tamDizi(secenekler.types, ANA_TYPES)) {
    return [
      `tsconfig.json: compilerOptions.types tam ${JSON.stringify(ANA_TYPES)} olmalı (ana programa Node tipi girmez)`,
    ];
  }
  return [];
}

function nodeTsconfigIhlalleri(cfg: unknown): string[] {
  if (!nesneMi(cfg)) return ['tsconfig.node.json: nesne okunamadı'];
  const ihlaller: string[] = [];
  if (cfg.extends !== './tsconfig.json') {
    ihlaller.push("tsconfig.node.json: extends './tsconfig.json' olmalı");
  }
  const secenekler = cfg.compilerOptions;
  if (!nesneMi(secenekler) || !tamDizi(secenekler.types, NODE_TYPES)) {
    ihlaller.push(`tsconfig.node.json: compilerOptions.types tam ${JSON.stringify(NODE_TYPES)} olmalı`);
  }
  if (!tamDizi(cfg.include, NODE_INCLUDE)) {
    ihlaller.push(`tsconfig.node.json: include tam ${JSON.stringify(NODE_INCLUDE)} olmalı (yalnız vite.config.ts)`);
  }
  return ihlaller;
}

function packageIhlalleri(pkg: unknown): string[] {
  if (!nesneMi(pkg)) return ['package.json: nesne okunamadı'];
  const ihlaller: string[] = [];
  const devBagimliliklar = pkg.devDependencies;
  const surum = nesneMi(devBagimliliklar) ? devBagimliliklar['@types/node'] : undefined;
  if (typeof surum !== 'string' || surum.trim() === '') {
    ihlaller.push('package.json: devDependencies altında @types/node tanımlı olmalı');
  }
  const betikler = pkg.scripts;
  const typecheck = nesneMi(betikler) ? betikler.typecheck : undefined;
  if (typeof typecheck !== 'string' || !typecheck.includes(IKINCI_TSC)) {
    ihlaller.push(`package.json: scripts.typecheck "${IKINCI_TSC}" çağrısını içermeli`);
  }
  return ihlaller;
}

describe('types-node kapsam bekçisi (G117)', () => {
  it('ana tsconfig.json yalnız vite/client tiplerini yükler (Node tipleri ana programa girmez)', () => {
    expect(anaTsconfigIhlalleri(jsoncAyikla(tsconfigRaw))).toEqual([]);
  });

  it('tsconfig.node.json yalnız vite.config.ts programıdır ve yalnız node tiplerini yükler', () => {
    expect(nodeTsconfigIhlalleri(jsoncAyikla(tsconfigNodeRaw))).toEqual([]);
  });

  it('package.json @types/node devDependency ve typecheck betiğinde ikinci tsc çağrısı taşır', () => {
    expect(packageIhlalleri(JSON.parse(packageRaw))).toEqual([]);
  });

  it('öz-sınama: bozulmuş (derin kopya) varyantlar boş olmayan ihlal listesi döndürür', () => {
    const ana = nesneyiAl(structuredClone(jsoncAyikla(tsconfigRaw)));
    nesneyiAl(ana.compilerOptions).types = ['vite/client', 'node'];
    expect(anaTsconfigIhlalleri(ana)).not.toEqual([]);

    const dugum = nesneyiAl(structuredClone(jsoncAyikla(tsconfigNodeRaw)));
    dugum.include = ['vite.config.ts', 'src'];
    expect(nodeTsconfigIhlalleri(dugum)).not.toEqual([]);

    const paket = nesneyiAl(structuredClone(JSON.parse(packageRaw)));
    nesneyiAl(paket.scripts).typecheck = 'tsc --noEmit';
    expect(packageIhlalleri(paket)).not.toEqual([]);
  });

  it('öz-sınama: nesne olmayan girdide fırlatmaz, ihlal listesi döndürür', () => {
    for (const girdi of [null, undefined, 'metin', 42, []]) {
      expect(anaTsconfigIhlalleri(girdi)).not.toEqual([]);
      expect(nodeTsconfigIhlalleri(girdi)).not.toEqual([]);
      expect(packageIhlalleri(girdi)).not.toEqual([]);
    }
  });
});
