// apps/web/tests/features/documents-api.test.ts
// G45 E13 (Görev 10) — features/documents/api.ts artık get_document_
// compliance/save_document_catalog/delete_document_
// catalog RPC'lerini sarmalıyor (eski fetchChildDocuments'ın children+
// child_documents istemci-birleşimi KALDIRILDI). Bu dosya şu katmanları
// sınar: (1) fetchDocumentCompliance'ın snake_case→camelCase eşlemesi
// (Görev 4 raporunun BİREBİR sözleşmesi), (2) fetchDocumentGuardianContacts'ın
// veli-seçim zinciri (eski fetchChildDocuments'ın G22 Faz 4 testlerinin
// YERİNE geçer — AYNI mantık, yeni sorgu şekli), (3) setChildDocument/
// saveDocumentCatalog/deleteDocumentCatalog/fetchDocumentCatalog'un
// RPC girdi/çıktı sözleşmeleri (Görev 5/6 raporları),
// (4) uploadChildDocumentFile'ın boyut kontrolü (G33 P-4, DEĞİŞMEDİ).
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
  fetchDocumentCompliance,
  fetchDocumentGuardianContacts,
  fetchDocumentMatrix,
  setChildDocument,
  fetchDocumentCatalog,
  saveDocumentCatalog,
  deleteDocumentCatalog,
  documentKeys,
  uploadChildDocumentFile,
  fetchDocumentFilePath,
  acDocumentDosyasi,
  fetchGeneratedDocuments,
  generateDocumentPdf,
  generateReceiptPdf,
  signGeneratedDocumentView,
  DOCUMENT_MAX_BYTES,
} from '../../src/features/documents/api';
import { mapDocumentsError, mapDocumentDosyasiError, DOCUMENTS_METIN } from '../../src/features/documents/messages';

const mockedFrom = vi.mocked(supabase.from);
const mockedRpc = vi.mocked(supabase.rpc);
const mockedFunctionsInvoke = vi.mocked(supabase.functions.invoke);
const mockedStorageFrom = vi.mocked(supabase.storage.from);

beforeEach(() => {
  vi.resetAllMocks();
});

describe('documentKeys', () => {
  it('compliance — kampus verilmeyince kısa (önek) anahtar döner', () => {
    expect(documentKeys.compliance('org-1')).toEqual(['org', 'org-1', 'documents', 'compliance']);
  });

  it('compliance — kampus verilince anahtarın SON parçası olur', () => {
    expect(documentKeys.compliance('org-1', 'loc-2')).toEqual(['org', 'org-1', 'documents', 'compliance', 'loc-2']);
  });

  it('matrix — kampus verilmeyince kısa (önek) anahtar döner', () => {
    expect(documentKeys.matrix('org-1')).toEqual(['org', 'org-1', 'documents', 'matrix']);
  });

  it('matrix — kampus verilince anahtarın SON parçası olur', () => {
    expect(documentKeys.matrix('org-1', 'loc-2')).toEqual(['org', 'org-1', 'documents', 'matrix', 'loc-2']);
  });
});

describe('fetchDocumentCompliance — RPC girdi/çıktı sözleşmesi (Görev 4 raporu)', () => {
  it('p içinde organization_id gönderir; locationId verilmeyince location_id EKLENMEZ', async () => {
    mockedRpc.mockResolvedValue({ data: { satirlar: [], ozet: { toplam: 0, eksiksiz: 0, eksik: 0, geciken: 0, oran: 1 } }, error: null } as never);

    await fetchDocumentCompliance('org-1');

    expect(mockedRpc).toHaveBeenCalledWith('get_document_compliance', { p: { organization_id: 'org-1' } });
  });

  it('locationId verilince p.location_id EKLENİR', async () => {
    mockedRpc.mockResolvedValue({ data: { satirlar: [], ozet: { toplam: 0, eksiksiz: 0, eksik: 0, geciken: 0, oran: 1 } }, error: null } as never);

    await fetchDocumentCompliance('org-1', 'loc-1');

    expect(mockedRpc).toHaveBeenCalledWith('get_document_compliance', {
      p: { organization_id: 'org-1', location_id: 'loc-1' },
    });
  });

  it('snake_case ham satırı camelCase DocumentChildRow/DocumentBelgeHucresi\'ne eşler', async () => {
    mockedRpc.mockResolvedValue({
      data: {
        satirlar: [
          {
            child_id: 'c1',
            ad: 'Ada',
            soyad: 'Yılmaz',
            class_id: 'class-1',
            sinif: 'Kelebekler',
            sinif_renk: null,
            special_education: false,
            gerekli_sayisi: 5,
            tamam_sayisi: 3,
            eksik_sayisi: 2,
            geciken_sayisi: 1,
            belgeler: [
              {
                doc_type: 'asi-karti',
                etiket: 'Aşı Kartı Fotokopisi',
                kisa_etiket: 'Aşı Kartı',
                aciklama: 'Öğrencinin güncel aşı kartı fotokopisi',
                zorunluluk: 'zorunlu',
                yenileme: 'yillik',
                dosya_izinli: true,
                sira: 10,
                gerekli: true,
                durum: 'bekleniyor',
                eksik: true,
                geciken: true,
                yenilenmeli: false,
                son_tarih: '2026-01-01',
                teslim_tarihi: null,
                not_metni: null,
                dosya_var: false,
              },
            ],
          },
        ],
        ozet: { toplam: 1, eksiksiz: 0, eksik: 1, geciken: 1, oran: 0.6 },
      },
      error: null,
    } as never);

    const result = await fetchDocumentCompliance('org-1');

    expect(result.ozet).toEqual({ toplam: 1, eksiksiz: 0, eksik: 1, geciken: 1, oran: 0.6 });
    expect(result.satirlar).toEqual([
      {
        childId: 'c1',
        ad: 'Ada',
        soyad: 'Yılmaz',
        classId: 'class-1',
        sinif: 'Kelebekler',
        sinifRenk: null,
        specialEducation: false,
        gerekliSayisi: 5,
        tamamSayisi: 3,
        eksikSayisi: 2,
        gecikenSayisi: 1,
        belgeler: [
          {
            docType: 'asi-karti',
            etiket: 'Aşı Kartı Fotokopisi',
            kisaEtiket: 'Aşı Kartı',
            aciklama: 'Öğrencinin güncel aşı kartı fotokopisi',
            zorunluluk: 'zorunlu',
            yenileme: 'yillik',
            dosyaIzinli: true,
            sira: 10,
            gerekli: true,
            durum: 'bekleniyor',
            eksik: true,
            geciken: true,
            yenilenmeli: false,
            sonTarih: '2026-01-01',
            teslimTarihi: null,
            notMetni: null,
            dosyaVar: false,
          },
        ],
      },
    ]);
  });

  it('RPC hata dönerse Error(mesaj) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);

    await expect(fetchDocumentCompliance('org-1')).rejects.toThrow('yetkisiz');
  });
});

describe('setChildDocument — RPC girdi sözleşmesi (belgeDurumSchema ile eşleşir)', () => {
  it('notMetni verilmeyince p.not_metni HİÇ EKLENMEZ', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);

    await setChildDocument('org-1', 'child-1', { docType: 'asi-karti', durum: 'teslim_edildi' });

    expect(mockedRpc).toHaveBeenCalledWith('set_child_document', {
      p: { organization_id: 'org-1', child_id: 'child-1', doc_type: 'asi-karti', durum: 'teslim_edildi' },
    });
  });

  it('notMetni verilince p.not_metni EKLENİR (düzeltme istenirken gerekçe)', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);

    await setChildDocument('org-1', 'child-1', {
      docType: 'asi-karti',
      durum: 'duzeltme_istendi',
      notMetni: 'Fotokopi net değil',
    });

    expect(mockedRpc).toHaveBeenCalledWith('set_child_document', {
      p: {
        organization_id: 'org-1',
        child_id: 'child-1',
        doc_type: 'asi-karti',
        durum: 'duzeltme_istendi',
        not_metni: 'Fotokopi net değil',
      },
    });
  });

  it('RPC hata dönerse Error(mesaj) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);

    await expect(setChildDocument('org-1', 'child-1', { docType: 'asi-karti', durum: 'teslim_edildi' })).rejects.toThrow(
      'yetkisiz',
    );
  });
});

describe('fetchDocumentCatalog — düz tablo okuması (Görev 1 tohumu)', () => {
  function makeBuilder(result: { data: unknown; error: unknown }) {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      order: vi.fn(),
      then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
        Promise.resolve(result).then(resolve, reject),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.order.mockReturnValue(builder);
    return builder;
  }

  it('organization_id filtresiyle sira sırasına göre okur; snake_case→camelCase eşler', async () => {
    const builder = makeBuilder({
      data: [
        {
          organization_id: 'org-1',
          doc_type: 'asi-karti',
          etiket: 'Aşı Kartı Fotokopisi',
          kisa_etiket: 'Aşı Kartı',
          aciklama: null,
          zorunluluk: 'zorunlu',
          kosul: null,
          yenileme: 'yillik',
          son_tarih_gun: 30,
          dosya_izinli: true,
          sistem_turu: true,
          aktif: true,
          sira: 10,
          updated_by: null,
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchDocumentCatalog('org-1');

    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.order).toHaveBeenCalledWith('sira', { ascending: true });
    expect(result[0]).toEqual({
      organizationId: 'org-1',
      docType: 'asi-karti',
      etiket: 'Aşı Kartı Fotokopisi',
      kisaEtiket: 'Aşı Kartı',
      aciklama: null,
      zorunluluk: 'zorunlu',
      kosul: null,
      yenileme: 'yillik',
      sonTarihGun: 30,
      dosyaIzinli: true,
      sistemTuru: true,
      aktif: true,
      sira: 10,
      updatedBy: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    });
  });

  it('sorgu hata dönerse Error(mesaj) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchDocumentCatalog('org-1')).rejects.toThrow('boom');
  });
});

describe('saveDocumentCatalog/deleteDocumentCatalog — RPC girdi/çıktı sözleşmesi (Görev 6 raporu)', () => {
  it('saveDocumentCatalog — docType/aciklama/kosul OPSİYONEL alanlar verilmeyince p\'ye HİÇ EKLENMEZ', async () => {
    mockedRpc.mockResolvedValue({
      data: {
        organization_id: 'org-1',
        doc_type: 'ozel-1',
        etiket: 'Öğrenci Fotoğrafı',
        kisa_etiket: 'Fotoğraf',
        aciklama: null,
        zorunluluk: 'zorunlu',
        kosul: null,
        yenileme: 'tek_seferlik',
        son_tarih_gun: 30,
        dosya_izinli: true,
        sistem_turu: false,
        aktif: true,
        sira: 10,
        updated_by: 'user-1',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
      error: null,
    } as never);

    const result = await saveDocumentCatalog('org-1', {
      etiket: 'Öğrenci Fotoğrafı',
      kisaEtiket: 'Fotoğraf',
      zorunluluk: 'zorunlu',
      yenileme: 'tek_seferlik',
      sonTarihGun: 30,
      dosyaIzinli: true,
      aktif: true,
      sira: 10,
    });

    expect(mockedRpc).toHaveBeenCalledWith('save_document_catalog', {
      p: {
        organization_id: 'org-1',
        etiket: 'Öğrenci Fotoğrafı',
        kisa_etiket: 'Fotoğraf',
        zorunluluk: 'zorunlu',
        yenileme: 'tek_seferlik',
        son_tarih_gun: 30,
        dosya_izinli: true,
        aktif: true,
        sira: 10,
      },
    });
    expect(result.docType).toBe('ozel-1');
    expect(result.sistemTuru).toBe(false);
  });

  it('saveDocumentCatalog — docType/aciklama/kosul VERİLİNCE p\'ye AYNEN eklenir (mevcut türü düzenleme)', async () => {
    mockedRpc.mockResolvedValue({
      data: {
        organization_id: 'org-1',
        doc_type: 'asi-karti',
        etiket: 'Aşı Kartı Fotokopisi',
        kisa_etiket: 'Aşı Kartı',
        aciklama: 'Güncel aşı kartı',
        zorunluluk: 'kosullu',
        kosul: 'ozel_egitim',
        yenileme: 'yillik',
        son_tarih_gun: 60,
        dosya_izinli: true,
        sistem_turu: true,
        aktif: true,
        sira: 40,
        updated_by: 'user-1',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-02T00:00:00Z',
      },
      error: null,
    } as never);

    await saveDocumentCatalog('org-1', {
      docType: 'asi-karti',
      etiket: 'Aşı Kartı Fotokopisi',
      kisaEtiket: 'Aşı Kartı',
      aciklama: 'Güncel aşı kartı',
      zorunluluk: 'kosullu',
      kosul: 'ozel_egitim',
      yenileme: 'yillik',
      sonTarihGun: 60,
      dosyaIzinli: true,
      aktif: true,
      sira: 40,
    });

    expect(mockedRpc).toHaveBeenCalledWith('save_document_catalog', {
      p: {
        organization_id: 'org-1',
        doc_type: 'asi-karti',
        etiket: 'Aşı Kartı Fotokopisi',
        kisa_etiket: 'Aşı Kartı',
        aciklama: 'Güncel aşı kartı',
        zorunluluk: 'kosullu',
        kosul: 'ozel_egitim',
        yenileme: 'yillik',
        son_tarih_gun: 60,
        dosya_izinli: true,
        aktif: true,
        sira: 40,
      },
    });
  });

  it('saveDocumentCatalog — RPC hata dönerse Error(mesaj) fırlatır', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'gecersiz_girdi' } } as never);

    await expect(
      saveDocumentCatalog('org-1', {
        etiket: 'X',
        kisaEtiket: 'X',
        zorunluluk: 'zorunlu',
        yenileme: 'tek_seferlik',
        sonTarihGun: 30,
        dosyaIzinli: true,
        aktif: true,
        sira: 0,
      }),
    ).rejects.toThrow('gecersiz_girdi');
  });

  it('deleteDocumentCatalog — p içinde organization_id + doc_type gönderir', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);

    await deleteDocumentCatalog('org-1', 'ozel-1');

    expect(mockedRpc).toHaveBeenCalledWith('delete_document_catalog', {
      p: { organization_id: 'org-1', doc_type: 'ozel-1' },
    });
  });

  it('deleteDocumentCatalog — RPC hata dönerse Error(mesaj) fırlatır (ör. sistem türü/kayıtlı tür)', async () => {
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'gecersiz_durum' } } as never);

    await expect(deleteDocumentCatalog('org-1', 'asi-karti')).rejects.toThrow('gecersiz_durum');
  });
});

// G22 Faz 4 — tebligat alıcı seçim zinciri eski fetchChildDocuments'ta
// yaşıyordu; G45 E13 ile fetchDocumentGuardianContacts'a TAŞINDI (AYNI
// mantık, get_document_compliance veli iletişim bilgisi TAŞIMADIĞI için
// AYRI bir hafif sorgu — bkz. api.ts başlık yorumu).
describe('fetchDocumentGuardianContacts — G22 tebligat alıcı zinciri', () => {
  function makeChildrenBuilder(result: { data: unknown; error: unknown }) {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      is: vi.fn(),
      then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
        Promise.resolve(result).then(resolve, reject),
    };
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.is.mockReturnValue(builder);
    return builder;
  }

  it('yasal temsilci VE birincil olan satır varsa o seçilir (birden fazla yasal temsilci arasında birincil öncelikli)', async () => {
    const builder = makeChildrenBuilder({
      data: [
        {
          id: 'child-1',
          child_guardians: [
            { is_primary: false, is_legal_representative: true, guardians: { full_name: 'Vasi Kişi', phone: '111' } },
            { is_primary: true, is_legal_representative: true, guardians: { full_name: 'Ayşe Demir', phone: '222' } },
          ],
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchDocumentGuardianContacts('org-1');

    expect(result['child-1']).toEqual({ guardianName: 'Ayşe Demir', guardianPhone: '222' });
  });

  it('yasal temsilci VAR ama hiçbiri birincil DEĞİLSE ilk yasal temsilci seçilir', async () => {
    const builder = makeChildrenBuilder({
      data: [
        {
          id: 'child-1',
          child_guardians: [
            { is_primary: true, is_legal_representative: false, guardians: { full_name: 'Anne (birincil)', phone: '111' } },
            { is_primary: false, is_legal_representative: true, guardians: { full_name: 'Vasi', phone: '222' } },
          ],
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchDocumentGuardianContacts('org-1');

    expect(result['child-1'].guardianName).toBe('Vasi');
  });

  it('hiç yasal temsilci YOKSA birincil veliye düşer', async () => {
    const builder = makeChildrenBuilder({
      data: [
        {
          id: 'child-1',
          child_guardians: [
            { is_primary: true, is_legal_representative: false, guardians: { full_name: 'Ayşe Demir', phone: '111' } },
          ],
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchDocumentGuardianContacts('org-1');

    expect(result['child-1'].guardianName).toBe('Ayşe Demir');
  });

  it('ne yasal temsilci ne birincil varsa null döner', async () => {
    const builder = makeChildrenBuilder({
      data: [
        {
          id: 'child-1',
          child_guardians: [
            { is_primary: false, is_legal_representative: false, guardians: { full_name: 'Ayşe Demir', phone: '111' } },
          ],
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchDocumentGuardianContacts('org-1');

    expect(result['child-1']).toEqual({ guardianName: null, guardianPhone: null });
  });

  it('RPC/sorgu hata dönerse Error(mesaj) fırlatır', async () => {
    const builder = makeChildrenBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchDocumentGuardianContacts('org-1')).rejects.toThrow('boom');
  });
});

describe('fetchDocumentMatrix — compliance + veli iletişim birleşimi', () => {
  it('her satıra guardianName/guardianPhone EKLER; eşleşmeyen childId için null çift döner', async () => {
    mockedRpc.mockResolvedValue({
      data: {
        satirlar: [
          {
            child_id: 'c1',
            ad: 'Ada',
            soyad: 'Yılmaz',
            class_id: null,
            sinif: null,
            sinif_renk: null,
            special_education: false,
            gerekli_sayisi: 0,
            tamam_sayisi: 0,
            eksik_sayisi: 0,
            geciken_sayisi: 0,
            belgeler: [],
          },
        ],
        ozet: { toplam: 1, eksiksiz: 1, eksik: 0, geciken: 0, oran: 1 },
      },
      error: null,
    } as never);
    const childrenBuilder = {
      select: vi.fn(),
      eq: vi.fn(),
      is: vi.fn(),
      then: (resolve: (v: unknown) => unknown) =>
        Promise.resolve({
          data: [{ id: 'c1', child_guardians: [{ is_primary: true, is_legal_representative: false, guardians: { full_name: 'Ayşe Yılmaz', phone: '555' } }] }],
          error: null,
        }).then(resolve),
    };
    childrenBuilder.select.mockReturnValue(childrenBuilder);
    childrenBuilder.eq.mockReturnValue(childrenBuilder);
    childrenBuilder.is.mockReturnValue(childrenBuilder);
    mockedFrom.mockReturnValue(childrenBuilder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchDocumentMatrix('org-1');

    expect(result.ozet).toEqual({ toplam: 1, eksiksiz: 1, eksik: 0, geciken: 0, oran: 1 });
    expect(result.satirlar[0].guardianName).toBe('Ayşe Yılmaz');
    expect(result.satirlar[0].guardianPhone).toBe('555');
  });
});

// fetchDocumentFilePath/acDocumentDosyasi — G45 Faz 2 Görev 4 (E16): dosya
// görüntüleme tıklama anında TEK SATIR çekilir (get_document_compliance
// file_path DÖNDÜRMEZ — roster ölçekli RPC'ye PII eklenmedi). health-api.
// test.ts'teki `.select().eq().eq().eq().maybeSingle()` builder kalıbı AYNEN.
describe('fetchDocumentFilePath — child_documents tek satır okuması', () => {
  interface FilePathQueryBuilder {
    select: ReturnType<typeof vi.fn>;
    eq: ReturnType<typeof vi.fn>;
    maybeSingle: ReturnType<typeof vi.fn>;
    then: (resolve: (v: { data: unknown; error: unknown }) => unknown, reject?: (e: unknown) => unknown) => unknown;
  }

  function makeBuilder(result: { data: unknown; error: unknown }): FilePathQueryBuilder {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      maybeSingle: vi.fn(),
      then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
        Promise.resolve(result).then(resolve, reject),
    } satisfies FilePathQueryBuilder;
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.maybeSingle.mockReturnValue(builder);
    return builder;
  }

  it('organization_id+child_id+doc_type filtreli, maybeSingle; id+filePath camelCase döner', async () => {
    const builder = makeBuilder({ data: { id: 'cd-1', file_path: 'org-1/children/c1/asi-karti/x.pdf' }, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchDocumentFilePath('org-1', 'c1', 'asi-karti');

    expect(mockedFrom).toHaveBeenCalledWith('child_documents');
    expect(builder.select).toHaveBeenCalledWith('id,file_path');
    expect(builder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(builder.eq).toHaveBeenCalledWith('child_id', 'c1');
    expect(builder.eq).toHaveBeenCalledWith('doc_type', 'asi-karti');
    expect(builder.maybeSingle).toHaveBeenCalled();
    expect(result).toEqual({ id: 'cd-1', filePath: 'org-1/children/c1/asi-karti/x.pdf' });
  });

  it('satır var ama dosya yüklenmemiş: filePath null döner (dış null İLE KARIŞTIRILMAZ)', async () => {
    const builder = makeBuilder({ data: { id: 'cd-1', file_path: null }, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchDocumentFilePath('org-1', 'c1', 'asi-karti');

    expect(result).toEqual({ id: 'cd-1', filePath: null });
  });

  it('satır HİÇ YOK: null döner (yukarıdaki filePath:null hâlinden AYRI)', async () => {
    const builder = makeBuilder({ data: null, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchDocumentFilePath('org-1', 'c1', 'asi-karti');

    expect(result).toBeNull();
  });

  it('sorgu hata dönerse Error(mesaj) fırlatır', async () => {
    const builder = makeBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchDocumentFilePath('org-1', 'c1', 'asi-karti')).rejects.toThrow('boom');
  });
});

describe('acDocumentDosyasi — yolu bulur, pii.viewed yazar, imzalı url döner (brief Adım 4)', () => {
  interface FilePathQueryBuilder {
    select: ReturnType<typeof vi.fn>;
    eq: ReturnType<typeof vi.fn>;
    maybeSingle: ReturnType<typeof vi.fn>;
    then: (resolve: (v: { data: unknown; error: unknown }) => unknown, reject?: (e: unknown) => unknown) => unknown;
  }

  function makeBuilder(result: { data: unknown; error: unknown }): FilePathQueryBuilder {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      maybeSingle: vi.fn(),
      then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
        Promise.resolve(result).then(resolve, reject),
    } satisfies FilePathQueryBuilder;
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.maybeSingle.mockReturnValue(builder);
    return builder;
  }

  it('yolu bulur, pii.viewed yazar, imzalı url döner', async () => {
    const builder = makeBuilder({ data: { id: 'cd-1', file_path: 'org/children/c1/asi-karti/x.pdf' }, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);
    mockedRpc.mockResolvedValue({ data: null, error: null } as never);
    mockedFunctionsInvoke.mockResolvedValue({ data: { url: 'https://imzali' }, error: null } as never);

    const url = await acDocumentDosyasi('org-1', 'c1', 'asi-karti');

    expect(url).toBe('https://imzali');
    expect(mockedRpc).toHaveBeenCalledWith('log_pii_view', {
      p_org: 'org-1',
      p_entity_type: 'child_document',
      p_entity_id: 'cd-1',
      p_field: 'file_path',
    });
    expect(mockedFunctionsInvoke).toHaveBeenCalledWith('manage-child-documents', {
      body: { action: 'sign-view', path: 'org/children/c1/asi-karti/x.pdf' },
    });
  });

  it('dosya yoksa (satır yok) bulunamadi fırlatır ve rpc/imza HİÇ istenmez', async () => {
    const builder = makeBuilder({ data: null, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(acDocumentDosyasi('org-1', 'c1', 'asi-karti')).rejects.toThrow('bulunamadi');

    expect(mockedRpc).not.toHaveBeenCalled();
    expect(mockedFunctionsInvoke).not.toHaveBeenCalled();
  });

  it('dosya yoksa (satır var ama file_path null) bulunamadi fırlatır ve rpc/imza HİÇ istenmez', async () => {
    const builder = makeBuilder({ data: { id: 'cd-1', file_path: null }, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);

    await expect(acDocumentDosyasi('org-1', 'c1', 'asi-karti')).rejects.toThrow('bulunamadi');

    expect(mockedRpc).not.toHaveBeenCalled();
    expect(mockedFunctionsInvoke).not.toHaveBeenCalled();
  });

  it('log_pii_view hata dönerse Error(mesaj) fırlatır ve imza HİÇ istenmez (kayıt imzadan ÖNCE)', async () => {
    const builder = makeBuilder({ data: { id: 'cd-1', file_path: 'org/children/c1/asi-karti/x.pdf' }, error: null });
    mockedFrom.mockReturnValue(builder as unknown as ReturnType<typeof supabase.from>);
    mockedRpc.mockResolvedValue({ data: null, error: { message: 'yetkisiz' } } as never);

    await expect(acDocumentDosyasi('org-1', 'c1', 'asi-karti')).rejects.toThrow('yetkisiz');

    expect(mockedFunctionsInvoke).not.toHaveBeenCalled();
  });
});

// mapDocumentsError/mapDocumentDosyasiError — G45 Faz 2 Görev 4 Adım 6 +
// düzeltme turu 1 (Important #1): delete_document_catalog'un ÇIPLAK
// `raise exception 'bulunamadi'`'ı (20260903160000_g45_katalog_rpc.sql:195)
// ve acDocumentDosyasi'nin fırlattığı Error('bulunamadi') TIPATIP AYNI
// dizeyi üretiyor — genel eşleyicide ayrıştırılamaz. Bu yüzden İKİ AYRI
// bağlam İKİ AYRI fonksiyona bağlandı: mapDocumentsError (katalog/genel,
// DEĞİŞMEDEN) ve mapDocumentDosyasiError (yalnız dosya görüntüleme). Aşağıki
// testler bu ikisinin AYNI 'bulunamadi' girdisi için FARKLI mesaj döndüğünü
// kanıtlıyor.
describe('mapDocumentDosyasiError vs mapDocumentsError — bulunamadi çakışması AYRIŞTIRILDI', () => {
  it("mapDocumentDosyasiError: Error('bulunamadi') → DOCUMENTS_METIN.hatalar.bulunamadi (dosya görüntüleme bağlamı)", () => {
    expect(mapDocumentDosyasiError(new Error('bulunamadi'))).toBe(DOCUMENTS_METIN.hatalar.bulunamadi);
  });

  it("mapDocumentsError: Error('bulunamadi') → DOCUMENTS_METIN.hatalar.bilinmeyen (katalog silme bağlamı — dosya görüntüleme metnini ALMAZ)", () => {
    // delete_document_catalog'un ÇIPLAK 'bulunamadi'si BUNDAN geçer
    // (deleteDocumentCatalog api.ts'te error.message'ı aynen yukarı taşır).
    expect(mapDocumentsError(new Error('bulunamadi'))).toBe(DOCUMENTS_METIN.hatalar.bilinmeyen);
  });

  it('İKİ FONKSİYON AYNI girdi için FARKLI mesaj döner (çakışma kanıtı)', () => {
    const girdi = new Error('bulunamadi');
    expect(mapDocumentDosyasiError(girdi)).not.toBe(mapDocumentsError(girdi));
  });

  it("mapDocumentDosyasiError: Error('nesne_bulunamadi') mapDocumentsError'a DEVREDİLİR, kendi 'bulunamadi' dalını yanlışlıkla tetiklemez", () => {
    expect(mapDocumentDosyasiError(new Error('nesne_bulunamadi'))).toBe(DOCUMENTS_METIN.hatalar.nesne_bulunamadi);
  });

  it("mapDocumentDosyasiError: 'bulunamadi' DIŞINDAKİ kodlar mapDocumentsError'a AYNEN devredilir (ör. yetkisiz)", () => {
    expect(mapDocumentDosyasiError(new Error('yetkisiz'))).toBe(DOCUMENTS_METIN.hatalar.yetkisiz);
  });

  it("mapDocumentsError: Error('nesne_bulunamadi') HÂLÂ kendi metnine eşlenir (Görev 4 ÖNCESİ davranış DEĞİŞMEDİ)", () => {
    expect(mapDocumentsError(new Error('nesne_bulunamadi'))).toBe(DOCUMENTS_METIN.hatalar.nesne_bulunamadi);
  });

  // G45 Faz 2 Görev 4B — manage-child-documents EF'i artık `riza_bayat`
  // (eski sürümlü rıza) kodunu da döner; `riza_yok`'tan (hiç rıza yok) AYRI
  // bir eylem gerektirir (veli güncel metni onaylamalı), bu yüzden AYRI mesaj.
  it("mapDocumentsError: Error('riza_bayat') → DOCUMENTS_METIN.hatalar.rizaBayat (yükleme yolu — riza_yok'tan AYRI mesaj)", () => {
    expect(mapDocumentsError(new Error('riza_bayat'))).toBe(DOCUMENTS_METIN.hatalar.rizaBayat);
    expect(DOCUMENTS_METIN.hatalar.rizaBayat).not.toBe(DOCUMENTS_METIN.hatalar.rizaYok);
  });
});

describe('uploadChildDocumentFile — boyut kontrolü (G33 P-4)', () => {
  it('10 MB üstü dosya → Error("gecersiz_girdi"), invoke/storage HİÇ çağrılmaz', async () => {
    const file = new File([new Uint8Array(8)], 'x.pdf', { type: 'application/pdf' });
    Object.defineProperty(file, 'size', { value: DOCUMENT_MAX_BYTES + 1 });

    await expect(uploadChildDocumentFile('org-1', 'child-1', 'asi-karti', file)).rejects.toThrow('gecersiz_girdi');

    expect(mockedFunctionsInvoke).not.toHaveBeenCalled();
    expect(mockedStorageFrom).not.toHaveBeenCalled();
  });
});

// ════════════════════════════════════════════════════════════════════
// G89-D — `generated_documents` okuması + `document-pdf` EF üç eylemi.
// fees/api.ts:recordPayment kalıbı AYNEN: {data:{…}} zarf açımı + hata
// dalında edgeErrorCode kodunun Error mesajına geçmesi.
// ════════════════════════════════════════════════════════════════════

describe('documentKeys.generated', () => {
  it('org+documents+generated+childId dizisini döner', () => {
    expect(documentKeys.generated('org-1', 'child-1')).toEqual(['org', 'org-1', 'documents', 'generated', 'child-1']);
  });
});

describe('fetchGeneratedDocuments — generated_documents select/eq/order/limit + snake→camel', () => {
  interface ChainBuilder {
    select: ReturnType<typeof vi.fn>;
    eq: ReturnType<typeof vi.fn>;
    order: ReturnType<typeof vi.fn>;
    limit: ReturnType<typeof vi.fn>;
    then: (resolve: (v: { data: unknown; error: unknown }) => unknown, reject?: (e: unknown) => unknown) => unknown;
  }
  function makeDocsBuilder(result: { data: unknown; error: unknown }): ChainBuilder {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      order: vi.fn(),
      limit: vi.fn(),
      then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
        Promise.resolve(result).then(resolve, reject),
    } satisfies ChainBuilder;
    builder.select.mockReturnValue(builder);
    builder.eq.mockReturnValue(builder);
    builder.order.mockReturnValue(builder);
    builder.limit.mockReturnValue(builder);
    return builder;
  }

  it('select dizesi + organization_id/child_id eq + created_at desc order + limit(20) çağrılır; snake→camel eşlenir', async () => {
    const docsBuilder = makeDocsBuilder({
      data: [
        {
          id: 'doc-1',
          child_id: 'child-1',
          tur: 'veli-sozlesmesi',
          payment_id: null,
          surum: 'v1',
          byte_size: 245000,
          created_at: '2026-09-12T10:00:00Z',
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValueOnce(docsBuilder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchGeneratedDocuments('org-1', 'child-1');

    expect(mockedFrom).toHaveBeenNthCalledWith(1, 'generated_documents');
    expect(docsBuilder.select).toHaveBeenCalledWith('id,child_id,tur,payment_id,surum,byte_size,created_at');
    expect(docsBuilder.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(docsBuilder.eq).toHaveBeenCalledWith('child_id', 'child-1');
    expect(docsBuilder.order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(docsBuilder.limit).toHaveBeenCalledWith(20);
    // Y5-6 — üreten hesabın adı çözülmez: profiles sorgusu yapılmaz. Y5-7 — created_by seçilmez.
    expect(mockedFrom).toHaveBeenCalledTimes(1);
    expect(mockedFrom).not.toHaveBeenCalledWith('profiles');
    expect(result).toEqual([
      {
        id: 'doc-1',
        childId: 'child-1',
        tur: 'veli-sozlesmesi',
        paymentId: null,
        surum: 'v1',
        byteSize: 245000,
        createdAt: '2026-09-12T10:00:00Z',
      },
    ]);
  });

  it('makbuz satırında da yalnız generated_documents sorgulanır; paymentId eşlenir', async () => {
    const docsBuilder = makeDocsBuilder({
      data: [
        {
          id: 'doc-1',
          child_id: 'child-1',
          tur: 'tahsilat-makbuzu',
          payment_id: 'payment-1',
          surum: 'v1',
          byte_size: 51200,
          created_at: '2026-09-08T14:15:00Z',
        },
      ],
      error: null,
    });
    mockedFrom.mockReturnValueOnce(docsBuilder as unknown as ReturnType<typeof supabase.from>);

    const result = await fetchGeneratedDocuments('org-1', 'child-1');

    expect(mockedFrom).toHaveBeenCalledTimes(1);
    expect(result[0].paymentId).toBe('payment-1');
  });

  it('generated_documents sorgusu hata dönerse Error(mesaj) fırlatır', async () => {
    const docsBuilder = makeDocsBuilder({ data: null, error: { message: 'boom' } });
    mockedFrom.mockReturnValueOnce(docsBuilder as unknown as ReturnType<typeof supabase.from>);

    await expect(fetchGeneratedDocuments('org-1', 'child-1')).rejects.toThrow('boom');
  });
});

describe('generateDocumentPdf/generateReceiptPdf/signGeneratedDocumentView — document-pdf EF sözleşmesi', () => {
  it('generateDocumentPdf — payload {action,organization_id,child_id,form}; {data:{id,byte_size}} açılır', async () => {
    mockedFunctionsInvoke.mockResolvedValue({ data: { data: { id: 'doc-1', byte_size: 245000 } }, error: null } as never);

    const result = await generateDocumentPdf('org-1', 'child-1', 'veli-sozlesmesi');

    expect(mockedFunctionsInvoke).toHaveBeenCalledWith('document-pdf', {
      body: { action: 'generate', organization_id: 'org-1', child_id: 'child-1', form: 'veli-sozlesmesi' },
    });
    expect(result).toEqual({ id: 'doc-1', byteSize: 245000 });
  });

  it('generateDocumentPdf — EF hata dönerse edgeErrorCode kodu Error mesajına geçer', async () => {
    mockedFunctionsInvoke.mockResolvedValue({
      data: null,
      error: { context: { json: () => Promise.resolve({ error: 'yetkisiz' }) } },
    } as never);

    await expect(generateDocumentPdf('org-1', 'child-1', 'veli-sozlesmesi')).rejects.toThrow('yetkisiz');
  });

  it('generateReceiptPdf — payload {action,organization_id,payment_id}; {data:{id,byte_size,mevcut}} açılır', async () => {
    mockedFunctionsInvoke.mockResolvedValue({
      data: { data: { id: 'doc-2', byte_size: 51200, mevcut: true } },
      error: null,
    } as never);

    const result = await generateReceiptPdf('org-1', 'payment-1');

    expect(mockedFunctionsInvoke).toHaveBeenCalledWith('document-pdf', {
      body: { action: 'receipt', organization_id: 'org-1', payment_id: 'payment-1' },
    });
    expect(result).toEqual({ id: 'doc-2', byteSize: 51200, mevcut: true });
  });

  it('generateReceiptPdf — EF hata dönerse edgeErrorCode kodu Error mesajına geçer', async () => {
    mockedFunctionsInvoke.mockResolvedValue({
      data: null,
      error: { context: { json: () => Promise.resolve({ error: 'gecersiz_durum' }) } },
    } as never);

    await expect(generateReceiptPdf('org-1', 'payment-1')).rejects.toThrow('gecersiz_durum');
  });

  it('signGeneratedDocumentView — payload {action,organization_id,id}; {data:{url}} açılır ve url döner', async () => {
    mockedFunctionsInvoke.mockResolvedValue({ data: { data: { url: 'https://imzali' } }, error: null } as never);

    const result = await signGeneratedDocumentView('org-1', 'doc-1');

    expect(mockedFunctionsInvoke).toHaveBeenCalledWith('document-pdf', {
      body: { action: 'sign-view', organization_id: 'org-1', id: 'doc-1' },
    });
    expect(result).toBe('https://imzali');
  });

  it('signGeneratedDocumentView — EF hata dönerse edgeErrorCode kodu Error mesajına geçer', async () => {
    mockedFunctionsInvoke.mockResolvedValue({
      data: null,
      error: { context: { json: () => Promise.resolve({ error: 'bulunamadi' }) } },
    } as never);

    await expect(signGeneratedDocumentView('org-1', 'doc-1')).rejects.toThrow('bulunamadi');
  });
});
