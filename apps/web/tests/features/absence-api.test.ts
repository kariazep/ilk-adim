// apps/web/tests/features/absence-api.test.ts
// features/absence/api.ts — G20 Faz 5A kampüs filtresi birim testleri
// (fetchPendingAbsenceNotices/absenceKeys.pending) + Y4-3 mazeret listesi. transport-api.test.ts'teki
// AYNI self-döndüren builder kalıbı.
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
    functions: { invoke: vi.fn() },
    storage: { from: vi.fn() },
  },
}));

import { supabase } from '../../src/lib/supabase';
import {
  fetchPendingAbsenceNotices,
  fetchAbsenceNoticeList,
  createAbsenceNotice,
  absenceKeys,
} from '../../src/features/absence/api';
import * as absenceApi from '../../src/features/absence/api';

const mockedFrom = vi.mocked(supabase.from);
const mockedRpc = vi.mocked(supabase.rpc);

beforeEach(() => {
  vi.resetAllMocks();
});

describe('absenceKeys — Y7-5: okunmayan "mine" anahtarı kalktı', () => {
  it('anahtar kümesi yalnız pending ve list', () => {
    expect(Object.keys(absenceKeys).sort()).toEqual(['list', 'pending']);
  });

  it('mazeret belgesini görüntüleme işlevi dışa açılmaz', () => {
    expect(absenceApi).not.toHaveProperty('signAbsenceDocumentView');
  });
});

describe('absenceKeys.pending — G20 Faz 5A koşullu atlama', () => {
  it('kampus verilmeyince kısa (önek) anahtar döner', () => {
    expect(absenceKeys.pending('org-1')).toEqual(['org', 'org-1', 'absence', 'pending']);
  });

  it('kampus verilince anahtarın SON parçası olur', () => {
    expect(absenceKeys.pending('org-1', 'loc-2')).toEqual(['org', 'org-1', 'absence', 'pending', 'loc-2']);
  });
});

describe('fetchPendingAbsenceNotices — G20 Faz 5A kampüs filtresi', () => {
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

    await fetchPendingAbsenceNotices('org-1', 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('locationId verilmeyince .eq("location_id", …) ÇAĞRILMAZ', async () => {
    const builder = makeSelfReturningBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchPendingAbsenceNotices('org-1');

    expect(builder.eq).not.toHaveBeenCalledWith('location_id', expect.anything());
  });
});

describe('Y4-3 — Mazeret Kayıtları listesi', () => {
  it('absenceKeys.list okul önekli kendi anahtarını döner', () => {
    expect(absenceKeys.list('org-1')).toEqual(['org', 'org-1', 'absence', 'list']);
  });

  it('fetchAbsenceNoticeList: durum süzgeci YOK, en yeni başlangıç günü üstte, çocuk adı eşlenir', async () => {
    const builder = { select: vi.fn(), eq: vi.fn(), order: vi.fn() };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.order.mockReturnValueOnce(builder).mockResolvedValueOnce({
      data: [
        {
          id: 'n-1',
          child_id: 'c-1',
          date_from: '2026-11-18',
          date_to: '2026-11-19',
          reason_type: 'hastalik',
          description: 'Ateş',
          status: 'approved',
          resolution_note: null,
          created_at: '2026-11-18T08:00:00Z',
          children: { first_name: 'Ada', last_name: 'Yılmaz' },
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const sonuc = await fetchAbsenceNoticeList('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('absence_notices');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).not.toHaveBeenCalledWith('status', expect.anything());
    expect(builder.order).toHaveBeenNthCalledWith(1, 'date_from', { ascending: false });
    expect(builder.order).toHaveBeenNthCalledWith(2, 'created_at', { ascending: false });
    // Y7-5: absence_notices.document_path kolonu düştü; sorgu onu istemez, satır belge yolu taşımaz.
    expect(builder.select.mock.calls[0]?.[0]).not.toContain('document_path');
    expect(sonuc[0]).not.toHaveProperty('documentPath');
    expect(sonuc).toEqual([
      expect.objectContaining({
        id: 'n-1',
        status: 'approved',
        dateFrom: '2026-11-18',
        childFirstName: 'Ada',
        childLastName: 'Yılmaz',
      }),
    ]);
  });

  it('createAbsenceNotice: işlev altı argümanla çağrılır, belge yolu argümanı gitmez (Y7-5)', async () => {
    mockedRpc.mockResolvedValue({ data: 'n-9', error: null } as unknown as Awaited<ReturnType<typeof supabase.rpc>>);

    const id = await createAbsenceNotice({
      organizationId: 'org-1',
      childId: 'c-1',
      dateFrom: '2026-11-18',
      dateTo: '2026-11-18',
      reasonType: 'aile',
      description: '',
    });

    expect(id).toBe('n-9');
    expect(mockedRpc).toHaveBeenCalledWith('create_absence_notice', {
      p_org: 'org-1',
      p_child: 'c-1',
      p_from: '2026-11-18',
      p_to: '2026-11-18',
      p_reason: 'aile',
      p_description: '',
    });
  });
});
