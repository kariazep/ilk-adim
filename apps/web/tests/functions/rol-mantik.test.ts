import { describe, expect, it } from 'vitest';
// EF aynası — apps/web dışından relative import. `rol-mantik.ts` SAF TS'tir
// (import satırı SIFIR, Deno'ya özgü sözdizimi YOK), bu yüzden doğrudan
// import edilebilir; kalıp ve gerekçe:
// apps/web/tests/shared/roller-bekci.test.ts'in 'EF aynası' dosya başı. Deno taşıyan kardeş modül
// `_shared/rol.ts` BU DOSYADAN import EDİLMEZ.
import { ROLLER, rolNormalize } from '../../../../supabase/functions/_shared/rol-mantik';

describe('ROLLER / rolNormalize — Role birleşiminin çalışma zamanı kapısı', () => {
  it('beş rolü ve YALNIZ onları tanır', () => {
    expect([...ROLLER]).toEqual(['owner', 'admin', 'teacher', 'accounting', 'parent']);
    for (const rol of ROLLER) expect(rolNormalize(rol)).toBe(rol);
  });

  it('tanınmayan/boş değerde null döner (fail-closed)', () => {
    expect(rolNormalize('platform_admin')).toBeNull();
    expect(rolNormalize('OWNER')).toBeNull();
    expect(rolNormalize('')).toBeNull();
    expect(rolNormalize(null)).toBeNull();
    expect(rolNormalize(undefined)).toBeNull();
    expect(rolNormalize(42)).toBeNull();
  });
});
