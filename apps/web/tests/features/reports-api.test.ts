// apps/web/tests/features/reports-api.test.ts
// features/reports/api.ts + messages.ts birim testleri (Aşama 10 Görev 5).
// Kalıp: attendance-api.test.ts (supabase mock kalıbı, resetAllMocks,
// SABİT-DERİNLİKLİ from-zinciri: her adım yeni bir plain-object döner,
// mockedFrom.mockImplementation(table=>...) ile birden fazla tablo ayırt
// edilir).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({
  supabase: { from: vi.fn(), rpc: vi.fn(), storage: { from: vi.fn() } },
}));

import { supabase } from '../../src/lib/supabase';
import {
  reportKeys,
  fetchReportSheet,
  saveDailyReports,
  fetchChildReport,
  fetchChildReportList,
  uploadReportPhoto,
  getReportPhotoUrl,
  REPORT_PHOTO_MAX_BYTES,
  REPORT_PHOTO_TYPES,
} from '../../src/features/reports/api';
import { REPORTS_METIN, mapReportError } from '../../src/features/reports/messages';
import type { SaveDailyReportsInput } from '@shared/reports';

const mockedFrom = vi.mocked(supabase.from);
const mockedRpc = vi.mocked(supabase.rpc);
const mockedStorageFrom = vi.mocked(supabase.storage.from);

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  // vi.setSystemTime'ın sonraki testlere SIZMAMASI için (attendance-api.test.ts
  // İLE AYNI temizlik).
  vi.useRealTimers();
});

describe('reportKeys', () => {
  it('sheet/childReport/childList query key şekilleri', () => {
    expect(reportKeys.sheet('org-1', 'class-1', '2026-07-29')).toEqual([
      'org',
      'org-1',
      'reports',
      'sheet',
      'class-1',
      '2026-07-29',
    ]);
    expect(reportKeys.childReport('org-1', 'child-1', '2026-07-29')).toEqual([
      'org',
      'org-1',
      'reports',
      'child',
      'child-1',
      '2026-07-29',
    ]);
    expect(reportKeys.childList('org-1', 'child-1')).toEqual([
      'org',
      'org-1',
      'reports',
      'child-list',
      'child-1',
    ]);
  });
});

describe('fetchReportSheet', () => {
  it('İKİ sorgu: children (org+class+deleted_at+status in) + daily_reports (org+date+child_id in), istemci birleşimi — raporsuz çocuk hasReport:false + boş alanlar; nap_start/nap_end "HH:MM:SS" → "HH:MM"', async () => {
    const childrenOrder = vi.fn().mockResolvedValue({
      data: [
        { id: 'child-1', first_name: 'Elif', last_name: 'Demir' },
        { id: 'child-2', first_name: 'Can', last_name: 'Yılmaz' },
      ],
      error: null,
    });
    const childrenIn = vi.fn(() => ({ order: childrenOrder }));
    const childrenIs = vi.fn(() => ({ in: childrenIn }));
    const childrenEq2 = vi.fn(() => ({ is: childrenIs }));
    const childrenEq1 = vi.fn(() => ({ eq: childrenEq2 }));
    const childrenSelect = vi.fn(() => ({ eq: childrenEq1 }));

    const reportsIn = vi.fn().mockResolvedValue({
      data: [
        {
          child_id: 'child-1',
          mood: 'happy',
          meals: { breakfast: 'all', lunch: 'some' },
          nap_start: '13:00:00',
          nap_end: '14:30:00',
          toilet: { count: 2, notes: 'Normal' },
          activities: 'Blok oyunu',
          teacher_note: 'Güzel bir gündü',
          photo_urls: ['org-1/child-1/foto1.jpg'],
          published_at: '2026-07-29T10:00:00.000Z',
        },
      ],
      error: null,
    });
    const reportsEq2 = vi.fn(() => ({ in: reportsIn }));
    const reportsEq1 = vi.fn(() => ({ eq: reportsEq2 }));
    const reportsSelect = vi.fn(() => ({ eq: reportsEq1 }));

    mockedFrom.mockImplementation((table: string) => {
      if (table === 'children') return { select: childrenSelect } as unknown as ReturnType<typeof supabase.from>;
      if (table === 'daily_reports')
        return { select: reportsSelect } as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    const result = await fetchReportSheet('org-1', 'class-1', '2026-07-29');

    expect(mockedFrom).toHaveBeenCalledWith('children');
    expect(childrenSelect).toHaveBeenCalledWith('id,first_name,last_name');
    expect(childrenEq1).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(childrenEq2).toHaveBeenCalledWith('class_id', 'class-1');
    expect(childrenIs).toHaveBeenCalledWith('deleted_at', null);
    expect(childrenIn).toHaveBeenCalledWith('status', ['active', 'on_leave']);
    expect(childrenOrder).toHaveBeenCalledWith('first_name');

    expect(mockedFrom).toHaveBeenCalledWith('daily_reports');
    expect(reportsSelect).toHaveBeenCalledWith(
      'child_id,mood,meals,nap_start,nap_end,toilet,activities,teacher_note,photo_urls,published_at',
    );
    expect(reportsEq1).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(reportsEq2).toHaveBeenCalledWith('date', '2026-07-29');
    expect(reportsIn).toHaveBeenCalledWith('child_id', ['child-1', 'child-2']);

    expect(result).toEqual([
      {
        childId: 'child-1',
        firstName: 'Elif',
        lastName: 'Demir',
        mood: 'happy',
        meals: { breakfast: 'all', lunch: 'some' },
        napStart: '13:00',
        napEnd: '14:30',
        toiletCount: 2,
        toiletNotes: 'Normal',
        activities: 'Blok oyunu',
        teacherNote: 'Güzel bir gündü',
        photoUrls: ['org-1/child-1/foto1.jpg'],
        publishedAt: '2026-07-29T10:00:00.000Z',
        hasReport: true,
      },
      {
        childId: 'child-2',
        firstName: 'Can',
        lastName: 'Yılmaz',
        mood: null,
        meals: {},
        napStart: null,
        napEnd: null,
        toiletCount: null,
        toiletNotes: null,
        activities: null,
        teacherNote: null,
        photoUrls: [],
        publishedAt: null,
        hasReport: false,
      },
    ]);
  });

  it('sınıfta çocuk yoksa daily_reports sorgusu ATLANIR, [] döner', async () => {
    const childrenOrder = vi.fn().mockResolvedValue({ data: [], error: null });
    const childrenIn = vi.fn(() => ({ order: childrenOrder }));
    const childrenIs = vi.fn(() => ({ in: childrenIn }));
    const childrenEq2 = vi.fn(() => ({ is: childrenIs }));
    const childrenEq1 = vi.fn(() => ({ eq: childrenEq2 }));
    const childrenSelect = vi.fn(() => ({ eq: childrenEq1 }));

    mockedFrom.mockImplementation((table: string) => {
      if (table === 'children') return { select: childrenSelect } as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    const result = await fetchReportSheet('org-1', 'class-1', '2026-07-29');

    expect(result).toEqual([]);
    expect(mockedFrom).not.toHaveBeenCalledWith('daily_reports');
  });

  it('children sorgusu hata verirse Error(error.message) fırlatır, daily_reports sorgusu ATILMAZ', async () => {
    const childrenOrder = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom-children' } });
    const childrenIn = vi.fn(() => ({ order: childrenOrder }));
    const childrenIs = vi.fn(() => ({ in: childrenIn }));
    const childrenEq2 = vi.fn(() => ({ is: childrenIs }));
    const childrenEq1 = vi.fn(() => ({ eq: childrenEq2 }));
    const childrenSelect = vi.fn(() => ({ eq: childrenEq1 }));

    mockedFrom.mockImplementation((table: string) => {
      if (table === 'children') return { select: childrenSelect } as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    await expect(fetchReportSheet('org-1', 'class-1', '2026-07-29')).rejects.toThrow('boom-children');
    expect(mockedFrom).not.toHaveBeenCalledWith('daily_reports');
  });

  it('daily_reports sorgusu hata verirse Error(error.message) fırlatır', async () => {
    const childrenOrder = vi.fn().mockResolvedValue({
      data: [{ id: 'child-1', first_name: 'Elif', last_name: 'Demir' }],
      error: null,
    });
    const childrenIn = vi.fn(() => ({ order: childrenOrder }));
    const childrenIs = vi.fn(() => ({ in: childrenIn }));
    const childrenEq2 = vi.fn(() => ({ is: childrenIs }));
    const childrenEq1 = vi.fn(() => ({ eq: childrenEq2 }));
    const childrenSelect = vi.fn(() => ({ eq: childrenEq1 }));

    const reportsIn = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom-reports' } });
    const reportsEq2 = vi.fn(() => ({ in: reportsIn }));
    const reportsEq1 = vi.fn(() => ({ eq: reportsEq2 }));
    const reportsSelect = vi.fn(() => ({ eq: reportsEq1 }));

    mockedFrom.mockImplementation((table: string) => {
      if (table === 'children') return { select: childrenSelect } as unknown as ReturnType<typeof supabase.from>;
      if (table === 'daily_reports')
        return { select: reportsSelect } as unknown as ReturnType<typeof supabase.from>;
      throw new Error(`beklenmeyen tablo: ${table}`);
    });

    await expect(fetchReportSheet('org-1', 'class-1', '2026-07-29')).rejects.toThrow('boom-reports');
  });
});

const FULL_SAVE_INPUT: SaveDailyReportsInput = {
  organizationId: 'org-1',
  classId: 'class-1',
  date: '2026-07-29',
  entries: [
    {
      childId: 'child-1',
      mood: 'happy',
      meals: { breakfast: 'all', lunch: 'some', snack: 'none' },
      napStart: '13:00',
      napEnd: '14:30',
      toiletCount: 2,
      toiletNotes: 'Normal',
      activities: 'Blok oyunu',
      teacherNote: 'Güzel bir gündü',
      photoUrls: ['org-1/child-1/foto1.jpg'],
      publish: true,
    },
    {
      childId: 'child-2',
      mood: null,
      meals: {},
      napStart: null,
      napEnd: null,
      toiletCount: null,
      toiletNotes: null,
      activities: null,
      teacherNote: null,
      photoUrls: [],
      publish: false,
    },
  ],
};

describe('saveDailyReports', () => {
  it('rpc payload TAM-OBJE snake_case kilidi (organization_id/class_id/date/entries[child_id,mood,meals,nap_start,nap_end,toilet{count,notes},activities,teacher_note,photo_urls,publish]); publish alanı geçer; dönüş data as number', async () => {
    mockedRpc.mockResolvedValue({ data: 2, error: null } as never);

    const result = await saveDailyReports(FULL_SAVE_INPUT);

    expect(mockedRpc).toHaveBeenCalledWith('save_daily_reports', {
      p: {
        organization_id: 'org-1',
        class_id: 'class-1',
        date: '2026-07-29',
        entries: [
          {
            child_id: 'child-1',
            mood: 'happy',
            meals: { breakfast: 'all', lunch: 'some', snack: 'none' },
            nap_start: '13:00',
            nap_end: '14:30',
            toilet: { count: 2, notes: 'Normal' },
            activities: 'Blok oyunu',
            teacher_note: 'Güzel bir gündü',
            photo_urls: ['org-1/child-1/foto1.jpg'],
            publish: true,
          },
          {
            child_id: 'child-2',
            mood: null,
            meals: {},
            nap_start: null,
            nap_end: null,
            toilet: { count: null, notes: null },
            activities: null,
            teacher_note: null,
            photo_urls: [],
            publish: false,
          },
        ],
      },
    });
    expect(result).toBe(2);
  });

  it('rpc hata dönerse Error(error.message) fırlatır (literal yetkisiz/gecersiz_girdi burada TAŞINIR)', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);

    await expect(saveDailyReports(FULL_SAVE_INPUT)).rejects.toThrow('yetkisiz');
  });
});

describe('fetchChildReport', () => {
  it('rapor bulunursa daily_reports+children(first_name,last_name) embedinden ChildReportDetail döner, nap saatleri normalize edilir', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        mood: 'sad',
        meals: { lunch: 'none' },
        nap_start: '13:15:00',
        nap_end: null,
        toilet: { count: 1 },
        activities: 'Resim',
        teacher_note: null,
        photo_urls: [],
        published_at: null,
        children: { first_name: 'Elif', last_name: 'Demir' },
      },
      error: null,
    });
    const eq3 = vi.fn(() => ({ maybeSingle }));
    const eq2 = vi.fn(() => ({ eq: eq3 }));
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const select = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchChildReport('org-1', 'child-1', '2026-07-29');

    expect(mockedFrom).toHaveBeenCalledWith('daily_reports');
    expect(eq1).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(eq2).toHaveBeenCalledWith('child_id', 'child-1');
    expect(eq3).toHaveBeenCalledWith('date', '2026-07-29');

    expect(result).toEqual({
      childId: 'child-1',
      firstName: 'Elif',
      lastName: 'Demir',
      mood: 'sad',
      meals: { lunch: 'none' },
      napStart: '13:15',
      napEnd: null,
      toiletCount: 1,
      toiletNotes: null,
      activities: 'Resim',
      teacherNote: null,
      photoUrls: [],
      publishedAt: null,
      date: '2026-07-29',
    });
  });

  it('rapor bulunamazsa (PGRST116/maybeSingle: data null, error null) HATA DEĞİL null döner', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const eq3 = vi.fn(() => ({ maybeSingle }));
    const eq2 = vi.fn(() => ({ eq: eq3 }));
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const select = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchChildReport('org-1', 'child-1', '2026-07-29');

    expect(result).toBeNull();
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    const eq3 = vi.fn(() => ({ maybeSingle }));
    const eq2 = vi.fn(() => ({ eq: eq3 }));
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const select = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchChildReport('org-1', 'child-1', '2026-07-29')).rejects.toThrow('boom');
  });
});

describe('fetchChildReportList', () => {
  it('varsayılan 30 gün: tarih alt sınırı (bugünden 30 gün geri) + order date desc — kayıt limiti DEĞİL gün penceresi', async () => {
    vi.setSystemTime(new Date(2026, 6, 29)); // 29 Temmuz 2026, yerel

    const order = vi.fn().mockResolvedValue({
      data: [
        { date: '2026-07-29', mood: 'happy', published_at: '2026-07-29T10:00:00.000Z' },
        { date: '2026-07-28', mood: null, published_at: null },
      ],
      error: null,
    });
    const gte = vi.fn(() => ({ order }));
    const eq2 = vi.fn(() => ({ gte }));
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const select = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchChildReportList('org-1', 'child-1');

    expect(mockedFrom).toHaveBeenCalledWith('daily_reports');
    expect(select).toHaveBeenCalledWith('date,mood,published_at');
    expect(eq1).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(eq2).toHaveBeenCalledWith('child_id', 'child-1');
    expect(gte).toHaveBeenCalledWith('date', '2026-06-29');
    expect(order).toHaveBeenCalledWith('date', { ascending: false });

    expect(result).toEqual([
      { date: '2026-07-29', mood: 'happy', publishedAt: '2026-07-29T10:00:00.000Z' },
      { date: '2026-07-28', mood: null, publishedAt: null },
    ]);
  });

  it('özel days parametresi tarih alt sınırını değiştirir', async () => {
    vi.setSystemTime(new Date(2026, 6, 29));

    const order = vi.fn().mockResolvedValue({ data: [], error: null });
    const gte = vi.fn(() => ({ order }));
    const eq2 = vi.fn(() => ({ gte }));
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const select = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    await fetchChildReportList('org-1', 'child-1', 7);

    expect(gte).toHaveBeenCalledWith('date', '2026-07-22');
  });

  it('hata durumunda Error(error.message) fırlatır', async () => {
    const order = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    const gte = vi.fn(() => ({ order }));
    const eq2 = vi.fn(() => ({ gte }));
    const eq1 = vi.fn(() => ({ eq: eq2 }));
    const select = vi.fn(() => ({ eq: eq1 }));
    mockedFrom.mockReturnValue({ select } as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchChildReportList('org-1', 'child-1')).rejects.toThrow('boom');
  });
});

function makeFile(name: string, type: string, size: number): File {
  const content = new Uint8Array(size);
  return new File([content], name, { type });
}

describe('uploadReportPhoto', () => {
  it('report-photos bucket, yol org/child/ önekli + uuid dosya adı, PATH döner', async () => {
    const upload = vi.fn().mockResolvedValue({ data: { path: 'ignored' }, error: null });
    mockedStorageFrom.mockReturnValue({ upload } as unknown as ReturnType<typeof supabase.storage.from>);

    const file = makeFile('foto.png', 'image/png', 1024);
    const path = await uploadReportPhoto('org-1', 'child-1', file);

    expect(mockedStorageFrom).toHaveBeenCalledWith('report-photos');
    expect(path).toMatch(
      /^org-1\/child-1\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/,
    );
    expect(upload).toHaveBeenCalledWith(path, file);
  });

  it('gecersiz tip → Error(gecersiz_tip), storage ÇAĞRILMAZ', async () => {
    const file = makeFile('foto.gif', 'image/gif', 1024);

    await expect(uploadReportPhoto('org-1', 'child-1', file)).rejects.toThrow('gecersiz_tip');
    expect(mockedStorageFrom).not.toHaveBeenCalled();
  });

  it('boyut aşımı → Error(boyut_asimi), storage ÇAĞRILMAZ', async () => {
    const file = makeFile('foto.png', 'image/png', REPORT_PHOTO_MAX_BYTES + 1);

    await expect(uploadReportPhoto('org-1', 'child-1', file)).rejects.toThrow('boyut_asimi');
    expect(mockedStorageFrom).not.toHaveBeenCalled();
  });

  it('storage hatası → Error(error.message)', async () => {
    const upload = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    mockedStorageFrom.mockReturnValue({ upload } as unknown as ReturnType<typeof supabase.storage.from>);

    const file = makeFile('foto.png', 'image/png', 1024);

    await expect(uploadReportPhoto('org-1', 'child-1', file)).rejects.toThrow('boom');
  });

  it('REPORT_PHOTO_TYPES üç tipi kapsar', () => {
    expect(REPORT_PHOTO_TYPES).toEqual(['image/png', 'image/jpeg', 'image/webp']);
  });
});

describe('getReportPhotoUrl', () => {
  it('signed url başarılı → url döner (3600 sn)', async () => {
    const createSignedUrl = vi.fn().mockResolvedValue({
      data: { signedUrl: 'https://example.com/signed' },
      error: null,
    });
    mockedStorageFrom.mockReturnValue({ createSignedUrl } as unknown as ReturnType<typeof supabase.storage.from>);

    const url = await getReportPhotoUrl('org-1/child-1/foto.png');

    expect(mockedStorageFrom).toHaveBeenCalledWith('report-photos');
    expect(createSignedUrl).toHaveBeenCalledWith('org-1/child-1/foto.png', 3600);
    expect(url).toBe('https://example.com/signed');
  });

  it('hata durumunda THROW ETMEZ, null döner', async () => {
    const createSignedUrl = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    mockedStorageFrom.mockReturnValue({ createSignedUrl } as unknown as ReturnType<typeof supabase.storage.from>);

    const url = await getReportPhotoUrl('org-1/child-1/foto.png');

    expect(url).toBeNull();
  });
});

describe('mapReportError', () => {
  it('yetkisiz literal → Türkçe metin', () => {
    expect(mapReportError(new Error('yetkisiz'))).toBe(REPORTS_METIN.hatalar.yetkisiz);
  });

  it('gecersiz_girdi literal → Türkçe metin', () => {
    expect(mapReportError(new Error('gecersiz_girdi'))).toBe(REPORTS_METIN.hatalar.gecersiz_girdi);
  });

  it('gecersiz_tip literal (foto yükleme) → Türkçe metin', () => {
    expect(mapReportError(new Error('gecersiz_tip'))).toBe(REPORTS_METIN.hatalar.gecersiz_tip);
  });

  it('boyut_asimi literal (foto yükleme) → Türkçe metin', () => {
    expect(mapReportError(new Error('boyut_asimi'))).toBe(REPORTS_METIN.hatalar.boyut_asimi);
  });

  it('"Failed to fetch" (TypeError) → baglanti (çevrimdışı MVP metni)', () => {
    expect(mapReportError(new TypeError('Failed to fetch'))).toBe(REPORTS_METIN.hatalar.baglanti);
  });

  it('bilinmeyen kod / Error olmayan değer → bilinmeyen genel mesaj', () => {
    expect(mapReportError(new Error('baska_bir_kod'))).toBe(REPORTS_METIN.hatalar.bilinmeyen);
    expect(mapReportError('string hata')).toBe(REPORTS_METIN.hatalar.bilinmeyen);
    expect(mapReportError(undefined)).toBe(REPORTS_METIN.hatalar.bilinmeyen);
  });
});
