import { supabase } from '../../lib/supabase';
import type { FeeAdjustmentHesap, FeeAdjustmentTur, FeePeriod } from '@shared/fees';
import type { KayitFormuSlug } from '@shared/documents';

// features/registration-forms/api.ts — G46 Dalga B Görev B1 Adım 2.
// `features/documents/api.ts` `fetchDocumentCompliance` kalıbı (rpc + `data as` eşleme).
// Sözleşme spec §4.3/§4.4 (design doc) + plan Görev B1 Adım 2 BİREBİR.

export type KayitFormuTuru = KayitFormuSlug;
export type SaglikRizaDurumu = 'gecerli' | 'bayat' | 'yok';

export interface KayitFormuOkul {
  ad: string;
  telefon: string | null;
  adres: string | null;
  sehir: string | null;
  logoUrl: string | null;
}

export interface KayitFormuVeli {
  id: string;
  adSoyad: string;
  yakinlik: string;
  birincil: boolean;
  yasalTemsilci: boolean;
  acilSira: number | null;
  telefon: string;
  eposta: string | null;
  adres: string | null;
  meslek: string | null;
  // E4: yalnız form='veli-sozlesmesi' çıktısında döner — anahtar yoksa alan
  // HİÇ eklenmez (undefined ≠ null, veliEsle bkz.).
  tckn?: string | null;
}

export interface KayitFormuTeslimYetkilisi {
  ad: string;
  yakinlik: string;
  telefon: string;
}

export interface KayitFormuKardes {
  ad: string;
  dogumYili: number;
}

export interface KayitFormuSaglik {
  kanGrubu: string | null;
  alerjiler: string[];
  alerjiNotu: string | null;
  hastaliklar: string[];
  diyetNotu: string | null;
  ilacNotu: string | null;
  acilNotu: string | null;
  ozelDurum: string | null;
}

export interface KayitFormuUcretPlan {
  ad: string;
  tutar: string;
  paraBirimi: string;
  donem: FeePeriod;
}

export interface KayitFormuTaksit {
  vade: string;
  tutar: string;
  durum: string;
}

// G89-A (spec K5) — çocuğun aktif indirim/ek kalem tanımları (`fee_adjustments`,
// yıl penceresine uyanlar). `deger` PostgREST'ten JSON SAYI gelir (`ucret`ın
// diğer tutar alanları GİBİ istemcide String()'e çevrilir — dosya başı
// "tutarlar String'e çevrilir" sözleşmesiyle TUTARLI).
export interface KayitFormuDuzeltme {
  tur: FeeAdjustmentTur;
  ad: string;
  hesap: FeeAdjustmentHesap;
  deger: string;
}

export interface KayitFormuUcret {
  plan: KayitFormuUcretPlan | null;
  aylik: string | null;
  taksitler: KayitFormuTaksit[];
  toplam: string;
  // G89-B — ZORUNLU (Dalga A'nın OPSİYONEL kararının devri): `cocukEsle`
  // anahtar yoksa (eski RPC gövdesi) zaten `[]` yazıyor (AŞAĞI bkz.) — bu
  // yüzden çıktı HER ZAMAN dolu bir dizidir, tip de bunu YANSITIR. Tüketiciler
  // (`veli-sozlesmesi.tsx`) `u.duzeltmeler ?? []` okumaya DEVAM EDER (artık
  // gereksiz ama zararsız bir güvenlik ağı — o dosya KAPSAM DIŞI, dokunulmadı).
  duzeltmeler: KayitFormuDuzeltme[];
}

export interface KayitFormuCocuk {
  id: string;
  ad: string;
  soyad: string;
  dogumTarihi: string;
  cinsiyet: string | null;
  sinif: string | null;
  kayitTarihi: string;
  gelisDonus: 'servis' | 'aile';
  servisGuzergahi: string | null;
  ozelEgitim: boolean;
  veliler: KayitFormuVeli[];
  teslimYetkilileri: KayitFormuTeslimYetkilisi[];
  kardesler: KayitFormuKardes[];
  // E2/E13: yalnız ilgili formda döner (ogrenci-bilgi-formu → saglik*,
  // veli-sozlesmesi → ucret) — anahtar yoksa alan HİÇ eklenmez.
  saglikRizaDurumu?: SaglikRizaDurumu;
  saglik?: KayitFormuSaglik | null;
  ucret?: KayitFormuUcret | null;
}

export interface KayitFormuOzelHususlar {
  surum: string;
  icerik: string;
  yayinlandiAt: string;
}

export interface KayitFormuVerisi {
  form: KayitFormuTuru;
  uretimTarihi: string;
  egitimYili: string;
  okul: KayitFormuOkul;
  cocuklar: KayitFormuCocuk[];
  sozlesmeOzelHususlar: KayitFormuOzelHususlar | null;
}

export const registrationFormKeys = {
  all: (orgId: string) => ['org', orgId, 'registration-forms'] as const,
  form: (orgId: string, form: KayitFormuTuru, childIds: readonly string[]) =>
    ['org', orgId, 'registration-forms', 'form', form, [...childIds].sort().join(',')] as const,
  contractTerms: (orgId: string) => ['org', orgId, 'registration-forms', 'contract-terms'] as const,
};

function veliEsle(v: Record<string, unknown>): KayitFormuVeli {
  const veli: KayitFormuVeli = {
    id: v.id as string,
    adSoyad: v.ad_soyad as string,
    yakinlik: v.yakinlik as string,
    birincil: Boolean(v.birincil),
    yasalTemsilci: Boolean(v.yasal_temsilci),
    acilSira: (v.acil_sira as number | null) ?? null,
    telefon: v.telefon as string,
    eposta: (v.eposta as string | null) ?? null,
    adres: (v.adres as string | null) ?? null,
    meslek: (v.meslek as string | null) ?? null,
  };
  // E4: anahtar YALNIZ sözleşmede döner — yoksa alan hiç eklenmez (undefined ≠ null).
  if ('tckn' in v) veli.tckn = (v.tckn as string | null) ?? null;
  return veli;
}

function cocukEsle(c: Record<string, unknown>): KayitFormuCocuk {
  const cocuk: KayitFormuCocuk = {
    id: c.id as string,
    ad: c.ad as string,
    soyad: c.soyad as string,
    dogumTarihi: c.dogum_tarihi as string,
    cinsiyet: (c.cinsiyet as string | null) ?? null,
    sinif: (c.sinif as string | null) ?? null,
    kayitTarihi: c.kayit_tarihi as string,
    gelisDonus: c.gelis_donus as 'servis' | 'aile',
    servisGuzergahi: (c.servis_guzergahi as string | null) ?? null,
    ozelEgitim: Boolean(c.ozel_egitim),
    veliler: ((c.veliler as Record<string, unknown>[]) ?? []).map(veliEsle),
    teslimYetkilileri: ((c.teslim_yetkilileri as Record<string, unknown>[]) ?? []).map((t) => ({
      ad: t.ad as string,
      yakinlik: t.yakinlik as string,
      telefon: t.telefon as string,
    })),
    kardesler: ((c.kardesler as Record<string, unknown>[]) ?? []).map((k) => ({
      ad: k.ad as string,
      dogumYili: Number(k.dogum_yili),
    })),
  };
  if ('saglik_riza_durumu' in c) {
    cocuk.saglikRizaDurumu = c.saglik_riza_durumu as SaglikRizaDurumu;
    const s = c.saglik as Record<string, unknown> | null;
    cocuk.saglik = s
      ? {
          kanGrubu: (s.kan_grubu as string | null) ?? null,
          alerjiler: (s.alerjiler as string[]) ?? [],
          alerjiNotu: (s.alerji_notu as string | null) ?? null,
          hastaliklar: (s.hastaliklar as string[]) ?? [],
          diyetNotu: (s.diyet_notu as string | null) ?? null,
          ilacNotu: (s.ilac_notu as string | null) ?? null,
          acilNotu: (s.acil_notu as string | null) ?? null,
          ozelDurum: (s.ozel_durum as string | null) ?? null,
        }
      : null;
  }
  if ('ucret' in c) {
    const u = c.ucret as Record<string, unknown> | null;
    const plan = (u?.plan as Record<string, unknown> | null) ?? null;
    cocuk.ucret = u
      ? {
          plan: plan
            ? {
                ad: plan.ad as string,
                tutar: String(plan.tutar),
                paraBirimi: plan.para_birimi as string,
                donem: plan.donem as FeePeriod,
              }
            : null,
          aylik: u.aylik == null ? null : String(u.aylik),
          taksitler: ((u.taksitler as Record<string, unknown>[]) ?? []).map((t) => ({
            vade: t.vade as string,
            tutar: String(t.tutar),
            durum: t.durum as string,
          })),
          toplam: String(u.toplam),
          // G89-A — anahtar YOKSA (eski RPC gövdesi ya da tanım yok) `[]`.
          duzeltmeler: ((u.duzeltmeler as Record<string, unknown>[]) ?? []).map((d) => ({
            tur: d.tur as FeeAdjustmentTur,
            ad: d.ad as string,
            hesap: d.hesap as FeeAdjustmentHesap,
            deger: String(d.deger),
          })),
        }
      : null;
  }
  return cocuk;
}

export async function fetchRegistrationFormData(
  orgId: string,
  form: KayitFormuTuru,
  childIds: readonly string[],
): Promise<KayitFormuVerisi> {
  const { data, error } = await supabase.rpc('get_registration_form_data', {
    p: { organization_id: orgId, form, child_ids: [...childIds] },
  });
  if (error) throw new Error(error.message);
  const ham = data as Record<string, unknown>;
  const okul = ham.okul as Record<string, unknown>;
  const ozel = (ham.sozlesme_ozel_hususlar as Record<string, unknown> | null | undefined) ?? null;
  return {
    form: ham.form as KayitFormuTuru,
    uretimTarihi: ham.uretim_tarihi as string,
    egitimYili: ham.egitim_yili as string,
    okul: {
      ad: okul.ad as string,
      telefon: (okul.telefon as string | null) ?? null,
      adres: (okul.adres as string | null) ?? null,
      sehir: (okul.sehir as string | null) ?? null,
      logoUrl: (okul.logo_url as string | null) ?? null,
    },
    cocuklar: ((ham.cocuklar as Record<string, unknown>[]) ?? []).map(cocukEsle),
    sozlesmeOzelHususlar: ozel
      ? { surum: ozel.surum as string, icerik: ozel.icerik as string, yayinlandiAt: ozel.yayinlandi_at as string }
      : null,
  };
}

export interface ContractTermsRow {
  id: string;
  surum: string;
  icerik: string;
  yayinlandiAt: string;
}

export async function fetchContractTerms(orgId: string): Promise<ContractTermsRow[]> {
  const { data, error } = await supabase
    .from('contract_terms')
    .select('id,surum,icerik,yayinlandi_at')
    .eq('organization_id', orgId)
    .order('yayinlandi_at', { ascending: false })
    .order('id', { ascending: false });
  if (error) throw new Error(error.message);
  return (data as { id: string; surum: string; icerik: string; yayinlandi_at: string }[]).map((r) => ({
    id: r.id,
    surum: r.surum,
    icerik: r.icerik,
    yayinlandiAt: r.yayinlandi_at,
  }));
}

export interface SaveContractTermsInput {
  organizationId: string;
  surum: string;
  icerik: string;
}

export async function saveContractTerms(input: SaveContractTermsInput): Promise<string> {
  const { data, error } = await supabase.rpc('save_contract_terms', {
    p: { organizationId: input.organizationId, surum: input.surum, icerik: input.icerik },
  });
  if (error) throw new Error(error.message);
  return data as string;
}

// E4 — sözleşme çıktısında TCKN okunduğunda pii.viewed (G45 E15 kuralı: istemciden yazılır).
export async function logGuardianTcknView(orgId: string, guardianId: string): Promise<void> {
  const { error } = await supabase.rpc('log_pii_view', {
    p_org: orgId,
    p_entity_type: 'guardian',
    p_entity_id: guardianId,
    p_field: 'national_id',
  });
  if (error) throw new Error(error.message);
}
