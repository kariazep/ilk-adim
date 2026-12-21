// apps/web/tests/features/meeting-notes-api.test.ts
// Y4-2 — features/meeting-notes/api.ts: liste okuma (tablo + çocuk adı, meeting_date desc),
// kaydet / sil RPC sözleşmesi (kart "Paketler arası arayüz"), takip durumu kuralı ve
// messages.ts hata eşlemesi. Supabase istemcisi taklit edilir.
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn(), rpc: vi.fn() },
}));

import { supabase } from '../../src/lib/supabase';
import {
  deleteGorusmeNotu,
  fetchGorusmeNotlari,
  meetingNoteKeys,
  saveGorusmeNotu,
  takipDurumu,
  type GorusmeNotuRow,
} from '../../src/features/meeting-notes/api';
import { GORUSME_METIN, mapGorusmeError } from '../../src/features/meeting-notes/messages';

const mockedFrom = vi.mocked(supabase.from);
const mockedRpc = vi.mocked(supabase.rpc);

function builder(result: { data: unknown; error: unknown }) {
  const b = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  };
  b.select.mockReturnValue(b);
  b.eq.mockReturnValue(b);
  b.order.mockReturnValue(b);
  return b;
}

function rpcSonucu(data: unknown, error: unknown = null) {
  return { data, error } as unknown as Awaited<ReturnType<typeof supabase.rpc>>;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('meetingNoteKeys', () => {
  it('liste anahtarı org önekinin altındadır', () => {
    expect(meetingNoteKeys.list('org-1')).toEqual(['org', 'org-1', 'meeting-notes', 'list']);
    expect(meetingNoteKeys.list('org-1').slice(0, 3)).toEqual(meetingNoteKeys.all('org-1'));
  });
});

describe('fetchGorusmeNotlari', () => {
  it('guardian_meeting_notes tablosundan çocuk adıyla okur, meeting_date azalan sıralar', async () => {
    const b = builder({
      data: [
        {
          id: 'n1',
          child_id: 'c1',
          meeting_date: '2026-11-18',
          channel: 'telefon',
          summary: 'Özet',
          follow_up_date: null,
          follow_up_done_at: null,
          created_at: '2026-11-18T08:00:00Z',
          children: { first_name: 'Elif', last_name: 'Demir' },
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(b as unknown as ReturnType<typeof supabase.from>);

    const rows = await fetchGorusmeNotlari('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('guardian_meeting_notes');
    expect(b.select.mock.calls[0][0]).toContain('children(first_name,last_name)');
    expect(b.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(b.order).toHaveBeenNthCalledWith(1, 'meeting_date', { ascending: false });
    expect(rows).toEqual([
      {
        id: 'n1',
        childId: 'c1',
        childName: 'Elif Demir',
        meetingDate: '2026-11-18',
        channel: 'telefon',
        summary: 'Özet',
        followUpDate: null,
        followUpDoneAt: null,
        createdAt: '2026-11-18T08:00:00Z',
      },
    ]);
  });

  it('sorgu hatası fırlatılır', async () => {
    mockedFrom.mockReturnValue(builder({ data: null, error: { message: 'boom' } }) as unknown as ReturnType<typeof supabase.from>);
    await expect(fetchGorusmeNotlari('org-1')).rejects.toThrow('boom');
  });
});

describe('saveGorusmeNotu / deleteGorusmeNotu — RPC sözleşmesi', () => {
  it('yeni not: save_guardian_meeting_note p_org + p (id yok) ile çağrılır', async () => {
    mockedRpc.mockResolvedValue(rpcSonucu('yeni-id'));
    const id = await saveGorusmeNotu({
      organizationId: 'org-1',
      childId: 'c1',
      meetingDate: '2026-11-18',
      channel: 'whatsapp',
      summary: 'Özet',
      followUpDate: null,
      followUpDone: false,
    });
    expect(id).toBe('yeni-id');
    expect(mockedRpc).toHaveBeenCalledWith('save_guardian_meeting_note', {
      p_org: 'org-1',
      p: {
        child_id: 'c1',
        meeting_date: '2026-11-18',
        channel: 'whatsapp',
        summary: 'Özet',
        follow_up_date: null,
        follow_up_done: false,
      },
    });
  });

  it('güncelleme: p.id taşınır', async () => {
    mockedRpc.mockResolvedValue(rpcSonucu('n1'));
    await saveGorusmeNotu({
      organizationId: 'org-1',
      id: 'n1',
      childId: 'c1',
      meetingDate: '2026-11-18',
      channel: 'diger',
      summary: 'Özet',
      followUpDate: '2026-11-20',
      followUpDone: true,
    });
    const p = (mockedRpc.mock.calls[0][1] as { p: Record<string, unknown> }).p;
    expect(p.id).toBe('n1');
    expect(p.follow_up_date).toBe('2026-11-20');
    expect(p.follow_up_done).toBe(true);
  });

  it('RPC hatası kodu taşıyan Error olarak fırlatılır', async () => {
    mockedRpc.mockResolvedValue(rpcSonucu(null, { message: 'gecersiz_girdi' }));
    await expect(
      saveGorusmeNotu({
        organizationId: 'org-1',
        childId: 'c1',
        meetingDate: '2026-11-18',
        channel: 'telefon',
        summary: 'x',
        followUpDate: null,
        followUpDone: false,
      }),
    ).rejects.toThrow('gecersiz_girdi');
  });

  it('sil: delete_guardian_meeting_note p_org + p_id ile çağrılır', async () => {
    mockedRpc.mockResolvedValue(rpcSonucu(null));
    await deleteGorusmeNotu('org-1', 'n1');
    expect(mockedRpc).toHaveBeenCalledWith('delete_guardian_meeting_note', { p_org: 'org-1', p_id: 'n1' });
  });
});

describe('takipDurumu — pano sayacıyla aynı kural', () => {
  const temel: GorusmeNotuRow = {
    id: 'n1',
    childId: 'c1',
    childName: 'Elif Demir',
    meetingDate: '2026-11-10',
    channel: 'telefon',
    summary: 'Özet',
    followUpDate: null,
    followUpDoneAt: null,
    createdAt: '2026-11-10T08:00:00Z',
  };

  it('takip günü yoksa "yok"', () => {
    expect(takipDurumu(temel, '2026-11-18')).toBe('yok');
  });
  it('günü gelmiş ya da geçmiş, tamamlanmamış not "bekliyor"', () => {
    expect(takipDurumu({ ...temel, followUpDate: '2026-11-18' }, '2026-11-18')).toBe('bekliyor');
    expect(takipDurumu({ ...temel, followUpDate: '2026-11-01' }, '2026-11-18')).toBe('bekliyor');
  });
  it('ileri tarihli not "planli"', () => {
    expect(takipDurumu({ ...temel, followUpDate: '2026-11-19' }, '2026-11-18')).toBe('planli');
  });
  it('tamamlanmış not "tamamlandi"', () => {
    expect(takipDurumu({ ...temel, followUpDate: '2026-11-01', followUpDoneAt: '2026-11-02T10:00:00Z' }, '2026-11-18')).toBe(
      'tamamlandi',
    );
  });
});

describe('mapGorusmeError', () => {
  it('üç RPC kodu jargonsuz Türkçeye çevrilir, bilinmeyen genel iletiye düşer', () => {
    expect(mapGorusmeError(new Error('yetkisiz'))).toBe(GORUSME_METIN.hatalar.yetkisiz);
    expect(mapGorusmeError(new Error('gecersiz_girdi'))).toBe(GORUSME_METIN.hatalar.gecersiz_girdi);
    expect(mapGorusmeError(new Error('bulunamadi'))).toBe(GORUSME_METIN.hatalar.bulunamadi);
    expect(mapGorusmeError(new Error('başka'))).toBe(GORUSME_METIN.hatalar.bilinmeyen);
  });
});
