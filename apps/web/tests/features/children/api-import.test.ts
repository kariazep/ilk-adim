// apps/web/tests/features/children/api-import.test.ts
// G64 Dalga B — features/children/api.ts'in `importChildren`/`childrenKeys.all`
// birim testleri (absence-api.test.ts'teki `lib/supabase` vi.mock kalıbı: self-döndüren mock yok,
// yalnız `supabase.functions.invoke`'un çağrıldığı gövde/headers doğrulanır).
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    functions: { invoke: vi.fn() },
    storage: { from: vi.fn() },
  },
}));

import { supabase } from '../../../src/lib/supabase';
import { importChildren, childrenKeys } from '../../../src/features/children/api';

const mockedInvoke = vi.mocked(supabase.functions.invoke);

beforeEach(() => {
  vi.resetAllMocks();
});

const rows = [
  {
    index: 1,
    child: { first_name: 'Ali', last_name: 'Kaya', birth_date: '2022-05-06', gender: null, class_ref: null },
    guardians: [],
  },
] as never;

describe('childrenKeys.all — G64', () => {
  it("['org', orgId, 'children'] döner", () => {
    expect(childrenKeys.all('org-1')).toEqual(['org', 'org-1', 'children']);
  });
});

describe('importChildren — dry_run önizleme', () => {
  it('gövde { action: "import", payload: { organization_id, dry_run: true, rows } } ve headers boş (Idempotency-Key YOK)', async () => {
    mockedInvoke.mockResolvedValueOnce({ data: { dry_run: true }, error: null } as never);

    await importChildren({ organizationId: 'org-1', dryRun: true, rows });

    expect(mockedInvoke).toHaveBeenCalledTimes(1);
    const [name, opts] = mockedInvoke.mock.calls[0] as [string, { headers: Record<string, string>; body: unknown }];
    expect(name).toBe('manage-child');
    expect(opts.body).toEqual({
      action: 'import',
      payload: { organization_id: 'org-1', dry_run: true, rows },
    });
    expect(opts.headers).not.toHaveProperty('Idempotency-Key');
  });
});

describe('importChildren — dry_run=false yazma', () => {
  it('opts.idempotencyKey verilince headers["Idempotency-Key"] taşınır', async () => {
    mockedInvoke.mockResolvedValueOnce({ data: { dry_run: false, eklenen: 1, atlanan: 0 }, error: null } as never);

    await importChildren({ organizationId: 'org-1', dryRun: false, rows }, { idempotencyKey: 'uuid-1' });

    expect(mockedInvoke).toHaveBeenCalledTimes(1);
    const [, opts] = mockedInvoke.mock.calls[0] as [string, { headers: Record<string, string>; body: unknown }];
    expect(opts.headers['Idempotency-Key']).toBe('uuid-1');
    expect(opts.body).toEqual({
      action: 'import',
      payload: { organization_id: 'org-1', dry_run: false, rows },
    });
  });

  it('idempotencyKey verilmeyince invoke HİÇ çağrılmadan Error("gecersiz_idempotency_key") fırlatır', async () => {
    await expect(importChildren({ organizationId: 'org-1', dryRun: false, rows })).rejects.toThrow(
      'gecersiz_idempotency_key',
    );

    expect(mockedInvoke).not.toHaveBeenCalled();
  });

  // G88-B (K3) — payload.aidatVade → gövdede aidat_vade.
  it('payload.aidatVade verilince gövdede aidat_vade taşınır', async () => {
    mockedInvoke.mockResolvedValueOnce({ data: { dry_run: false, eklenen: 1, atlanan: 0 }, error: null } as never);

    await importChildren(
      { organizationId: 'org-1', dryRun: false, rows, aidatVade: '2026-10-01' },
      { idempotencyKey: 'uuid-1' },
    );

    const [, opts] = mockedInvoke.mock.calls[0] as [string, { headers: Record<string, string>; body: unknown }];
    expect(opts.body).toEqual({
      action: 'import',
      payload: { organization_id: 'org-1', dry_run: false, rows, aidat_vade: '2026-10-01' },
    });
  });

  // G88-B — NEGATİF: aidatVade verilmezse (undefined/null) gövdede aidat_vade
  // anahtarı HİÇ YOK (madde 0/d kalıbı).
  it('NEGATİF — payload.aidatVade verilmezse gövdede aidat_vade anahtarı yok', async () => {
    mockedInvoke.mockResolvedValueOnce({ data: { dry_run: false, eklenen: 1, atlanan: 0 }, error: null } as never);

    await importChildren({ organizationId: 'org-1', dryRun: false, rows }, { idempotencyKey: 'uuid-1' });

    const [, opts] = mockedInvoke.mock.calls[0] as [string, { headers: Record<string, string>; body: unknown }];
    expect(opts.body).toEqual({
      action: 'import',
      payload: { organization_id: 'org-1', dry_run: false, rows },
    });
    expect((opts.body as { payload: Record<string, unknown> }).payload).not.toHaveProperty('aidat_vade');
  });

  it('NEGATİF — payload.aidatVade null ise gövdede aidat_vade anahtarı yok', async () => {
    mockedInvoke.mockResolvedValueOnce({ data: { dry_run: false, eklenen: 1, atlanan: 0 }, error: null } as never);

    await importChildren(
      { organizationId: 'org-1', dryRun: false, rows, aidatVade: null },
      { idempotencyKey: 'uuid-1' },
    );

    const [, opts] = mockedInvoke.mock.calls[0] as [string, { headers: Record<string, string>; body: unknown }];
    expect((opts.body as { payload: Record<string, unknown> }).payload).not.toHaveProperty('aidat_vade');
  });
});
