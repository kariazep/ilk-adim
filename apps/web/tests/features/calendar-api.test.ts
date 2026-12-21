// apps/web/tests/features/calendar-api.test.ts
// features/calendar/api.ts — G20 Faz 5A kampüs filtresi birim testleri (S6:
// bu modül /calendar (personel) VE etkinlikler-karti.tsx (veli portalı)
// TARAFINDAN PAYLAŞILIR; kampus parametresi opsiyonel — yalnız /calendar
// geçirir, veli portalı HİÇ vermez, bu yüzden `fetchEvents`/`eventKeys.list`
// varsayılan (parametresiz) davranışı DEĞİŞMEMİŞ olmalı).
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn() },
}));

import { supabase } from '../../src/lib/supabase';
import { fetchEvents, eventKeys } from '../../src/features/calendar/api';

const mockedFrom = vi.mocked(supabase.from);

beforeEach(() => {
  vi.resetAllMocks();
});

describe('eventKeys.list — G20 Faz 5A koşullu atlama (S6)', () => {
  it('kampus verilmeyince kısa (önek) anahtar döner (veli portalının kullandığı hâl)', () => {
    expect(eventKeys.list('org-1')).toEqual(['org', 'org-1', 'events']);
  });

  it('kampus verilince anahtarın SON parçası olur (yalnız /calendar bu hâli üretir)', () => {
    expect(eventKeys.list('org-1', 'loc-2')).toEqual(['org', 'org-1', 'events', 'loc-2']);
  });
});

describe('fetchEvents — G20 Faz 5A kampüs filtresi', () => {
  function makeSelfReturningBuilder(result: { data: unknown; error: unknown }) {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      order: vi.fn().mockResolvedValue(result),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    return builder;
  }

  it('locationId verilince .eq("location_id", …) çağrılır', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchEvents('org-1', 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('locationId verilmeyince .eq("location_id", …) ÇAĞRILMAZ (veli portalının kullandığı hâl)', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchEvents('org-1');

    expect(builder.eq).not.toHaveBeenCalledWith('location_id', expect.anything());
  });
});
