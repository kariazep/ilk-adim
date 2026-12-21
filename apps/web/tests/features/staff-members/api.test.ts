// apps/web/tests/features/staff-members/api.test.ts
// features/staff-members/api.ts — G114 Koşu D (C15 / KK17): kampüs alanının sunucu yüküne
// geçişi. İki RPC yüzü (save_staff_member, import_staff) birer anahtar adında buluşur:
// `p_profile.locationId` ve `p.location_id`. Tek kampüslü okulda alan hiç gönderilmez
// (import_staff yükünde anahtar YOK, save_staff_member'da boş dize — sunucu null sayar).
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../src/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));

import type { PersonelInput } from '@shared/staff-members';
import type { StaffImportRpcRow } from '@shared/staff-import';
import { supabase } from '../../../src/lib/supabase';
import {
  saveStaffMember,
  importStaff,
  emptyPersonelInput,
  toPersonelInput,
  type StaffMemberRow,
} from '../../../src/features/staff-members/api';

const mockedRpc = vi.mocked(supabase.rpc);

function personelGirdisi(overrides: Partial<PersonelInput> = {}): PersonelInput {
  return {
    name: 'Cem Aydın',
    role: 'ogretmen',
    phone: '',
    email: '',
    defaultShift: 'sabah',
    weeklyShifts: {},
    active: true,
    ...overrides,
  };
}

function personelSatiri(overrides: Partial<StaffMemberRow> = {}): StaffMemberRow {
  return {
    id: 'staff-1',
    name: 'Ayşe Yılmaz',
    role: 'ogretmen',
    phone: '5551234567',
    email: null,
    defaultShift: 'sabah',
    weeklyShifts: {},
    active: true,
    ...overrides,
  };
}

const IMPORT_SATIRI: StaffImportRpcRow = {
  ad: 'Ayşe Yılmaz',
  rol: 'ogretmen',
  telefon: '05000000001',
  eposta: 'ayse@ornek.test',
  vardiya: 'sabah',
};

beforeEach(() => {
  vi.resetAllMocks();
  mockedRpc.mockResolvedValue({ data: 'staff-9', error: null } as never);
});

describe('saveStaffMember — kampüs (p_profile.locationId)', () => {
  it('locationId verilince p_profile.locationId o değeri taşır (TAM-NESNE)', async () => {
    await saveStaffMember('org-1', null, personelGirdisi({ locationId: 'loc-2' }));

    expect(mockedRpc).toHaveBeenCalledWith('save_staff_member', {
      p_org: 'org-1',
      p_staff: null,
      p_profile: {
        name: 'Cem Aydın',
        role: 'ogretmen',
        phone: '',
        email: '',
        defaultShift: 'sabah',
        weeklyShifts: {},
        active: true,
        locationId: 'loc-2',
      },
    });
  });

  it('locationId yoksa p_profile.locationId boş dize olur (anahtar KALIR — FULL-REPLACE sözleşmesi)', async () => {
    await saveStaffMember('org-1', 'staff-1', personelGirdisi());

    const [, args] = mockedRpc.mock.calls[0];
    const profil = (args as { p_profile: Record<string, unknown> }).p_profile;
    expect(profil).toHaveProperty('locationId');
    expect(profil.locationId).toBe('');
  });

  it('locationId boş dizeyse p_profile.locationId boş dize olur', async () => {
    await saveStaffMember('org-1', null, personelGirdisi({ locationId: '' }));

    const [, args] = mockedRpc.mock.calls[0];
    expect((args as { p_profile: { locationId: string } }).p_profile.locationId).toBe('');
  });
});

describe('emptyPersonelInput / toPersonelInput — kampüs ön-dolumu', () => {
  it('emptyPersonelInput locationId boş dize taşır', () => {
    expect(emptyPersonelInput().locationId).toBe('');
  });

  it('toPersonelInput satırın kampüsünü taşır (vardiya / aktif et güncellemeleri kampüsü korur)', () => {
    expect(toPersonelInput(personelSatiri({ locationId: 'loc-2' })).locationId).toBe('loc-2');
  });

  it('toPersonelInput satırda kampüs yoksa boş dize verir', () => {
    expect(toPersonelInput(personelSatiri()).locationId).toBe('');
  });

  it('toPersonelInput overrides ile kampüsü ezebilir', () => {
    expect(toPersonelInput(personelSatiri({ locationId: 'loc-2' }), { locationId: 'loc-3' }).locationId).toBe('loc-3');
  });
});

describe('importStaff — kampüs (p.location_id)', () => {
  it('locationId verilince p.location_id o değeri taşır (TAM-NESNE)', async () => {
    await importStaff('org-1', { dryRun: false, rows: [IMPORT_SATIRI], locationId: 'loc-2' });

    expect(mockedRpc).toHaveBeenCalledWith('import_staff', {
      p: { organization_id: 'org-1', dry_run: false, rows: [IMPORT_SATIRI], location_id: 'loc-2' },
    });
  });

  it('dry_run çağrısı da locationId taşır', async () => {
    await importStaff('org-1', { dryRun: true, rows: [IMPORT_SATIRI], locationId: 'loc-2' });

    const [, args] = mockedRpc.mock.calls[0];
    const p = (args as { p: Record<string, unknown> }).p;
    expect(p.dry_run).toBe(true);
    expect(p.location_id).toBe('loc-2');
  });

  it('locationId verilmezse p nesnesinde location_id anahtarı HİÇ yoktur', async () => {
    await importStaff('org-1', { dryRun: true, rows: [IMPORT_SATIRI] });

    const [, args] = mockedRpc.mock.calls[0];
    const p = (args as { p: Record<string, unknown> }).p;
    expect(p).not.toHaveProperty('location_id');
    expect(p).toEqual({ organization_id: 'org-1', dry_run: true, rows: [IMPORT_SATIRI] });
  });

  it('locationId boş dizeyse p nesnesinde location_id anahtarı HİÇ yoktur', async () => {
    await importStaff('org-1', { dryRun: false, rows: [IMPORT_SATIRI], locationId: '' });

    const [, args] = mockedRpc.mock.calls[0];
    expect((args as { p: Record<string, unknown> }).p).not.toHaveProperty('location_id');
  });

  it('RPC hatasında Error fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);

    await expect(importStaff('org-1', { dryRun: true, rows: [IMPORT_SATIRI], locationId: 'loc-2' })).rejects.toThrow(
      'yetkisiz',
    );
  });
});
