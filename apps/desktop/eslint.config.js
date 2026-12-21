import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', '.bin'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { rules: { '@typescript-eslint/no-explicit-any': 'error' } },
  // Kum havuzlu preload tek dosyalık CommonJS'tir; tek yüklemesi require('electron') (Y6-3 kartı G5, bekçi B4).
  { files: ['src/onyukleme/**/*.cts'], rules: { '@typescript-eslint/no-require-imports': 'off' } },
);
