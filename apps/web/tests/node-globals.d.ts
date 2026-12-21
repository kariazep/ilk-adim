// apps/web/tests/node-globals.d.ts — Y7-7 kartı G11: web birim testlerinin kullandığı Node yüzeyi. Bildirimler
// önceden tarayıcı e2e ağacındaki (Y7-7'de silindi) shim dosyasındaydı; ana `tsconfig.json` programı (`src`, `tests`)
// onları oradan alıyordu. `@types/node` ana programın `types` listesine GİRMEZ (G117; bekçi
// `tests/types-node-kapsam-bekcisi.test.ts`): paketin tamamı yerine yalnız testlerin GERÇEKTEN çağırdığı yüzey elle
// bildirilir — `any` yok. Bu dosya ana programın tamamına görünür; `src/` altında `process` ve `Buffer` kullanımını
// `eslint.config.js`teki `no-restricted-globals` kuralı yakalar.
//
// Kullanan testler: `process.env` (saat dilimi sabitleyen Excel testleri) · `node:fs` `existsSync` / `readFileSync`
// (dosya okuyan bekçiler; `readdirSync` gereken testler kendi dar imzasını yerelde bildirir) · `node:path`
// `dirname` / `resolve` · `node:url` `fileURLToPath`.
declare const process: {
  env: Record<string, string | undefined>;
};

declare module 'node:fs' {
  export function existsSync(path: string): boolean;
  export function readFileSync(path: string, encoding: string): string;
}

declare module 'node:path' {
  interface NodePath {
    dirname(path: string): string;
    resolve(...segments: string[]): string;
  }
  const path: NodePath;
  export default path;
}

declare module 'node:url' {
  export function fileURLToPath(url: string): string;
}
