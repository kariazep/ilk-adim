// apps/web/tests/features/attendance-alerts-api.test.ts
// G24 Faz 3 Görev 3b — features/attendance-alerts/{api.ts,messages.ts} birim
// testleri. Kalıp: tests/features/bulletins-api.test.ts dosya başı (self-döndüren `makeBuilder`
// query builder + `functionsHttpError` + mock kalıbı).
//
// ⚠ Sunucuya GERÇEK istek atan HİÇBİR test YOKTUR — `manage-attendance-
// alerts` Edge Function'ı Deno'dur, vitest'te (Node/jsdom) HİÇ ÇALIŞTIRILMAZ.
// Bu dosya YALNIZ istemci sarmalayıcısını (`supabase.functions.invoke`)
// mock'lar; EF'in kendi mantığı (PDF üretimi) burada test
// EDİLMEZ (EF'in kendi otomatik testi YOKTUR — kart §5 notu).
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
    functions: { invoke: vi.fn() },
  },
}));

import { supabase } from '../../src/lib/supabase';
import {
  attendanceAlertKeys,
  fetchAttendanceAlerts,
  fetchAttendanceAlertDetaylari,
  fetchChildAlerts,
  fetchDevamsizlikSayisi,
  fetchAlertRules,
  fetchAlertTemplates,
  cancelAttendanceAlert,
  saveAlertRules,
  saveAlertTemplate,
  generateAlertLetter,
  signAlertLetterUrl,
} from '../../src/features/attendance-alerts/api';
import { ATTENDANCE_ALERT_METIN, mapAttendanceAlertError } from '../../src/features/attendance-alerts/messages';

const mockedFrom = vi.mocked(supabase.from);
const mockedRpc = vi.mocked(supabase.rpc);
const mockedInvoke = vi.mocked(supabase.functions.invoke);

function functionsHttpError(body: Record<string, unknown>): unknown {
  return {
    name: 'FunctionsHttpError',
    message: 'Edge Function returned a non-2xx status code',
    context: { json: vi.fn().mockResolvedValue(body) } as unknown as Response,
  };
}

// bulletins-api.test.ts'teki `makeBuilder` İLE AYNI kendini döndüren query builder kalıbı.
// Görev 5 — `in` eklendi (fetchAttendanceAlertDetaylari'nin `.in('durum',…)`
// çağrısı için); mevcut testler ETKİLENMEZ (hiçbiri `.in()` ÇAĞIRMAZ).
interface QueryBuilder {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  in: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
  then: (resolve: (v: Record<string, unknown>) => unknown, reject?: (e: unknown) => unknown) => unknown;
}

const CHAIN_METHODS = ['select', 'eq', 'in', 'order'] as const;

function makeBuilder(result: Record<string, unknown>): QueryBuilder {
  const builder = {
    select: vi.fn(),
    eq: vi.fn(),
    in: vi.fn(),
    order: vi.fn(),
    then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  } satisfies QueryBuilder;
  for (const key of CHAIN_METHODS) {
    builder[key].mockReturnValue(builder);
  }
  return builder;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('attendanceAlertKeys', () => {
  it('list/rules/templates anahtarları beklenen şekli üretir', () => {
    expect(attendanceAlertKeys.list('org-1')).toEqual(['org', 'org-1', 'attendance-alerts']);
    expect(attendanceAlertKeys.list('org-1', 'hata')).toEqual(['org', 'org-1', 'attendance-alerts', 'hata']);
    expect(attendanceAlertKeys.rules('org-1')).toEqual(['org', 'org-1', 'attendance-alert-rules']);
    expect(attendanceAlertKeys.templates('org-1')).toEqual(['org', 'org-1', 'attendance-alert-templates']);
  });

  // Görev 5 — detay/child/sayim anahtarları. `sayim` KASITLI OLARAK orgId
  // TAŞIMAZ (kart §3.1 madde 4 — devamsizlik_sayisi RPC'si organization_id
  // ALMAZ).
  it('detay/child/sayim anahtarları beklenen şekli üretir', () => {
    expect(attendanceAlertKeys.detay('org-1', ['bekliyor'])).toEqual(['org', 'org-1', 'attendance-alerts', 'detay', 'bekliyor']);
    expect(attendanceAlertKeys.detay('org-1', ['hata', 'iptal'])).toEqual([
      'org',
      'org-1',
      'attendance-alerts',
      'detay',
      'hata',
      'iptal',
    ]);
    expect(attendanceAlertKeys.child('org-1', 'child-1')).toEqual(['org', 'org-1', 'attendance-alerts', 'child', 'child-1']);
    expect(attendanceAlertKeys.sayim('child-1')).toEqual(['attendance-alerts', 'sayim', 'child-1']);
  });
});

describe('fetchAttendanceAlerts / fetchAlertRules / fetchAlertTemplates', () => {
  it('fetchAttendanceAlerts — organization_id filtreli, created_at desc; camelCase eşlenir; durum verilmezse eq(durum,…) ÇAĞRILMAZ', async () => {
    const HAM_SATIR = {
      id: 'a-1',
      organization_id: 'org-1',
      child_id: 'child-1',
      rule_id: 'rule-1',
      donem: '2026-2027',
      tetiklenme_tarihi: '2026-08-10',
      devamsizlik_gun_sayisi: 5,
      alici_guardian_id: 'g-1',
      kanal: 'resmi_yazi',
      durum: 'bekliyor',
      gonderim_tarihi: null,
      hata_mesaji: null,
      belge_path: null,
      iptal_notu: null,
      created_at: '2026-08-10T08:00:00.000Z',
    };
    const builder = makeBuilder({ data: [HAM_SATIR], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchAttendanceAlerts('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('attendance_alerts');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).not.toHaveBeenCalledWith('durum', expect.anything());
    expect(builder.order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(result).toEqual([
      {
        id: 'a-1',
        organizationId: 'org-1',
        childId: 'child-1',
        ruleId: 'rule-1',
        donem: '2026-2027',
        tetiklenmeTarihi: '2026-08-10',
        devamsizlikGunSayisi: 5,
        aliciGuardianId: 'g-1',
        kanal: 'resmi_yazi',
        durum: 'bekliyor',
        gonderimTarihi: null,
        hataMesaji: null,
        belgePath: null,
        iptalNotu: null,
        createdAt: '2026-08-10T08:00:00.000Z',
      },
    ]);
  });

  it('fetchAttendanceAlerts — durum verilirse eq(durum,…) ÇAĞRILIR', async () => {
    const builder = makeBuilder({ data: [], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);
    await fetchAttendanceAlerts('org-1', 'hata');
    expect(builder.eq).toHaveBeenCalledWith('durum', 'hata');
  });

  it('fetchAttendanceAlerts hata durumunda Error(error.message) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);
    await expect(fetchAttendanceAlerts('org-1')).rejects.toThrow('boom');
  });

  it('fetchAlertRules — organization_id filtreli, created_at asc; camelCase eşlenir (sablon_tip DAHİL)', async () => {
    const HAM_SATIR = {
      id: 'r-1',
      organization_id: 'org-1',
      location_id: null,
      esik_gun_sayisi: 5,
      sayim_tipi: 'ardisik',
      bildirim_tipi: 'resmi_yazi',
      sablon_id: 'tpl-1',
      sablon_tip: 'resmi_yazi',
      aktif: true,
      created_at: '2026-08-10T08:00:00.000Z',
      updated_at: '2026-08-10T08:00:00.000Z',
    };
    const builder = makeBuilder({ data: [HAM_SATIR], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchAlertRules('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('attendance_alert_rules');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.order).toHaveBeenCalledWith('created_at', { ascending: true });
    expect(result).toEqual([
      {
        id: 'r-1',
        organizationId: 'org-1',
        locationId: null,
        esikGunSayisi: 5,
        sayimTipi: 'ardisik',
        bildirimTipi: 'resmi_yazi',
        sablonId: 'tpl-1',
        sablonTip: 'resmi_yazi',
        aktif: true,
        createdAt: '2026-08-10T08:00:00.000Z',
        updatedAt: '2026-08-10T08:00:00.000Z',
      },
    ]);
  });

  it('fetchAlertTemplates — organization_id filtreli, tip asc; camelCase eşlenir', async () => {
    const HAM_SATIR = {
      id: 't-1',
      organization_id: 'org-1',
      tip: 'resmi_yazi',
      icerik: 'metin',
      created_at: '2026-08-10T08:00:00.000Z',
      updated_at: '2026-08-10T08:00:00.000Z',
    };
    const builder = makeBuilder({ data: [HAM_SATIR], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchAlertTemplates('org-1');

    expect(mockedFrom).toHaveBeenCalledWith('attendance_alert_templates');
    expect(builder.order).toHaveBeenCalledWith('tip', { ascending: true });
    expect(result).toEqual([
      {
        id: 't-1',
        organizationId: 'org-1',
        tip: 'resmi_yazi',
        icerik: 'metin',
        createdAt: '2026-08-10T08:00:00.000Z',
        updatedAt: '2026-08-10T08:00:00.000Z',
      },
    ]);
  });
});

describe('Görev 5 — fetchAttendanceAlertDetaylari / fetchChildAlerts / fetchDevamsizlikSayisi', () => {
  function ham_detay_satir(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
      id: 'a-1',
      organization_id: 'org-1',
      child_id: 'child-1',
      rule_id: 'rule-1',
      donem: '2026-2027',
      tetiklenme_tarihi: '2026-08-10',
      devamsizlik_gun_sayisi: 5,
      alici_guardian_id: 'g-1',
      kanal: 'resmi_yazi',
      durum: 'bekliyor',
      gonderim_tarihi: null,
      hata_mesaji: null,
      belge_path: null,
      iptal_notu: null,
      created_at: '2026-08-10T08:00:00.000Z',
      // Ö3-3 (Oturum 3 Opus) — `classes`/`locations` embed'leri EKLENDİ
      // (children iki FK'yı — class_id + location_id — doğrudan taşır).
      children: {
        first_name: 'Zeynep',
        last_name: 'Aydın',
        class_id: 'class-1',
        classes: { name: 'Kelebekler Sınıfı' },
        location_id: 'loc-1',
        locations: { name: 'Merkez Kampüs' },
      },
      attendance_alert_rules: { esik_gun_sayisi: 5, sayim_tipi: 'toplam', bildirim_tipi: 'resmi_yazi', location_id: null },
      guardians: { full_name: 'Fatma Aydın', phone: '5551112233' },
      ...overrides,
    };
  }

  it('fetchAttendanceAlertDetaylari — embed alanlarını doğru eşliyor (Ö3-3: sinifAdi/kampusAdi DAHİL), in(durum,…) çağrılıyor', async () => {
    const builder = makeBuilder({ data: [ham_detay_satir()], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchAttendanceAlertDetaylari('org-1', ['bekliyor', 'hata']);

    expect(mockedFrom).toHaveBeenCalledWith('attendance_alerts');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.in).toHaveBeenCalledWith('durum', ['bekliyor', 'hata']);
    // Ö3-3 — embed metni ATTENDANCE_ALERT_DETAY_SELECT'in classes(name)/
    // locations(name) EKLEDİĞİNİ doğrudan kanıtlar (select string sabiti).
    // G94 — aynı iddia artık PostgREST ilişki İPUCUYLA (`!kisit_adi`) SIKILAŞTI:
    // `children` FK'sı ikişer olduğundan (basit + org izolasyonlu bileşik)
    // ipucusuz embed HTTP 300 (PGRST201) verir; asıl bekçi aşağıdaki G94 it'i.
    expect(builder.select).toHaveBeenCalledWith(
      expect.stringContaining(
        'children!attendance_alerts_child_id_fkey(first_name,last_name,class_id,classes(name),location_id,locations(name))',
      ),
    );
    expect(result).toEqual([
      expect.objectContaining({
        id: 'a-1',
        cocukAdi: 'Zeynep',
        cocukSoyadi: 'Aydın',
        kuralEsik: 5,
        kuralSayimTipi: 'toplam',
        kuralKanal: 'resmi_yazi',
        kuralLocationId: null,
        aliciAdi: 'Fatma Aydın',
        sinifAdi: 'Kelebekler Sınıfı',
        kampusAdi: 'Merkez Kampüs',
      }),
    ]);
  });

  it('fetchAttendanceAlertDetaylari — ilişki null iken ÇÖKMÜYOR, savunmacı yedek değerler döner (sinifAdi/kampusAdi DAHİL)', async () => {
    const satir = ham_detay_satir({ children: null, attendance_alert_rules: null, guardians: null });
    const builder = makeBuilder({ data: [satir], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchAttendanceAlertDetaylari('org-1', ['bekliyor']);

    expect(result).toEqual([
      expect.objectContaining({
        cocukAdi: '',
        cocukSoyadi: '',
        kuralEsik: 0,
        kuralSayimTipi: 'toplam',
        kuralKanal: 'resmi_yazi', // kuralın kendisi null iken alert.kanal'a düşer.
        kuralLocationId: null,
        aliciAdi: null,
        sinifAdi: null,
        kampusAdi: null,
      }),
    ]);
  });

  // Ö3-3 — çocuk BULUNUR ama sınıf/kampüs atanmamışsa (classes/locations null,
  // children'in kendisi null DEĞİL) savunmacı yedek değer AYNI şekilde çalışır.
  it('fetchAttendanceAlertDetaylari — çocuk var AMA sınıf/kampüs atanmamışsa (classes/locations null) sinifAdi/kampusAdi null döner', async () => {
    const satir = ham_detay_satir({
      children: { first_name: 'Ali', last_name: 'Veli', class_id: null, classes: null, location_id: null, locations: null },
    });
    const builder = makeBuilder({ data: [satir], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchAttendanceAlertDetaylari('org-1', ['bekliyor']);

    expect(result).toEqual([
      expect.objectContaining({ cocukAdi: 'Ali', cocukSoyadi: 'Veli', sinifAdi: null, kampusAdi: null }),
    ]);
  });

  it('fetchChildAlerts — organization_id + child_id filtreli, created_at desc', async () => {
    const builder = makeBuilder({ data: [ham_detay_satir()], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await fetchChildAlerts('org-1', 'child-1');

    expect(mockedFrom).toHaveBeenCalledWith('attendance_alerts');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('child_id', 'child-1');
    expect(builder.order).toHaveBeenCalledWith('created_at', { ascending: false });
  });

  // G94 ipucu bekçisi — kök neden: `attendance_alerts` → `children` VE →
  // `attendance_alert_rules` için ikişer FK var (basit + org izolasyonu için
  // BİLİNÇLİ bileşik, 20260816100000_g24_uyari_sema.sql). İpucusuz embed'de
  // PostgREST hangi FK'nın izleneceğini seçemediği için HTTP 300 (PGRST201)
  // döner — üretimde `fetchAttendanceAlertDetaylari`/`fetchChildAlerts` bu
  // yüzden hata fırlatır, ekranda 'Uyarılar yüklenemedi' görünür. İkisi de
  // AYNI ATTENDANCE_ALERT_DETAY_SELECT sabitini paylaştığından burada
  // BİRLİKTE doğrulanır (emsal: features/data-export/paketler.ts'teki `YOKLAMA_ATTENDANCE_ALERTS` select'i).
  it.each<[string, () => Promise<unknown>]>([
    ['fetchAttendanceAlertDetaylari', () => fetchAttendanceAlertDetaylari('org-1', ['bekliyor'])],
    ['fetchChildAlerts', () => fetchChildAlerts('org-1', 'child-1')],
  ])('%s — select PostgREST ipucu TAŞIR (children!.../attendance_alert_rules!...), ipucusuz children(/attendance_alert_rules( YOK', async (_ad, cagir) => {
    const builder = makeBuilder({ data: [ham_detay_satir()], error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await cagir();

    const selectArg = builder.select.mock.calls[0]?.[0] as string;
    expect(selectArg).toContain('children!attendance_alerts_child_id_fkey(');
    expect(selectArg).toContain('attendance_alert_rules!attendance_alerts_rule_id_fkey(');
    expect(selectArg).not.toMatch(/(^|,)children\(/);
    expect(selectArg).not.toMatch(/(^|,)attendance_alert_rules\(/);
    expect(selectArg).toContain('guardians(full_name,phone)');
  });

  // Ö-1 bekçisi — veli yüzeyinde (devamsizlik-karti.tsx) ve öğrenci
  // detayında (children/detail.tsx) BU fonksiyon YALNIZ `'toplam'` ile
  // çağrılır; `'ardisik'` dalı çağıranın RLS görünürlüğüne duyarlıdır.
  it("fetchDevamsizlikSayisi — devamsizlik_sayisi RPC'si p_tip:'toplam', p_bugun:null ile çağrılır", async () => {
    mockedRpc.mockResolvedValue({ data: 3, error: null } as never);
    const result = await fetchDevamsizlikSayisi('child-1');
    expect(mockedRpc).toHaveBeenCalledWith('devamsizlik_sayisi', { p_child: 'child-1', p_tip: 'toplam', p_bugun: null });
    expect(result).toBe(3);
  });

  it('fetchDevamsizlikSayisi hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'boom' } } as never);
    await expect(fetchDevamsizlikSayisi('child-1')).rejects.toThrow('boom');
  });
});

describe('cancelAttendanceAlert / saveAlertRules / saveAlertTemplate — RPC çağrı imzası + hata iletimi', () => {
  it('cancelAttendanceAlert doğru RPC adı + parametre ile çağrılır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    const input = { organizationId: 'org-1', alertId: 'alert-1', iptalNotu: 'Veli bilgilendirildi.' };
    await cancelAttendanceAlert(input);
    expect(mockedRpc).toHaveBeenCalledWith('cancel_attendance_alert', { p: input });
  });

  it('cancelAttendanceAlert hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'boom' } } as never);
    await expect(
      cancelAttendanceAlert({ organizationId: 'org-1', alertId: 'alert-1', iptalNotu: 'not' }),
    ).rejects.toThrow('boom');
  });

  it('saveAlertRules doğru RPC adı + parametre ile çağrılır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    const input = { organizationId: 'org-1', rules: [] } as never;
    await saveAlertRules(input);
    expect(mockedRpc).toHaveBeenCalledWith('save_alert_rules', { p: input });
  });

  it('saveAlertRules hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'boom' } } as never);
    await expect(saveAlertRules({ organizationId: 'org-1', rules: [] } as never)).rejects.toThrow('boom');
  });

  it('saveAlertTemplate doğru RPC adı + parametre ile çağrılır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    const input = { organizationId: 'org-1', tip: 'resmi_yazi', icerik: 'metin' } as never;
    await saveAlertTemplate(input);
    expect(mockedRpc).toHaveBeenCalledWith('save_alert_template', { p: input });
  });

  it('saveAlertTemplate hata durumunda Error(error.message) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'boom' } } as never);
    await expect(
      saveAlertTemplate({ organizationId: 'org-1', tip: 'resmi_yazi', icerik: 'metin' } as never),
    ).rejects.toThrow('boom');
  });
});

describe('generateAlertLetter / signAlertLetterUrl — başarı dalı (doğru action/gövde)', () => {
  it('generateAlertLetter doğru action/gövde ile invoke edilir, path döner', async () => {
    mockedInvoke.mockResolvedValue({ data: { path: 'org-1/devamsizlik-yazilari/alert-1.pdf' }, error: null } as never);
    const result = await generateAlertLetter('org-1', 'alert-1');
    expect(mockedInvoke).toHaveBeenCalledWith('manage-attendance-alerts', {
      body: { action: 'generate-letter', organization_id: 'org-1', alert_id: 'alert-1' },
    });
    expect(result).toBe('org-1/devamsizlik-yazilari/alert-1.pdf');
  });

  it('signAlertLetterUrl doğru action/gövde ile invoke edilir, url döner', async () => {
    mockedInvoke.mockResolvedValue({ data: { url: 'https://signed/1' }, error: null } as never);
    const result = await signAlertLetterUrl('org-1', 'alert-1');
    expect(mockedInvoke).toHaveBeenCalledWith('manage-attendance-alerts', {
      body: { action: 'sign-letter-url', organization_id: 'org-1', alert_id: 'alert-1' },
    });
    expect(result).toBe('https://signed/1');
  });
});

describe('EF hata dalları — mapAttendanceAlertError kapalı kod → Türkçe cümle', () => {
  const kodlar: [string, string][] = [
    ['yetkisiz', ATTENDANCE_ALERT_METIN.hatalar.yetkisiz],
    ['gecersiz_durum', ATTENDANCE_ALERT_METIN.hatalar.gecersiz_durum],
  ];

  it.each(kodlar)('%s → doğru Türkçe cümle (generateAlertLetter üzerinden)', async (kod, beklenenMetin) => {
    mockedInvoke.mockResolvedValueOnce({ data: null, error: functionsHttpError({ error: kod }) } as never);
    let hata: unknown;
    try {
      await generateAlertLetter('org-1', 'alert-1');
    } catch (e) {
      hata = e;
    }
    expect(mapAttendanceAlertError(hata)).toBe(beklenenMetin);
  });

  it('gövdesiz/parse edilemeyen hata → bilinmeyen', async () => {
    mockedInvoke.mockResolvedValueOnce({
      data: null,
      error: { name: 'FunctionsHttpError', message: 'boom', context: undefined },
    } as never);
    let hata: unknown;
    try {
      await generateAlertLetter('org-1', 'alert-1');
    } catch (e) {
      hata = e;
    }
    expect(mapAttendanceAlertError(hata)).toBe(ATTENDANCE_ALERT_METIN.hatalar.bilinmeyen);
  });

  it('generateAlertLetter/signAlertLetterUrl için de AYNI edgeErrorCode yolu çalışır', async () => {
    mockedInvoke.mockResolvedValueOnce({ data: null, error: functionsHttpError({ error: 'bulunamadi' }) } as never);
    await expect(signAlertLetterUrl('org-1', 'alert-1')).rejects.toThrow('bulunamadi');
  });
});
