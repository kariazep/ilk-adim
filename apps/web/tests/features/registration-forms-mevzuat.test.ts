// apps/web/tests/features/registration-forms-mevzuat.test.ts
// G46 Dalga B (Görev B2, spec E11) — `features/registration-forms/messages.ts`
// içindeki mevzuat sabitlerinin (SOZLESME_MADDELER vd.) kaynak dosyayla
// (docs/superpowers/specs/2026-09-12-g46-mevzuat-ekleri.md §EK-2) BİREBİR
// aynı olduğunu doğrular. Kaynak HAM okunur (`import.meta.glob` + `?raw`) —
// metin bu dosyaya elle KOPYALANMAZ (Rev. 1 "birebir kopya" kuralı, kalıp
// tests/features/hukuki-metin.test.tsx'teki `SEMA_SOURCE` glob'u).
import { describe, it, expect } from 'vitest';
import {
  SOZLESME_MADDELER,
  SOZLESME_YILDIZLI_NOT,
  EK1_SURUM,
  SOZLESME_SURUM,
  SOZLESME_KAPANIS,
} from '../../src/features/registration-forms/messages';

// Bu dosya apps/web/tests/features/ altında yaşar — repo köküne (docs/) 4
// seviye yukarı çıkılır (hukuki-metin.test.tsx'teki `SEMA_SOURCE` glob yolu İLE AYNI derinlik).
const KAYNAK = import.meta.glob('../../../../docs/superpowers/specs/2026-09-12-g46-mevzuat-ekleri.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const doc = Object.values(KAYNAK)[0] ?? '';
const duzle = (s: string) => s.replace(/\s+/g, ' ').trim();

function kaynakMadde(n: number): string {
  const bas = doc.indexOf(`\n${n}-`);
  const son = doc.indexOf(`\n${n + 1}-`, bas + 1);
  return duzle(doc.slice(bas + 1, son));
}

describe('mevzuat metinleri (G46 E11 — kaynak: 2026-09-12-g46-mevzuat-ekleri.md)', () => {
  it('kaynak dosya okunuyor (kör-tarama sigortası — glob yolu kayarsa test burada FAIL eder)', () => {
    expect(doc.length).toBeGreaterThan(1000);
  });

  it('19 madde, sırayla numaralı', () => {
    expect(SOZLESME_MADDELER).toHaveLength(19);
    SOZLESME_MADDELER.forEach((m, i) => expect(m.startsWith(`${i + 1}-`)).toBe(true));
  });

  it('madde 16 kaynakla birebir (teslim kişileri — EK-1 bağı)', () => {
    expect(duzle(SOZLESME_MADDELER[15])).toBe(kaynakMadde(16));
  });

  it('madde 8 kaynakla birebir (açık ve kapanmayan tırnak dâhil — düzeltilmez)', () => {
    expect(duzle(SOZLESME_MADDELER[7])).toBe(kaynakMadde(8));
    expect(SOZLESME_MADDELER[7]).toContain('"okula devamında');
  });

  it('madde 1 üç token taşır; madde 19 {il} token taşır', () => {
    expect(SOZLESME_MADDELER[0]).toContain('{il}');
    expect(SOZLESME_MADDELER[0]).toContain('{egitimYili}');
    expect(SOZLESME_MADDELER[0]).toContain('{aylikKatkiPayi}');
    expect(SOZLESME_MADDELER[18]).toContain('{il}');
  });

  it('yıldızlı not ve sürüm etiketleri', () => {
    expect(SOZLESME_YILDIZLI_NOT.startsWith('* Bu sözleşmeye')).toBe(true);
    expect(EK1_SURUM).toContain('RG-14/10/2023-32339');
    expect(SOZLESME_SURUM).toContain('RG-14/10/2023-32339');
    expect(SOZLESME_KAPANIS(21, '12.09.2026')).toBe(
      'İş bu sözleşme 21 madde olup 12.09.2026 tarihinde iki nüsha olarak düzenlenmiş ve taraflarca imza edilmiştir.',
    );
  });
});
