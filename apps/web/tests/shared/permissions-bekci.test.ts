import { describe, expect, it } from 'vitest';
import { PERMISSIONS } from '@shared/permissions';

// KAYMA BEKÇİSİ: matris değişirse bu fikstür + 43_role_can.sql pgTAP fikstürü
// BİRLİKTE güncellenmek zorunda (spec §2). Fikstür = tek doğru kaynak kopyası.
// Y5-5b (2026-12-08, K-Y5-17 (a)): matris sunucu programlarının rol kümelerinin
// bağlı olduğu üç anahtara indi (toEqual öbür anahtarların yokluğunu da ölçer).
const BEKLENEN = {
  'fees.manage': ['owner', 'admin'],
  'org.admin': ['owner', 'admin'],
  'org.staff': ['owner', 'admin'],
} as const;

describe('PERMISSIONS kayma bekçisi', () => {
  it('matris fikstürle birebir aynı', () => {
    expect(PERMISSIONS).toEqual(BEKLENEN);
  });
});
