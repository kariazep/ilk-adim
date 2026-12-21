import { describe, expect, it } from 'vitest';
import { PERMISSIONS } from '@shared/permissions';
// EF aynası — apps/web dışından relative import (Deno'ya özgü sözdizimi yok,
// saf TS sabiti).
import { ROL_KUMELERI } from '../../../../supabase/functions/_shared/roller';

// KAYMA BEKÇİSİ (G34 F1): roller.ts 'KAVRAMSAL senkron' beyanı artık
// TEST ALTINDA — permissions-bekci.test.ts'in EF kardeşi. Küme değişirse
// permissions.ts + 43_role_can.sql + roller.ts AYNI commit'te değişir.
describe('ROL_KUMELERI kayma bekçisi', () => {
  it('adminler = org.admin aynası', () => {
    expect([...ROL_KUMELERI.adminler]).toEqual([...PERMISSIONS['org.admin']]);
  });
  it('personel = org.staff aynası', () => {
    expect([...ROL_KUMELERI.personel]).toEqual([...PERMISSIONS['org.staff']]);
  });
  it('aidatYonetimi = fees.manage aynası', () => {
    expect([...ROL_KUMELERI.aidatYonetimi]).toEqual([...PERMISSIONS['fees.manage']]);
  });
});
