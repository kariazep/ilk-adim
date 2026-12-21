import { describe, expect, it } from 'vitest';
import { ROLES, type Role } from '@shared/roles';

describe('packages/shared alias', () => {
  it('rol listesi teknik-mimari.md §5.1 ile birebir', () => {
    // G03 Faz 2 Görev 8: 'accounting' eklendi (spec §3). teknik-mimari.md
    // §5.1/§5.2 senkronu plan belgesinde AYRI, SONRAKİ bir göreve
    // ertelendi (docs/superpowers/plans/2026-08-08-muhasebe-rolu.md, Görev 14: Dokümantasyon + kapanış doğrulaması)
    // — bu fikstür kodun (tek doğru kaynak adayı) güncel halini yansıtır.
    expect(ROLES).toEqual(['owner', 'admin', 'teacher', 'parent', 'accounting']);
    const r: Role = 'owner';
    expect(r).toBe('owner');
  });
});
