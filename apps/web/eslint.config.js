import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  { ignores: ['dist'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { rules: { '@typescript-eslint/no-explicit-any': 'error' } },
  {
    // Aşama 16 Dalga 0 Görev 2 — FOUC önleyici (public/theme-init.js), Vite
    // publicDir'den OLDUĞU GİBİ kopyalanan, tarayıcıda doğrudan <script src>
    // ile yüklenen düz bir betik (TS derlemesine GİRMEZ, modül değildir).
    // localStorage/window/document tarayıcı globalidir; yeni bağımlılık
    // (`globals` paketi) EKLENMEDEN yalnız gereken üçü elle tanımlanır.
    files: ['public/**/*.js'],
    languageOptions: {
      globals: { localStorage: 'readonly', window: 'readonly', document: 'readonly' },
    },
  },
  {
    // Aşama 12 Görev 14a final triyaj #7 — korkuluk: `tests/
    // node-globals.d.ts`'teki `declare const process` (Y7-7'ye dek tarayıcı
    // e2e ağacındaydı) TEK bir tsconfig programı yüzünden TÜM derlemeye —
    // src/ dahil — sızıyor; bu olmadan `tsc` src'de yanlışlıkla yazılmış bir
    // `process.env.X` (doğrusu `import.meta.env.X` — tarayıcı kodu Node
    // değildir) satırını ARTIK tip hatasıyla YAKALAMAZ. ESLint bunu TS'ten
    // BAĞIMSIZ olarak yakalar: `process` global'i src/ kapsamında YASAKLI.
    //
    // Aşama 16 Dalga 2 Görev 14 düzeltme turu 1/5 — AYNI korkuluk `Buffer`
    // için de kurulu: o tarihte e2e shim'ine eklenen `declare class Buffer`
    // TEK program yüzünden src/'ye sızıyordu. Y7-7'de shim testlere taşınırken
    // `Buffer` bildirimi düştü (kullanan kalmadı); kural yine durur — src/'de
    // Node API'si (tarayıcı kodu Node DEĞİLDİR) yasaklı kalsın.
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'process', message: 'Tarayıcı kodunda `process` YOK — import.meta.env kullan.' },
        { name: 'Buffer', message: 'Tarayıcı kodunda `Buffer` YOK — bu bir Node API\'sidir.' },
      ],
      // G26 KVKK Bölüm 3 madde 1 — görev kartındaki "console.log ile kişisel
      // veri yazdırılmıyor (grep ile doğrula)" kabul kriterinin KALICI hâli:
      // src/ altında console.* çağrısı YASAK, istisna yok. `allow: ['error']`
      // BİLİNÇLİ OLARAK kullanılmadı — gelecekteki PII'li bir console.error de
      // incelemeden geçmemeli. Meşru bir tanı satırı gerekiyorsa satır bazlı
      // `eslint-disable-next-line no-console -- <gerekçe>` ister.
      'no-console': 'error',
    },
  },
  {
    // G45 Faz 2 Görev 1 — react-hooks bekçisi. Faz 1'in son bulgusu
    // (evrak-matrisi.tsx'te useMutation'dan ÖNCE duran koşullu erken dönüş)
    // lint'ten geçmişti: bu kural kurulu DEĞİLDİ. Kural artık kurulu.
    //
    // KAPSAM BİLİNÇLİ OLARAK DAR: eslint-plugin-react-hooks v7'nin
    // `recommended-latest` ön ayarı React Compiler kurallarını da açar
    // (set-state-in-effect, immutability vb.) — bunlar bu kod tabanında
    // yüzlerce uyarı üretir ve HİÇBİRİ Faz 1'in gerçek hatası değildir.
    // Yalnız gerçek hatayı yakalayan kural açılır.
    //
    // exhaustive-deps AÇILMADI: ölçümde 30 uyarı çıktı (2026-09-04, 22 dosya;
    // `npx eslint src --rule '{"react-hooks/exhaustive-deps":"warn"}'`).
    // Kapsam dışı — bu görev kartı yalnız rules-of-hooks'u açar (CLAUDE.md
    // "kapsam dışını DÜZELTME"). Devir: Faz 2 kapanış raporunun devir
    // listesine girer.
    //
    // 2026-09-15 (G62 Dalga C): kural AÇILDI — 'error'. Kalan istisnalar
    // satır içi `eslint-disable-next-line … -- <gerekçe>` biçimindedir;
    // toplam tavan 10.
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
);
