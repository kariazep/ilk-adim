// apps/web/tests/features/registration-forms-api.test.ts
// G46 Dalga B (Görev B2) — features/registration-forms/api.ts sözleşme
// testleri: RPC/`from` argümanları, snake_case → camelCase eşlemesi, hata
// yükseltme ve query key kararlılığı. Kaynak: docs/superpowers/plans/
// 2026-09-12-g46-belge-uretimi.md, Görev B2 Adım 1.
//
// NOT — bu dosya `features/registration-forms/api.ts`'i (Sonnet-A, Görev B1)
// tüketir. B1 bitmeden bu dosya İTHALAT AŞAMASINDA KIRMIZI kalabilir; bu
// BEKLENEN bir ara durumdur (ayar-rotalari-bekci.test.ts'teki "G55 Dalga 1" yorumunun doktrini
// AYNEN).
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/supabase', () => ({ supabase: { rpc: vi.fn(), from: vi.fn() } }));

import { supabase } from '../../src/lib/supabase';
import {
  fetchRegistrationFormData,
  fetchContractTerms,
  saveContractTerms,
  logGuardianTcknView,
  registrationFormKeys,
} from '../../src/features/registration-forms/api';

const rpc = vi.mocked(supabase.rpc);
const from = vi.mocked(supabase.from);

// `supabase.from('contract_terms').select(...).eq(...).order(...).order(...)`
// zincirini taklit eder — her ara adım zinciri döner, son adım `await`
// edilebilir olması için thenable'dır (gerçek supabase-js istemcisinin
// PostgrestBuilder davranışının AYNI ilkesi).
function fromChain(result: { data: unknown; error: unknown }) {
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    order: vi.fn(() => chain),
    then: (resolve: (v: typeof result) => void, reject?: (e: unknown) => void) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return chain;
}

describe('registration-forms api (G46 Dalga B)', () => {
  beforeEach(() => {
    rpc.mockReset();
    from.mockReset();
  });

  it('fetchRegistrationFormData: rpc p sözleşmesi + snake→camel eşleme; tckn/ucret/saglikRizaDurumu anahtarı yoksa alan YOK', async () => {
    rpc.mockResolvedValue({
      data: {
        form: 'acil-durum-formu',
        uretim_tarihi: '2026-09-12',
        egitim_yili: '2026-2027',
        okul: { ad: 'Okul', telefon: null, adres: null, sehir: 'Ankara', logo_url: null },
        cocuklar: [
          {
            id: 'c1',
            ad: 'Elif',
            soyad: 'Demir',
            dogum_tarihi: '2022-04-12',
            cinsiyet: 'female',
            sinif: 'Papatya',
            kayit_tarihi: '2026-09-01',
            gelis_donus: 'servis',
            servis_guzergahi: 'Hat 1',
            ozel_egitim: false,
            veliler: [
              {
                id: 'g1',
                ad_soyad: 'Ayşe',
                yakinlik: 'anne',
                birincil: true,
                yasal_temsilci: true,
                acil_sira: null,
                telefon: '0555',
                eposta: null,
                adres: null,
                meslek: null,
              },
            ],
            teslim_yetkilileri: [],
            kardesler: [{ ad: 'Can Demir', dogum_yili: 2024 }],
          },
        ],
      },
      error: null,
    } as never);

    const v = await fetchRegistrationFormData('org-1', 'acil-durum-formu', ['c1']);

    expect(rpc).toHaveBeenCalledWith('get_registration_form_data', {
      p: { organization_id: 'org-1', form: 'acil-durum-formu', child_ids: ['c1'] },
    });
    expect(v.cocuklar[0].veliler[0]).not.toHaveProperty('tckn');
    expect(v.cocuklar[0]).not.toHaveProperty('ucret');
    expect(v.cocuklar[0]).not.toHaveProperty('saglikRizaDurumu');
    expect(v.cocuklar[0].kardesler[0]).toEqual({ ad: 'Can Demir', dogumYili: 2024 });
    expect(v.sozlesmeOzelHususlar).toBeNull();
  });

  it('sözleşme çıktısı: tckn/ucret/sozlesme_ozel_hususlar eşlenir (tutarlar String\'e çevrilir)', async () => {
    rpc.mockResolvedValue({
      data: {
        form: 'veli-sozlesmesi',
        uretim_tarihi: '2026-09-12',
        egitim_yili: '2026-2027',
        okul: { ad: 'Okul', telefon: null, adres: null, sehir: null, logo_url: null },
        cocuklar: [
          {
            id: 'c1',
            ad: 'Elif',
            soyad: 'Demir',
            dogum_tarihi: '2022-04-12',
            cinsiyet: null,
            sinif: null,
            kayit_tarihi: '2026-09-01',
            gelis_donus: 'aile',
            servis_guzergahi: null,
            ozel_egitim: false,
            veliler: [
              {
                id: 'g1',
                ad_soyad: 'Ayşe',
                yakinlik: 'anne',
                birincil: true,
                yasal_temsilci: true,
                acil_sira: null,
                telefon: '0555',
                eposta: null,
                adres: null,
                meslek: null,
                tckn: '10000000146',
              },
            ],
            teslim_yetkilileri: [],
            kardesler: [],
            ucret: {
              plan: { ad: 'Aylık', tutar: 5000, para_birimi: 'TRY', donem: 'monthly' },
              aylik: 5000,
              taksitler: [{ vade: '2026-09-05', tutar: 5000, durum: 'paid' }],
              toplam: 5000,
            },
          },
        ],
        sozlesme_ozel_hususlar: { surum: 'v1', icerik: 'Madde', yayinlandi_at: '2026-09-01T00:00:00Z' },
      },
      error: null,
    } as never);

    const v = await fetchRegistrationFormData('org-1', 'veli-sozlesmesi', ['c1']);

    expect(v.cocuklar[0].veliler[0].tckn).toBe('10000000146');
    expect(v.cocuklar[0].ucret?.plan?.donem).toBe('monthly');
    expect(v.cocuklar[0].ucret?.aylik).toBe('5000');
    expect(v.cocuklar[0].ucret?.taksitler[0]).toEqual({ vade: '2026-09-05', tutar: '5000', durum: 'paid' });
    expect(v.sozlesmeOzelHususlar).toEqual({ surum: 'v1', icerik: 'Madde', yayinlandiAt: '2026-09-01T00:00:00Z' });
    // G89-A (K5) — ham gövdede `duzeltmeler` anahtarı YOKSA `[]` döner
    // (RPC'nin eski/tanımsız-plan gövdesiyle geriye uyum).
    expect(v.cocuklar[0].ucret?.duzeltmeler).toEqual([]);
  });

  // G89-A (K5, spec §1.1) — `ucret.duzeltmeler` [{tur,ad,hesap,deger}] eşlemesi;
  // `deger` JSON SAYI gelir → String()'e çevrilir (dosya başı "tutarlar
  // String'e çevrilir" sözleşmesiyle TUTARLI).
  it('sözleşme çıktısı: ucret.duzeltmeler eşlenir (deger String\'e çevrilir)', async () => {
    rpc.mockResolvedValue({
      data: {
        form: 'veli-sozlesmesi',
        uretim_tarihi: '2026-09-12',
        egitim_yili: '2026-2027',
        okul: { ad: 'Okul', telefon: null, adres: null, sehir: null, logo_url: null },
        cocuklar: [
          {
            id: 'c1',
            ad: 'Elif',
            soyad: 'Demir',
            dogum_tarihi: '2022-04-12',
            cinsiyet: null,
            sinif: null,
            kayit_tarihi: '2026-09-01',
            gelis_donus: 'aile',
            servis_guzergahi: null,
            ozel_egitim: false,
            veliler: [],
            teslim_yetkilileri: [],
            kardesler: [],
            ucret: {
              plan: { ad: 'Aylık', tutar: 5000, para_birimi: 'TRY', donem: 'monthly' },
              aylik: 4500,
              taksitler: [],
              toplam: 4500,
              duzeltmeler: [
                { tur: 'indirim', ad: 'Kardeş indirimi', hesap: 'yuzde', deger: 10 },
                { tur: 'ek_kalem', ad: 'Yemek', hesap: 'tutar', deger: 500 },
              ],
            },
          },
        ],
        sozlesme_ozel_hususlar: null,
      },
      error: null,
    } as never);

    const v = await fetchRegistrationFormData('org-1', 'veli-sozlesmesi', ['c1']);

    expect(v.cocuklar[0].ucret?.duzeltmeler).toEqual([
      { tur: 'indirim', ad: 'Kardeş indirimi', hesap: 'yuzde', deger: '10' },
      { tur: 'ek_kalem', ad: 'Yemek', hesap: 'tutar', deger: '500' },
    ]);
  });

  it('rpc hatası Error(message) olarak yükselir', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'bulunamadi' } } as never);

    await expect(fetchRegistrationFormData('org-1', 'acil-durum-formu', ['c1'])).rejects.toThrow('bulunamadi');
  });

  it('fetchContractTerms: from(contract_terms) zinciri + yayinlandi_at → yayinlandiAt eşlemesi', async () => {
    const chain = fromChain({
      data: [{ id: 'ct-1', surum: 'v2', icerik: 'Madde A', yayinlandi_at: '2026-09-01T00:00:00Z' }],
      error: null,
    });
    from.mockReturnValue(chain as never);

    const rows = await fetchContractTerms('org-1');

    expect(from).toHaveBeenCalledWith('contract_terms');
    expect(chain.select).toHaveBeenCalledWith('id,surum,icerik,yayinlandi_at');
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(chain.order).toHaveBeenNthCalledWith(1, 'yayinlandi_at', { ascending: false });
    expect(chain.order).toHaveBeenNthCalledWith(2, 'id', { ascending: false });
    expect(rows).toEqual([{ id: 'ct-1', surum: 'v2', icerik: 'Madde A', yayinlandiAt: '2026-09-01T00:00:00Z' }]);
  });

  it('saveContractTerms camelCase p ile çağrılır; logGuardianTcknView log_pii_view guardian×national_id argümanları taşır', async () => {
    rpc.mockResolvedValue({ data: 'id-1', error: null } as never);
    await expect(saveContractTerms({ organizationId: 'org-1', surum: 'v1', icerik: 'x' })).resolves.toBe('id-1');
    expect(rpc).toHaveBeenCalledWith('save_contract_terms', { p: { organizationId: 'org-1', surum: 'v1', icerik: 'x' } });

    rpc.mockResolvedValue({ data: null, error: null } as never);
    await logGuardianTcknView('org-1', 'g1');
    expect(rpc).toHaveBeenCalledWith('log_pii_view', {
      p_org: 'org-1',
      p_entity_type: 'guardian',
      p_entity_id: 'g1',
      p_field: 'national_id',
    });
  });

  it('registrationFormKeys.form çocuk id sırasından bağımsızdır', () => {
    expect(registrationFormKeys.form('o', 'acil-durum-formu', ['b', 'a'])).toEqual(
      registrationFormKeys.form('o', 'acil-durum-formu', ['a', 'b']),
    );
  });
});
