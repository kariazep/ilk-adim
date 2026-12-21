// apps/web/tests/features/children/import/use-ice-aktar.test.tsx — G64-C
// Sonnet-B + G85-A-D1. `useIceAktar` hook'unun durum makinesi: dosya seçimi →
// istemci doğrulaması → sunucu önizlemesi (dry_run) → yazma (idempotency-key
// ile) → sonuç. `dogrula.ts` DİSKTE (Sonnet-A işi kapandı) — bu yüzden onun
// mock'u da (aşağıda) `importOriginal` ile KISMİ mock'lanır: yalnız
// satirlariDogrula/sunucuSonucunuBirlestir/ozetHesapla/iceAktarKilidi sahte,
// `partileriOlustur`/`guncellenecekSayisi` GERÇEK uygulamalarıyla gelir (saf,
// I/O yok — use-ice-aktar.ts bu ikisini artık `./dogrula`'dan import eder, tek
// kaynak). `ayristir.ts` mock'u FABRİKALI KALIR (dokunulmadı).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { ImportDenemeSonucu, ImportYazmaSonucu } from '@shared/children-import';
import { IMPORT_DOSYA_SATIR_TAVAN } from '@shared/children-import';
import type { HamSatir, OnizlemeSatiri } from '../../../../src/features/children/import/tipler';

vi.mock('../../../../src/features/children/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../../src/features/children/api')>();
  return { ...actual, importChildren: vi.fn() };
});
// `ayristir.ts` mock'u FABRİKALI kalır — dosya-okuma I/O'su içerdiğinden
// gerçek uygulaması istenmez.
vi.mock('../../../../src/features/children/import/ayristir', () => ({
  dosyayiAyristir: vi.fn(),
  etiketAnahtari: vi.fn(),
}));
vi.mock('../../../../src/features/children/import/dogrula', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../../src/features/children/import/dogrula')>();
  return {
    ...actual,
    satirlariDogrula: vi.fn(),
    sunucuSonucunuBirlestir: vi.fn(),
    ozetHesapla: vi.fn(),
    iceAktarKilidi: vi.fn(),
  };
});
vi.mock('../../../../src/components/ui/toast', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

import { importChildren, childrenKeys } from '../../../../src/features/children/api';
import { dosyayiAyristir } from '../../../../src/features/children/import/ayristir';
import {
  satirlariDogrula,
  sunucuSonucunuBirlestir,
  ozetHesapla,
  iceAktarKilidi,
} from '../../../../src/features/children/import/dogrula';
import { toast } from '../../../../src/components/ui/toast';
import { CHILDREN_METIN, mapChildError } from '../../../../src/features/children/messages';
import { useIceAktar } from '../../../../src/features/children/import/use-ice-aktar';

const mockedImportChildren = vi.mocked(importChildren);
const mockedDosyayiAyristir = vi.mocked(dosyayiAyristir);
const mockedSatirlariDogrula = vi.mocked(satirlariDogrula);
const mockedSunucuSonucunuBirlestir = vi.mocked(sunucuSonucunuBirlestir);
const mockedOzetHesapla = vi.mocked(ozetHesapla);
const mockedIceAktarKilidi = vi.mocked(iceAktarKilidi);
const mockedToastError = vi.mocked(toast.error);

function hamSatir(index: number): HamSatir {
  return { index, hucreler: { ad: 'Ayşe', soyad: 'Yılmaz' } };
}

function onizlemeSatiri(overrides: Partial<OnizlemeSatiri> = {}): OnizlemeSatiri {
  return {
    index: 2,
    ozet: { adSoyad: 'Ayşe Yılmaz', dogumTarihi: '2020-01-01', sinif: 'Lale', veli1: 'Elif Yılmaz', veli2: '' },
    durum: 'hazir',
    hatalar: [],
    rpc: {
      index: 2,
      child: { first_name: 'Ayşe', last_name: 'Yılmaz', birth_date: '2020-01-01', gender: null, class_ref: 'Lale' },
      guardians: [
        { full_name: 'Elif Yılmaz', phone: '05551234567', email: null, relation: 'anne', is_primary: true, is_legal_representative: true },
      ],
    },
    ...overrides,
  };
}

function denemeSonucu(overrides: Partial<ImportDenemeSonucu> = {}): ImportDenemeSonucu {
  return {
    dry_run: true,
    yeni: 1,
    atlanan: 0,
    hatali: 0,
    kota: { limit: 150, aktif: 10, kalan: 140 },
    cok_kampuslu: false,
    satirlar: [],
    ...overrides,
  };
}

function ozetVarsayilan() {
  return { toplam: 1, hazir: 1, hatali: 0, zatenKayitli: 0 };
}

function wrapperWith(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

function kur(orgId = 'org-1') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const spy = vi.spyOn(client, 'invalidateQueries');
  const hook = renderHook(() => useIceAktar(orgId), { wrapper: wrapperWith(client) });
  return { ...hook, client, invalidateSpy: spy };
}

// Adım 2'ye ayrıştırma+doğrulama başarıyla geçiren ortak kurulum — birçok
// testte tekrarlanan "dosya seç" adımı.
async function dosyaSecOrtak(result: { current: ReturnType<typeof useIceAktar> }, satir = onizlemeSatiri()) {
  mockedDosyayiAyristir.mockResolvedValue({ tur: 'ok', satirlar: [hamSatir(2)] });
  mockedSatirlariDogrula.mockReturnValue([satir]);
  mockedOzetHesapla.mockReturnValue(ozetVarsayilan());
  mockedIceAktarKilidi.mockReturnValue(null);
  const file = new File(['x'], 'ogrenciler.xlsx');
  await act(async () => {
    await result.current.dosyaSec(file);
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  // Varsayılan geçişli (identity) birleştirme: testler ARASI real-timer
  // gecikmesiyle (dry-run fetch'i bir sonraki test başlamadan ÇÖZÜLMEYEBİLİR)
  // `useEffect` bu mock'u testin KENDİ `mockReturnValue`'unu kurmadan ÇAĞIRABİLİR
  // — bare `vi.fn()` `undefined` dönerse `durum.satirlar` bozulur (ampirik
  // bulgu). Yalnız birleştirmeyi AÇIKÇA test eden senaryolar kendi
  // `mockReturnValue`/`mockImplementation`'ını kurup bunu EZER.
  mockedSunucuSonucunuBirlestir.mockImplementation((satirlar) => satirlar);
});

describe('useIceAktar', () => {
  it('başlangıç durumu adım 1, satırlar boş', () => {
    const { result } = kur();
    expect(result.current.durum).toEqual({ adim: 1, satirlar: [] });
    expect(mockedImportChildren).not.toHaveBeenCalled();
  });

  it("dosyaSec → ayrıştırma 'ok' + istemci doğrulaması → importChildren dryRun:true ile ÇAĞRILIR, gövdede yalnız istemci-geçerli satırlar", async () => {
    const gecerli = onizlemeSatiri({ index: 2 });
    const gecersiz = onizlemeSatiri({ index: 3, durum: 'hata', hatalar: [{ alan: 'ad', kod: 'adKisa' }], rpc: undefined });
    mockedDosyayiAyristir.mockResolvedValue({ tur: 'ok', satirlar: [hamSatir(2), hamSatir(3)] });
    mockedSatirlariDogrula.mockReturnValue([gecerli, gecersiz]);
    mockedOzetHesapla.mockReturnValue({ toplam: 2, hazir: 1, hatali: 1, zatenKayitli: 0 });
    mockedIceAktarKilidi.mockReturnValue('hatali');
    mockedImportChildren.mockResolvedValue(denemeSonucu());

    const { result } = kur();
    const file = new File(['x'], 'ogrenciler.xlsx');
    await act(async () => {
      await result.current.dosyaSec(file);
    });

    expect(mockedDosyayiAyristir).toHaveBeenCalledWith(file, IMPORT_DOSYA_SATIR_TAVAN);
    expect(mockedSatirlariDogrula).toHaveBeenCalledWith([hamSatir(2), hamSatir(3)]);
    expect(result.current.durum.adim).toBe(2);
    expect(result.current.durum.satirlar).toEqual([gecerli, gecersiz]);
    expect(typeof result.current.durum.idempotencyKey).toBe('string');

    // G88-B DÜZELTME TURU 1 (kritik bulgu) — NEGATİF regresyon KORUNUR: `gecerli`
    // fixture'ının aidat_plani_ref'i YOK (planliSatirVar false) → dry_run
    // gövdesine aidatVade EKLENMEZ (effectiveAidatVade null). Planlı satır VARKEN
    // aidatVade'in EKLENDİĞİ pozitif senaryo aşağıdaki G88-B describe bloğunda.
    await waitFor(() =>
      expect(mockedImportChildren).toHaveBeenCalledWith({
        organizationId: 'org-1',
        dryRun: true,
        rows: [gecerli.rpc],
      }),
    );
  });

  it('deneme başarıyla dönünce satırlar birleştirilir (sunucuSonucunuBirlestir), kilit güncellenir, idempotencyKey UUID biçiminde', async () => {
    const gecerli = onizlemeSatiri({ index: 2 });
    const birlesik = onizlemeSatiri({ index: 2, durum: 'hazir' });
    const deneme = denemeSonucu({ satirlar: [{ index: 2, durum: 'yeni' }] });
    mockedSunucuSonucunuBirlestir.mockReturnValue([birlesik]);
    mockedImportChildren.mockResolvedValue(deneme);
    const { result } = kur();
    await dosyaSecOrtak(result, gecerli);

    await waitFor(() => expect(mockedSunucuSonucunuBirlestir).toHaveBeenCalledWith([gecerli], deneme));
    await waitFor(() => expect(result.current.durum.satirlar).toEqual([birlesik]));
    expect(result.current.durum.deneme).toEqual(deneme);
    expect(result.current.kilit).toBeNull();
    expect(result.current.durum.idempotencyKey).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });

  it("iceAktar → importChildren dryRun:false AYNI idempotencyKey ile; başarıda adım 3, sonuc dolu, invalidateQueries childrenKeys.all(org) ile çağrılır", async () => {
    mockedImportChildren.mockResolvedValue(denemeSonucu());
    mockedSunucuSonucunuBirlestir.mockImplementation((satirlar) => satirlar);
    const { result, invalidateSpy } = kur();
    await dosyaSecOrtak(result);
    await waitFor(() => expect(result.current.kilit).toBeNull());
    const key = result.current.durum.idempotencyKey;

    const yazmaSonuc: ImportYazmaSonucu = { dry_run: false, eklenen: 1, atlanan: 0 };
    mockedImportChildren.mockResolvedValueOnce(yazmaSonuc);

    act(() => {
      result.current.iceAktar();
    });

    await waitFor(() => expect(result.current.durum.adim).toBe(3));
    expect(result.current.durum.sonuc).toEqual(yazmaSonuc);
    expect(mockedImportChildren).toHaveBeenLastCalledWith(
      { organizationId: 'org-1', dryRun: false, rows: [onizlemeSatiri().rpc] },
      { idempotencyKey: key },
    );
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: childrenKeys.all('org-1') });
  });

  it('iceAktar başarıyla tamamlanınca adım patikası 3/3 gösterir (adimlar dizisinin ÜÇÜ de tamam)', async () => {
    mockedImportChildren.mockResolvedValue(denemeSonucu());
    mockedSunucuSonucunuBirlestir.mockImplementation((satirlar) => satirlar);
    const { result } = kur();
    await dosyaSecOrtak(result);
    await waitFor(() => expect(result.current.kilit).toBeNull());

    const yazmaSonuc: ImportYazmaSonucu = { dry_run: false, eklenen: 1, atlanan: 0 };
    mockedImportChildren.mockResolvedValueOnce(yazmaSonuc);

    act(() => {
      result.current.iceAktar();
    });

    await waitFor(() => expect(result.current.durum.adim).toBe(3));
    expect(result.current.adimlar).toHaveLength(3);
    expect(result.current.adimlar.every((a) => a.durum === 'tamam')).toBe(true);
  });

  it("yazma 'gecersiz_girdi' ile reddedilirse → toast(hataToast.listeDegisti) + deneme yeniden çağrılır (2. kez), idempotencyKey AYNI kalır", async () => {
    mockedImportChildren.mockResolvedValue(denemeSonucu());
    mockedSunucuSonucunuBirlestir.mockImplementation((satirlar) => satirlar);
    const { result } = kur();
    await dosyaSecOrtak(result);
    await waitFor(() => expect(mockedImportChildren).toHaveBeenCalledTimes(1));
    const key = result.current.durum.idempotencyKey;

    mockedImportChildren.mockRejectedValueOnce(new Error('gecersiz_girdi'));

    act(() => {
      result.current.iceAktar();
    });

    await waitFor(() =>
      expect(mockedToastError).toHaveBeenCalledWith(CHILDREN_METIN.iceAktar.hataToast.listeDegisti),
    );
    await waitFor(() => expect(mockedImportChildren).toHaveBeenCalledTimes(3));
    expect(mockedImportChildren).toHaveBeenNthCalledWith(3, {
      organizationId: 'org-1',
      dryRun: true,
      rows: [onizlemeSatiri().rpc],
    });
    expect(result.current.durum.idempotencyKey).toBe(key);
  });

  it("yazma iş kuralı hatasıyla ('yetkisiz') reddedilirse → toast metni mapChildError çıktısı, deneme yeniden ÇAĞRILMAZ", async () => {
    mockedImportChildren.mockResolvedValue(denemeSonucu());
    mockedSunucuSonucunuBirlestir.mockImplementation((satirlar) => satirlar);
    const { result } = kur();
    await dosyaSecOrtak(result);
    await waitFor(() => expect(mockedImportChildren).toHaveBeenCalledTimes(1));

    mockedImportChildren.mockRejectedValueOnce(new Error('yetkisiz'));

    act(() => {
      result.current.iceAktar();
    });

    await waitFor(() =>
      expect(mockedToastError).toHaveBeenCalledWith(mapChildError(new Error('yetkisiz'))),
    );
    // Yalnız başlangıç denemesi (1) + reddedilen yazma (1) = 2; refetch YOK.
    expect(mockedImportChildren).toHaveBeenCalledTimes(2);
  });

  it('sifirla → adım 1 + idempotencyKey sıfırlanır', async () => {
    mockedImportChildren.mockResolvedValue(denemeSonucu());
    mockedSunucuSonucunuBirlestir.mockImplementation((satirlar) => satirlar);
    const { result } = kur();
    await dosyaSecOrtak(result);
    expect(result.current.durum.adim).toBe(2);

    act(() => {
      result.current.sifirla();
    });

    expect(result.current.durum).toEqual({ adim: 1, satirlar: [] });
  });

  it("ayrıştırma 'hata/sutunEksik' → durum.dosyaHatasi set edilir, deneme (importChildren) ÇAĞRILMAZ", async () => {
    mockedDosyayiAyristir.mockResolvedValue({ tur: 'hata', kod: 'sutunEksik', eksikBasliklar: ['Soyad'] });
    const { result } = kur();
    const file = new File(['x'], 'bozuk.xlsx');

    await act(async () => {
      await result.current.dosyaSec(file);
    });

    expect(result.current.durum).toEqual({
      adim: 2,
      dosyaAdi: 'bozuk.xlsx',
      dosyaHatasi: { kod: 'sutunEksik', eksikBasliklar: ['Soyad'] },
      satirlar: [],
    });
    expect(mockedSatirlariDogrula).not.toHaveBeenCalled();
    expect(mockedImportChildren).not.toHaveBeenCalled();
  });

  it("yazmada Error('bilinmeyen') ilk denemede → otomatik 1 yeniden deneme, importChildren 2 kez dryRun:false AYNI idempotencyKey ile çağrılır", async () => {
    mockedImportChildren.mockResolvedValue(denemeSonucu());
    mockedSunucuSonucunuBirlestir.mockImplementation((satirlar) => satirlar);
    const { result } = kur();
    await dosyaSecOrtak(result);
    await waitFor(() => expect(mockedImportChildren).toHaveBeenCalledTimes(1));
    const key = result.current.durum.idempotencyKey;

    mockedImportChildren.mockRejectedValueOnce(new Error('bilinmeyen'));
    const yazmaSonuc: ImportYazmaSonucu = { dry_run: false, eklenen: 1, atlanan: 0 };
    mockedImportChildren.mockResolvedValueOnce(yazmaSonuc);

    act(() => {
      result.current.iceAktar();
    });

    await waitFor(() => expect(result.current.durum.adim).toBe(3));
    expect(mockedToastError).not.toHaveBeenCalled();

    const yazmaCagrilari = mockedImportChildren.mock.calls.filter(
      (call) => (call[0] as { dryRun: boolean }).dryRun === false,
    );
    expect(yazmaCagrilari).toHaveLength(2);
    expect(yazmaCagrilari[0][1]).toEqual({ idempotencyKey: key });
    expect(yazmaCagrilari[1][1]).toEqual({ idempotencyKey: key });
  });

  // G88-B (K3) — planliSatirVar + aidatVade kilidi. DÜZELTME TURU 1 (2 bulgu):
  // kritik — dry_run RPC'nin (20260924130000_g88_ice_aktarma_servis_aidat.sql:393) koşulsuz vade zorunluluğu
  // yüzünden planlı satırda önizleme hiç dönmeden çöküyordu; yüksek — aidat
  // özelliği kapalıyken kilit çıkışsız kalıyordu (DatePicker gizli, kilit
  // kalkmıyordu). Aşağıdaki testler İKİSİNİ de kırmızı-önce doğrular.
  describe('G88-B — aidatVade/planliSatirVar/aidatFatura/aidatOzellikKapali', () => {
    function planliSatir(overrides: Partial<OnizlemeSatiri> = {}): OnizlemeSatiri {
      const varsayilan = onizlemeSatiri();
      return onizlemeSatiri({
        rpc: { ...varsayilan.rpc!, child: { ...varsayilan.rpc!.child, aidat_plani_ref: 'plan-1' } },
        ...overrides,
      });
    }

    it('aidat_plani_ref dolu satır varsa planliSatirVar true; iceAktarKilidi vadeGerekli=true ile çağrılır (aidatVade null)', async () => {
      mockedImportChildren.mockResolvedValue(denemeSonucu());
      mockedSunucuSonucunuBirlestir.mockImplementation((satirlar) => satirlar);
      const { result } = kur();
      await dosyaSecOrtak(result, planliSatir());

      expect(result.current.planliSatirVar).toBe(true);
      expect(mockedIceAktarKilidi).toHaveBeenCalledWith(ozetVarsayilan(), 0, true);
    });

    it("NEGATİF — planlı satır YOKKEN (varsayılan onizlemeSatiri) planliSatirVar false, iceAktarKilidi vadeGerekli=false ile çağrılır", async () => {
      mockedImportChildren.mockResolvedValue(denemeSonucu());
      mockedSunucuSonucunuBirlestir.mockImplementation((satirlar) => satirlar);
      const { result } = kur();
      await dosyaSecOrtak(result);

      expect(result.current.planliSatirVar).toBe(false);
      expect(mockedIceAktarKilidi).toHaveBeenCalledWith(ozetVarsayilan(), 0, false);
    });

    it("DÜZELTME TURU 1 (kritik bulgu) — planlı satır varsa VE kullanıcı henüz vade seçmediyse dry_run gövdesine varsayılan (bugün, ISO 'YYYY-MM-DD') aidatVade EKLENİR — RPC'nin koşulsuz vade zorunluluğu dry_run'da da geçerli, aksi hâlde önizleme hiç dönmeden 'gecersiz_girdi' ile çöker", async () => {
      mockedImportChildren.mockResolvedValue(denemeSonucu({ aidat_fatura: 1 }));
      mockedSunucuSonucunuBirlestir.mockImplementation((satirlar) => satirlar);
      const { result } = kur();
      await dosyaSecOrtak(result, planliSatir());

      await waitFor(() => expect(mockedImportChildren).toHaveBeenCalled());
      const ilkGovde = mockedImportChildren.mock.calls[0][0] as { dryRun: boolean; aidatVade?: string };
      expect(ilkGovde.dryRun).toBe(true);
      expect(ilkGovde.aidatVade).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it("DÜZELTME TURU 1 (yüksek bulgu) — aidat özelliği KAPALIYKEN (aidat_ozellik_kapali:true) planlı satır olsa da iceAktarKilidi vadeGerekli=false ile çağrılır (aidatVade hâlâ null) — kilit ÇIKIŞSIZ KALMAZ", async () => {
      const deneme = denemeSonucu({ aidat_fatura: 1, aidat_ozellik_kapali: true });
      mockedImportChildren.mockResolvedValue(deneme);
      mockedSunucuSonucunuBirlestir.mockImplementation((satirlar) => satirlar);
      const { result } = kur();
      await dosyaSecOrtak(result, planliSatir());

      await waitFor(() => expect(result.current.durum.deneme).toEqual(deneme));
      expect(result.current.aidatOzellikKapali).toBe(true);
      expect(result.current.aidatVade).toBeNull();
      // deneme çözüldükten SONRA da kilit hesabı AYNI üç argümanla (özet,
      // güncellenecek, vadeGerekli) yapılır — kalanKota kilit hesabına GİRMEZ.
      expect(mockedIceAktarKilidi).toHaveBeenLastCalledWith(ozetVarsayilan(), 0, false);
    });

    it("DÜZELTME TURU 1 (yüksek bulgu, devamı) — aidat özelliği KAPALIYKEN kilit yokken iceAktar çağrılırsa YAZMA gövdesine de varsayılan (bugün) aidatVade eklenir — RPC yazmada da vade zorunlu kılar (20260924130000_g88_ice_aktarma_servis_aidat.sql:393 — dry_run'a özel değil), aksi hâlde yazma sunucuda çöker", async () => {
      const deneme = denemeSonucu({ aidat_fatura: 1, aidat_ozellik_kapali: true });
      mockedImportChildren.mockResolvedValue(deneme);
      mockedSunucuSonucunuBirlestir.mockImplementation((satirlar) => satirlar);
      mockedIceAktarKilidi.mockReturnValue(null); // aidatOzellikKapali true ⇒ vadeGerekli false ⇒ kilit yok
      const { result } = kur();
      await dosyaSecOrtak(result, planliSatir());
      await waitFor(() => expect(result.current.kilit).toBeNull());
      expect(result.current.aidatVade).toBeNull();

      const yazmaSonuc: ImportYazmaSonucu = { dry_run: false, eklenen: 1, atlanan: 0 };
      mockedImportChildren.mockResolvedValueOnce(yazmaSonuc);
      const key = result.current.durum.idempotencyKey;

      act(() => {
        result.current.iceAktar();
      });

      await waitFor(() => expect(result.current.durum.adim).toBe(3));
      const sonCagrilar = mockedImportChildren.mock.calls;
      const sonCagri = sonCagrilar[sonCagrilar.length - 1];
      const sonGovde = sonCagri[0] as { dryRun: boolean; aidatVade?: string };
      expect(sonGovde.dryRun).toBe(false);
      expect(sonGovde.aidatVade).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(sonCagri[1]).toEqual({ idempotencyKey: key });
    });

    it('setAidatVade sonrası iceAktar → importChildren gövdesinde aidatVade (kullanıcının AÇIKÇA SEÇTİĞİ değer, varsayılan DEĞİL) taşınır', async () => {
      const planli = planliSatir();
      mockedImportChildren.mockResolvedValue(denemeSonucu());
      mockedSunucuSonucunuBirlestir.mockImplementation((satirlar) => satirlar);
      mockedIceAktarKilidi.mockReturnValue(null);
      const { result } = kur();
      await dosyaSecOrtak(result, planli);
      await waitFor(() => expect(result.current.kilit).toBeNull());

      act(() => {
        result.current.setAidatVade('2026-10-01');
      });
      expect(result.current.aidatVade).toBe('2026-10-01');

      const yazmaSonuc: ImportYazmaSonucu = { dry_run: false, eklenen: 1, atlanan: 0 };
      mockedImportChildren.mockResolvedValueOnce(yazmaSonuc);
      const key = result.current.durum.idempotencyKey;

      act(() => {
        result.current.iceAktar();
      });

      await waitFor(() => expect(result.current.durum.adim).toBe(3));
      expect(mockedImportChildren).toHaveBeenLastCalledWith(
        { organizationId: 'org-1', dryRun: false, rows: [planli.rpc], aidatVade: '2026-10-01' },
        { idempotencyKey: key },
      );
    });

    it('NEGATİF — planlı satır YOKKEN aidatVade set edilmezse (null) importChildren gövdesinde (ne dry_run ne yazma) aidatVade anahtarı YOK', async () => {
      mockedImportChildren.mockResolvedValue(denemeSonucu());
      mockedSunucuSonucunuBirlestir.mockImplementation((satirlar) => satirlar);
      mockedIceAktarKilidi.mockReturnValue(null);
      const { result } = kur();
      await dosyaSecOrtak(result);
      await waitFor(() => expect(result.current.kilit).toBeNull());
      expect(result.current.aidatVade).toBeNull();

      for (const [govde] of mockedImportChildren.mock.calls) {
        expect(govde as object).not.toHaveProperty('aidatVade');
      }

      const yazmaSonuc: ImportYazmaSonucu = { dry_run: false, eklenen: 1, atlanan: 0 };
      mockedImportChildren.mockResolvedValueOnce(yazmaSonuc);
      const key = result.current.durum.idempotencyKey;

      act(() => {
        result.current.iceAktar();
      });

      await waitFor(() => expect(result.current.durum.adim).toBe(3));
      expect(mockedImportChildren).toHaveBeenLastCalledWith(
        { organizationId: 'org-1', dryRun: false, rows: [onizlemeSatiri().rpc] },
        { idempotencyKey: key },
      );
    });

    it('aidatFatura/aidatOzellikKapali deneme sonucundan okunur', async () => {
      const deneme = denemeSonucu({ aidat_fatura: 3, aidat_ozellik_kapali: true });
      mockedImportChildren.mockResolvedValue(deneme);
      mockedSunucuSonucunuBirlestir.mockImplementation((satirlar) => satirlar);
      const { result } = kur();
      await dosyaSecOrtak(result);

      await waitFor(() => expect(result.current.durum.deneme).toEqual(deneme));
      expect(result.current.aidatFatura).toBe(3);
      expect(result.current.aidatOzellikKapali).toBe(true);
    });

    it('deneme sonucu yokken (henüz dönmedi) aidatFatura 0, aidatOzellikKapali false varsayılanı', () => {
      const { result } = kur();
      expect(result.current.aidatFatura).toBe(0);
      expect(result.current.aidatOzellikKapali).toBe(false);
    });
  });
});
