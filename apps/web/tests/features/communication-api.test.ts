// apps/web/tests/features/communication-api.test.ts
// features/communication/api.ts birim testleri (v1.1 sertleştirme paketi
// Görev 9). Kalıp: reminders-api.test.ts (kendini döndüren + THENABLE query
// builder). Odak: fetchCommunicationLogs'un YENİ opsiyonel logType parametresi
// — parametresiz çağrının ESKİ davranışla (log_type filtresi EKLEMEDEN)
// BİREBİR kalması (geriye-uyum kilidi) + logType verildiğinde `.eq('log_type',
// ...)` çağrıldığının kanıtı + communicationKeys'in query-key ayrımı.
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
  },
}));

import { supabase } from '../../src/lib/supabase';
import { communicationKeys, fetchCommunicationLogs } from '../../src/features/communication/api';

const mockedFrom = vi.mocked(supabase.from);

// reminders-api.test.ts İLE AYNI kendini-döndüren THENABLE builder.
interface CommunicationQueryBuilder {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
  limit: ReturnType<typeof vi.fn>;
  then: (resolve: (v: { data: unknown; error: unknown }) => unknown, reject?: (e: unknown) => unknown) => unknown;
}

const CHAIN_METHODS = ['select', 'eq', 'order', 'limit'] as const;

function makeBuilder(result: { data: unknown; error: unknown }): CommunicationQueryBuilder {
  const builder = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
    then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  } satisfies CommunicationQueryBuilder;
  for (const key of CHAIN_METHODS) {
    builder[key].mockReturnValue(builder);
  }
  return builder;
}

const logQueryRow = {
  id: 'log-1',
  log_type: 'hatirlatma',
  action: 'uretildi',
  title: 'Gecikmiş Aidat Hatırlatması',
  target_summary: '1 veli — gecikmiş aidat',
  recipient_count: 1,
  created_at: '2026-08-06T10:00:00.000Z',
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe('communicationKeys', () => {
  it('logType verilmezse anahtar "tumu" ile biter', () => {
    expect(communicationKeys.list('org-1')).toEqual(['org', 'org-1', 'communication-logs', 'list', 'tumu']);
  });

  it('logType verilirse anahtar o tür ile biter (org+tür bazlı ayrı cache girişi)', () => {
    expect(communicationKeys.list('org-1', 'hatirlatma')).toEqual([
      'org',
      'org-1',
      'communication-logs',
      'list',
      'hatirlatma',
    ]);
  });

  it('G20 Faz 5A — kampus verilince anahtarın SON parçası olur (logType "tumu" varsayımı KORUNUR)', () => {
    expect(communicationKeys.list('org-1', undefined, 'loc-2')).toEqual([
      'org',
      'org-1',
      'communication-logs',
      'list',
      'tumu',
      'loc-2',
    ]);
    expect(communicationKeys.list('org-1', 'hatirlatma', 'loc-2')).toEqual([
      'org',
      'org-1',
      'communication-logs',
      'list',
      'hatirlatma',
      'loc-2',
    ]);
  });
});

describe('fetchCommunicationLogs', () => {
  it('parametresiz çağrı: organization_id filtreler, limit VARSAYILAN 50, `.eq(\'log_type\', ...)` HİÇ ÇAĞRILMAZ (geriye-uyum kilidi)', async () => {
    const builder = makeBuilder({ data: [logQueryRow], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchCommunicationLogs('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('communication_logs');
    expect(builder.eq).toHaveBeenCalledTimes(1);
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).not.toHaveBeenCalledWith('log_type', expect.anything());
    expect(builder.order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(builder.limit).toHaveBeenCalledWith(50);
  });

  it('logType verilirse `.eq(\'log_type\', logType)` da çağrılır (organization_id filtresinden SONRA)', async () => {
    const builder = makeBuilder({ data: [logQueryRow], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchCommunicationLogs('org-1', 50, 'hatirlatma');

    expect(builder.eq).toHaveBeenCalledTimes(2);
    expect(builder.eq).toHaveBeenNthCalledWith(1, 'organization_id', 'org-1');
    expect(builder.eq).toHaveBeenNthCalledWith(2, 'log_type', 'hatirlatma');
  });

  it('limit tür-İÇİNDE uygulanır — logType ile birlikte özel bir limit geçirilebilir', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchCommunicationLogs('org-1', 10, 'tebligat');

    expect(builder.limit).toHaveBeenCalledWith(10);
    expect(builder.eq).toHaveBeenCalledWith('log_type', 'tebligat');
  });

  it('satırları camelCase\'e eşler (log_type→logType, target_summary→targetSummary, ...)', async () => {
    const builder = makeBuilder({ data: [logQueryRow], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const rows = await fetchCommunicationLogs('org-1');

    expect(rows).toEqual([
      {
        id: 'log-1',
        logType: 'hatirlatma',
        action: 'uretildi',
        title: 'Gecikmiş Aidat Hatırlatması',
        targetSummary: '1 veli — gecikmiş aidat',
        recipientCount: 1,
        createdAt: '2026-08-06T10:00:00.000Z',
      },
    ]);
  });

  it('sorgu hata dönerse fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'db patladı' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchCommunicationLogs('org-1')).rejects.toThrow('db patladı');
  });

  it('G20 Faz 5A — locationId verilince .eq("location_id", …) çağrılır', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchCommunicationLogs('org-1', 50, 'hatirlatma', 'loc-1');

    expect(builder.eq).toHaveBeenCalledWith('location_id', 'loc-1');
  });

  it('G20 Faz 5A — locationId verilmeyince .eq("location_id", …) ÇAĞRILMAZ', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchCommunicationLogs('org-1');

    expect(builder.eq).not.toHaveBeenCalledWith('location_id', expect.anything());
  });
});
