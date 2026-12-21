// Sahne sayfasının veri katmanı (Y7-4 kartı A1 / A2): iki okuma işlevi kuranın kimliğiyle, oturumlu paylaşılan
// istemci üzerinden çağrılır. Ayrı adres, ayrı belirteç ve sunucu programı çağrısı yoktur.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc, invoke } = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn() }));
vi.mock('../../../src/lib/supabase', () => ({ supabase: { rpc, functions: { invoke } } }));

import { fetchKuraPublicPayload, fetchKuraStatus } from '../../../src/features/lottery/sahne/api';

const KIMLIK = '11111111-2222-4333-8444-555555555555';
const TASLAK = { status: 'draft', server_now: '2026-12-14T09:00:00Z', lock_no: 1, unlock_count: 1, event_count: 2 };
const fetchTaklidi = vi.fn<typeof fetch>();

beforeEach(() => {
  rpc.mockReset();
  invoke.mockReset();
  fetchTaklidi.mockReset();
  vi.stubGlobal('fetch', fetchTaklidi);
});

afterEach(() => {
  // Her testte: ne sunucu programı ne de çıplak ağ isteği kullanılır.
  expect(invoke).not.toHaveBeenCalled();
  expect(fetchTaklidi).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

describe('fetchKuraStatus', () => {
  it('lottery_sahne_durum işlevini kuranın kimliğiyle çağırır; taslak yanıtını eşler', async () => {
    rpc.mockResolvedValue({ data: TASLAK, error: null });
    const durum = await fetchKuraStatus(KIMLIK);

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('lottery_sahne_durum', { p_lottery_id: KIMLIK });
    expect(durum).toEqual({ status: 'draft', lockNo: 1, unlockCount: 1, eventCount: 2, serverNow: TASLAK.server_now });
  });

  it('kilitli kuranın tam alan kümesini eşler', async () => {
    rpc.mockResolvedValue({
      data: {
        status: 'locked',
        ceremony_stage: 'bekliyor',
        ceremony_at: '2026-12-20T09:00:00Z',
        server_now: '2026-12-14T09:00:00Z',
        drawn_at: null,
        approved_at: null,
        lock_no: 2,
        unlock_count: 1,
        event_count: 4,
        public_until: null,
      },
      error: null,
    });

    expect(await fetchKuraStatus(KIMLIK)).toEqual({
      status: 'locked',
      ceremonyStage: 'bekliyor',
      ceremonyAt: '2026-12-20T09:00:00Z',
      serverNow: '2026-12-14T09:00:00Z',
      drawnAt: null,
      approvedAt: null,
      lockNo: 2,
      unlockCount: 1,
      eventCount: 4,
      publicUntil: null,
    });
  });

  it.each(['kura_bulunamadi', 'yetkisiz'])('%s hatası adıyla fırlatılır', async (ad) => {
    rpc.mockResolvedValue({ data: null, error: { message: ad } });
    await expect(fetchKuraStatus(KIMLIK)).rejects.toThrow(ad);
  });
});

describe('fetchKuraPublicPayload', () => {
  it('lottery_sahne_yuk işlevini kuranın kimliğiyle çağırır; iç payload ham alan adlarıyla kalır', async () => {
    const icPayload = { rules: { version: 2 }, rules_hash: 'a', groups: [], entries: [], requests: [] };
    rpc.mockResolvedValue({
      data: {
        title: 'Kura',
        period: '2027-2028',
        status: 'locked',
        ceremony_stage: 'bekliyor',
        ceremony_at: null,
        locked_at: '2026-12-14T09:00:00Z',
        drawn_at: null,
        approved_at: null,
        lock_no: 1,
        unlock_count: 0,
        rules_hash: 'a',
        payload_hash: 'b',
        seed_hash: 'c',
        beacon_chain: 'quicknet',
        beacon_round: 7,
        public_until: null,
        commission_members: null,
        payload: icPayload,
        entries: [{ candidate_no: 3, group: 'g1' }],
        events: [{ seq: 1, kind: 'locked', payload: {}, created_at: '2026-12-14T09:00:00Z' }],
      },
      error: null,
    });
    const yuk = await fetchKuraPublicPayload(KIMLIK);

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('lottery_sahne_yuk', { p_lottery_id: KIMLIK });
    if (yuk.engine === 'v1') throw new Error('yeni biçim beklenirdi');
    expect(yuk.payload).toBe(icPayload);
    expect(yuk.entries).toEqual([{ candidateNo: 3, group: 'g1', initials: undefined }]);
    expect(yuk.events).toEqual([{ seq: 1, kind: 'locked', payload: {}, createdAt: '2026-12-14T09:00:00Z' }]);
  });

  it('eski biçim (v1) yanıtı kendi gövdesiyle eşlenir', async () => {
    rpc.mockResolvedValue({
      data: {
        engine: 'v1',
        okul_adi: 'Okul',
        kura_basligi: 'Kura',
        donem: '2025-2026',
        kontenjan: 10,
        yedek_sayisi: 2,
        payload_hash: null,
        seed_hash: 'a',
        seed: 'b',
        result_hash: 'c',
        locked_at: null,
        drawn_at: null,
        status: 'approved',
      },
      error: null,
    });
    expect(await fetchKuraPublicPayload(KIMLIK)).toMatchObject({ engine: 'v1', okulAdi: 'Okul', yedekSayisi: 2 });
  });

  it('kura_bulunamadi hatası adıyla fırlatılır', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'kura_bulunamadi' } });
    await expect(fetchKuraPublicPayload(KIMLIK)).rejects.toThrow('kura_bulunamadi');
  });
});
