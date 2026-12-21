// supabase/functions/document-pdf/belgeler.ts — G89 Dalga C Görev C Adım A8.
// EK-1 (Acil Durumlarda Başvuru Formu) / ÖBF (Öğrenci Bilgi Formu) / EK-2
// (Okul Öncesi Veli Sözleşmesi) sunucu tarafı PDF çizimi. Alan SIRASI web
// bileşenleriyle AYNI (apps/web/src/features/registration-forms/components/
// {ek1-form,ogrenci-bilgi-formu,veli-sozlesmesi}.tsx — SALT OKUMA referans,
// bu dosyalara DOKUNULMADI). TÜM görünen metin `./metin.ts` + `./sozlesme-
// metin.ts`ten gelir (gömülü dize YASAK — CLAUDE.md i18n kuralı, mevzuat
// sabitleri dahil); bu dosyadaki tek "metin" çıktısı zaten çevrilmiş
// değerleri birleştiren noktalama (`·`, `—`, parantez) ile sınırlıdır.
//
// DÜZELTME TURU 1 (Opus yüksek bulgusu giderildi): cinsiyet / üçüncü şahıs
// ve veli `yakinlik` / alerji-hastalık SLUG'ları artık `metin.ts`teki
// `CINSIYET_LABEL`/`YAKINLIK_LABEL`/`HEALTH_ALLERGY_LABEL`/
// `HEALTH_ILLNESS_LABEL` haritalarıyla Türkçe etikete çevrilir. Bu dört alan
// DB'de sabit bir enum İLE KISITLI DEĞİL (`relation`/`relationship` serbest
// metin, `gender` yalnız NULL olabilir) — `etiketle()` yardımcı fonksiyonu
// haritada bulunmayan bir değer için HAM değeri fallback olarak basar (asla
// boş/çökme).
import type { PdfYazici } from '../_shared/pdf-yazici.ts';
import {
  EF_METIN,
  SURUMLER,
  FEE_STATUS_LABEL,
  CINSIYET_LABEL,
  YAKINLIK_LABEL,
  HEALTH_ALLERGY_LABEL,
  HEALTH_ILLNESS_LABEL,
  formatTarihTr,
  formatTutarSade,
  dipnotUretim,
  dipnotEgitimYili,
  dipnotSurum,
  // `sozlesme.ozelHususlarSurum` web'in AKSİNE `EF_METIN.sozlesme` İÇİNDE
  // DEĞİL — metin.ts'in dosya başı yorumu: web `REGISTRATION_FORMS_METIN.
  // sozlesme`nin bu fonksiyon HARİÇ birebir kopyası, fonksiyonun kendisi
  // BAĞIMSIZ dışa aktarılır (bkz. metin.ts'teki `export function ozelHususlarSurum`).
  ozelHususlarSurum,
} from './metin.ts';
import { sozlesmeMaddeleri } from './sozlesme-metin.ts';
import type { KayitFormuTuru } from './sekil.ts';

// ════════════════════════════════════════════════════════════════════
// RPC ham (snake_case) sözleşmesi — `get_registration_form_data(p jsonb)`
// dönüşünün TS karşılığı (SQL: 20260924150000_g89_aidat_kalemler.sql +
// Sonnet-B'nin Dalga C SQL'i — alan adları web `features/registration-
// forms/api.ts`teki `cocukEsle`/`veliEsle` eşlemesiyle AYNI kaynaktan
// okunur, yalnız camelCase'e ÇEVRİLMEZ — bu EF web kodunu import ETMEZ).
// ════════════════════════════════════════════════════════════════════
export interface KayitBelgesiOkul {
  ad: string;
  telefon: string | null;
  adres: string | null;
  sehir: string | null;
  logo_url: string | null;
}

export interface KayitBelgesiVeli {
  id: string;
  ad_soyad: string;
  yakinlik: string;
  birincil: boolean;
  yasal_temsilci: boolean;
  acil_sira: number | null;
  telefon: string;
  eposta: string | null;
  adres: string | null;
  meslek: string | null;
  // Yalnız form='veli-sozlesmesi' çıktısında döner (E4) — anahtar yoksa
  // alan HİÇ EKLENMEZ (undefined ≠ null; web `veliEsle` İLE AYNI kural).
  tckn?: string | null;
}

export interface KayitBelgesiTeslimYetkilisi {
  ad: string;
  yakinlik: string;
  telefon: string;
}

export interface KayitBelgesiKardes {
  ad: string;
  dogum_yili: number;
}

export interface KayitBelgesiSaglik {
  kan_grubu: string | null;
  alerjiler: string[];
  alerji_notu: string | null;
  hastaliklar: string[];
  diyet_notu: string | null;
  ilac_notu: string | null;
  acil_notu: string | null;
  ozel_durum: string | null;
}

export interface KayitBelgesiUcretPlan {
  ad: string;
  tutar: number | string;
  para_birimi: string;
  donem: 'monthly' | 'term' | 'yearly';
}

export interface KayitBelgesiTaksit {
  vade: string;
  tutar: number | string;
  durum: 'pending' | 'partial' | 'paid' | 'overdue' | 'cancelled';
}

export interface KayitBelgesiDuzeltme {
  tur: 'indirim' | 'ek_kalem';
  ad: string;
  hesap: 'yuzde' | 'tutar';
  deger: number | string;
}

export interface KayitBelgesiUcret {
  plan: KayitBelgesiUcretPlan | null;
  aylik: number | string | null;
  taksitler: KayitBelgesiTaksit[];
  toplam: number | string;
  duzeltmeler: KayitBelgesiDuzeltme[];
}

export interface KayitBelgesiCocuk {
  id: string;
  ad: string;
  soyad: string;
  dogum_tarihi: string;
  cinsiyet: string | null;
  sinif: string | null;
  kayit_tarihi: string;
  gelis_donus: 'servis' | 'aile';
  servis_guzergahi: string | null;
  ozel_egitim: boolean;
  veliler: KayitBelgesiVeli[];
  teslim_yetkilileri: KayitBelgesiTeslimYetkilisi[];
  kardesler: KayitBelgesiKardes[];
  // Yalnız ilgili formda döner (E2/E13) — anahtar yoksa alan HİÇ EKLENMEZ.
  saglik_riza_durumu?: 'gecerli' | 'bayat' | 'yok';
  saglik?: KayitBelgesiSaglik | null;
  ucret?: KayitBelgesiUcret | null;
}

export interface KayitBelgesiOzelHususlar {
  surum: string;
  icerik: string;
  yayinlandi_at: string;
}

export interface KayitFormuRpcVerisi {
  form: KayitFormuTuru;
  uretim_tarihi: string;
  egitim_yili: string;
  okul: KayitBelgesiOkul;
  cocuklar: KayitBelgesiCocuk[];
  sozlesme_ozel_hususlar: KayitBelgesiOzelHususlar | null;
}

// ── Seçim yardımcıları — web `features/registration-forms/secim.ts`teki
//    `anneBabaSec`/`ucuncuSahisSec`/`imzaSahibiSec` İLE AYNI mantık, ham
//    (snake_case) RPC alan adlarına uyarlanmış YEREL kopya (o dosya
//    apps/web'dedir, EF import EDEMEZ — yaprak-modül disiplini). ──────────
function anneBabaSec(veliler: KayitBelgesiVeli[]): { anne: KayitBelgesiVeli | null; baba: KayitBelgesiVeli | null } {
  return {
    anne: veliler.find((v) => v.yakinlik === 'anne') ?? null,
    baba: veliler.find((v) => v.yakinlik === 'baba') ?? null,
  };
}

interface UcuncuSahis {
  ad: string;
  yakinlik: string;
  telefon: string;
  adres: string | null;
}

function ucuncuSahisSec(cocuk: KayitBelgesiCocuk): UcuncuSahis | null {
  const digerler = cocuk.veliler.filter((v) => v.yakinlik !== 'anne' && v.yakinlik !== 'baba');
  const yasal = digerler.find((v) => v.yasal_temsilci);
  const acil = [...digerler.filter((v) => v.acil_sira !== null)].sort(
    (a, b) => (a.acil_sira ?? 0) - (b.acil_sira ?? 0),
  )[0];
  const veli = yasal ?? acil ?? null;
  if (veli) return { ad: veli.ad_soyad, yakinlik: veli.yakinlik, telefon: veli.telefon, adres: veli.adres };
  const kisi = cocuk.teslim_yetkilileri[0];
  return kisi ? { ad: kisi.ad, yakinlik: kisi.yakinlik, telefon: kisi.telefon, adres: null } : null;
}

function imzaSahibiSec(veliler: KayitBelgesiVeli[]): KayitBelgesiVeli | null {
  return veliler.find((v) => v.birincil) ?? veliler.find((v) => v.yasal_temsilci) ?? veliler[0] ?? null;
}

function bos(deger: string | null | undefined): string {
  return deger && deger.length > 0 ? deger : '';
}

// DB değerini (enumla kısıtlı olmayan serbest metin dahil) Türkçe etikete
// çevirir; haritada karşılığı yoksa HAM değeri fallback olarak döner (asla
// boş satır/çökme — beklenmeyen bir DB değeri sessizce kaybolmaz).
function etiketle<K extends string>(harita: Record<K, string>, kod: string): string {
  return (harita as Record<string, string>)[kod] ?? kod;
}

function dipnotUcSatir(yazici: PdfYazici, veri: KayitFormuRpcVerisi): void {
  yazici.spacer(6);
  yazici.text(dipnotUretim(veri.uretim_tarihi), { size: 8.5, gapAfter: 1 });
  yazici.text(dipnotEgitimYili(veri.egitim_yili), { size: 8.5, gapAfter: 1 });
  yazici.text(dipnotSurum(SURUMLER[veri.form]), { size: 8.5 });
}

// ════════════════════════════════════════════════════════════════════
// EK-1 — Acil Durumlarda Başvuru Formu. Alan sırası: `ek1-form.tsx` BİREBİR.
// ════════════════════════════════════════════════════════════════════
function cizKisiBlogu(
  yazici: PdfYazici,
  baslik: string,
  kisi: { adSoyad: string; telefon: string; adres: string | null } | null,
  yakinlik: string | null,
): void {
  const A = EF_METIN.ek1.alanlar;
  yazici.heading(baslik, 11);
  yazici.keyValue(A.adiSoyadi, bos(kisi?.adSoyad));
  yazici.keyValue(A.cepTelefonu, bos(kisi?.telefon));
  // `yakinlik` yalnız üçüncü şahıs bloğunda gösterilir (web `KisiBlogu`
  // İLE AYNI kural — anne/baba çağrılarında bu satır hiç ÇİZİLMEZ).
  if (yakinlik !== null) yazici.keyValue(A.yakinlikDerecesi, yakinlik);
  yazici.keyValue(A.evAdresi, bos(kisi?.adres));
  yazici.keyValue(A.evTelefonu, '');
  yazici.keyValue(A.isAdresi, '');
  yazici.keyValue(A.isTelefonu, '');
  yazici.spacer(6);
}

export async function cizEk1(
  yazici: PdfYazici,
  veri: KayitFormuRpcVerisi,
  cocuk: KayitBelgesiCocuk,
): Promise<void> {
  const E = EF_METIN.ek1;
  const { anne, baba } = anneBabaSec(cocuk.veliler);
  const ucuncu = ucuncuSahisSec(cocuk);
  const imza = imzaSahibiSec(cocuk.veliler);

  yazici.heading(E.baslik, 15);
  yazici.spacer(4);
  yazici.heading(E.cocugun, 12);
  yazici.keyValue(E.adi, cocuk.ad);
  yazici.keyValue(E.soyadi, cocuk.soyad);
  yazici.spacer(4);

  yazici.heading(E.adresBaslik, 11);
  yazici.spacer(2);
  cizKisiBlogu(yazici, E.anne, anne ? { adSoyad: anne.ad_soyad, telefon: anne.telefon, adres: anne.adres } : null, null);
  cizKisiBlogu(yazici, E.baba, baba ? { adSoyad: baba.ad_soyad, telefon: baba.telefon, adres: baba.adres } : null, null);
  cizKisiBlogu(
    yazici,
    E.ucuncu,
    ucuncu ? { adSoyad: ucuncu.ad, telefon: ucuncu.telefon, adres: ucuncu.adres } : null,
    ucuncu ? etiketle(YAKINLIK_LABEL, ucuncu.yakinlik) : null,
  );

  yazici.heading(E.gelisDonus, 11);
  yazici.keyValue(E.gelis.aile, cocuk.gelis_donus === 'aile' ? E.isaret : '');
  yazici.keyValue(
    E.gelis.servis,
    cocuk.gelis_donus === 'servis' ? bos(cocuk.servis_guzergahi) || E.isaret : '',
  );
  yazici.keyValue(E.gelis.diger, '');
  yazici.spacer(6);

  yazici.heading(E.aciklamalar, 10);
  yazici.spacer(4);

  yazici.heading(E.velininImzasi, 11);
  yazici.keyValue(E.adiSoyadi, bos(imza?.ad_soyad));
  yazici.keyValue(EF_METIN.obf.tarih, formatTarihTr(veri.uretim_tarihi));
  yazici.spacer(8);

  yazici.text(E.dipnot, { size: 9, gapAfter: 2 });
  dipnotUcSatir(yazici, veri);
}

// ════════════════════════════════════════════════════════════════════
// ÖBF — Öğrenci Bilgi Formu. Alan sırası: `ogrenci-bilgi-formu.tsx` BİREBİR.
// ════════════════════════════════════════════════════════════════════
export async function cizObf(
  yazici: PdfYazici,
  veri: KayitFormuRpcVerisi,
  cocuk: KayitBelgesiCocuk,
): Promise<void> {
  const O = EF_METIN.obf;
  const imza = imzaSahibiSec(cocuk.veliler);

  yazici.heading(O.baslik, 15);
  yazici.spacer(4);

  yazici.heading(O.ogrenci, 12);
  yazici.keyValue(O.alanlar.adSoyad, `${cocuk.ad} ${cocuk.soyad}`);
  yazici.keyValue(O.alanlar.dogumTarihi, formatTarihTr(cocuk.dogum_tarihi));
  yazici.keyValue(O.alanlar.cinsiyet, cocuk.cinsiyet ? etiketle(CINSIYET_LABEL, cocuk.cinsiyet) : '');
  yazici.keyValue(O.alanlar.sinif, bos(cocuk.sinif));
  yazici.keyValue(O.alanlar.kayitTarihi, formatTarihTr(cocuk.kayit_tarihi));
  yazici.keyValue(O.alanlar.ozelEgitim, cocuk.ozel_egitim ? O.evet : O.hayir);
  yazici.keyValue(
    O.alanlar.gelisDonus,
    cocuk.gelis_donus === 'servis' && cocuk.servis_guzergahi
      ? `${O.gelis.servis} · ${cocuk.servis_guzergahi}`
      : O.gelis[cocuk.gelis_donus],
  );
  yazici.spacer(6);

  yazici.heading(O.veliler, 12);
  for (const veli of cocuk.veliler) {
    yazici.keyValue(O.alanlar.adSoyad, veli.ad_soyad);
    yazici.keyValue(O.alanlar.yakinlik, etiketle(YAKINLIK_LABEL, veli.yakinlik));
    yazici.keyValue(O.alanlar.meslek, bos(veli.meslek));
    yazici.keyValue(O.alanlar.telefon, veli.telefon);
    yazici.keyValue(O.alanlar.eposta, bos(veli.eposta));
    yazici.keyValue(O.alanlar.adres, bos(veli.adres));
    if (veli.yasal_temsilci) yazici.text(O.alanlar.yasalTemsilci, { size: 9, gapAfter: 1 });
    yazici.spacer(4);
  }

  yazici.heading(O.kardesler, 12);
  if (cocuk.kardesler.length === 0) {
    yazici.text(O.kardesYok, { size: 9.5, gapAfter: 2 });
  } else {
    for (const k of cocuk.kardesler) yazici.text(`${k.ad} (${k.dogum_yili})`, { gapAfter: 1 });
  }
  yazici.spacer(4);

  yazici.heading(O.teslimYetkilileri, 12);
  if (cocuk.teslim_yetkilileri.length === 0) {
    yazici.text(O.teslimYetkilisiYok, { size: 9.5, gapAfter: 2 });
  } else {
    for (const t of cocuk.teslim_yetkilileri)
      yazici.text(`${t.ad} — ${etiketle(YAKINLIK_LABEL, t.yakinlik)} — ${t.telefon}`, { gapAfter: 1 });
  }
  yazici.spacer(4);

  yazici.heading(O.saglik, 12);
  const rizaDurumu = cocuk.saglik_riza_durumu ?? 'yok';
  if (rizaDurumu !== 'gecerli') {
    yazici.text(rizaDurumu === 'bayat' ? O.rizaBayat : O.rizaYok, { size: 9.5, gapAfter: 2 });
  } else if (!cocuk.saglik) {
    yazici.text(O.saglikYok, { size: 9.5, gapAfter: 2 });
  } else {
    const s = cocuk.saglik;
    yazici.keyValue(O.alanlar.kanGrubu, bos(s.kan_grubu));
    yazici.keyValue(
      O.alanlar.alerjiler,
      s.alerjiler.map((a) => etiketle(HEALTH_ALLERGY_LABEL, a)).join(', '),
    );
    yazici.keyValue(
      O.alanlar.hastaliklar,
      s.hastaliklar.map((h) => etiketle(HEALTH_ILLNESS_LABEL, h)).join(', '),
    );
    yazici.keyValue(O.alanlar.ilac, bos(s.ilac_notu));
    yazici.keyValue(O.alanlar.diyet, bos(s.diyet_notu));
    yazici.keyValue(O.alanlar.acilNot, bos(s.acil_notu));
    yazici.keyValue(O.alanlar.ozelDurum, bos(s.ozel_durum));
  }
  yazici.spacer(6);

  yazici.text(O.beyan, { size: 9.5, gapAfter: 4 });
  yazici.heading(O.veliImza, 11);
  yazici.keyValue(O.alanlar.adSoyad, bos(imza?.ad_soyad));
  yazici.keyValue(O.tarih, formatTarihTr(veri.uretim_tarihi));
  yazici.spacer(8);

  dipnotUcSatir(yazici, veri);
}

// ════════════════════════════════════════════════════════════════════
// EK-2 — Okul Öncesi Veli Sözleşme Örneği. Alan sırası: `veli-sozlesmesi.
// tsx` BİREBİR. `ekMaddeler` — çağıranın (`index.ts`) ÖNCEDEN `./sozlesme-
// metin.ts`in `ekMaddeler(icerik)`iyle hesapladığı dizi (`veri.sozlesme_
// ozel_hususlar?.icerik`ten türetilir).
// ════════════════════════════════════════════════════════════════════
export async function cizSozlesme(
  yazici: PdfYazici,
  veri: KayitFormuRpcVerisi,
  cocuk: KayitBelgesiCocuk,
  ekMaddelerListesi: string[],
): Promise<void> {
  const S = EF_METIN.sozlesme;
  const ucret = cocuk.ucret ?? null;
  const veliImza = imzaSahibiSec(cocuk.veliler);

  yazici.heading(S.baslik, 15);
  yazici.spacer(4);

  const maddeler = sozlesmeMaddeleri({
    il: veri.okul.sehir,
    egitimYili: veri.egitim_yili,
    aylik: ucret?.aylik == null ? null : String(ucret.aylik),
    ekMaddeler: ekMaddelerListesi,
  });

  maddeler.forEach((madde: string, i: number) => {
    yazici.paragraph(madde);
    if (i === 0) cizOdemePlani(yazici, S, ucret);
  });

  if (veri.sozlesme_ozel_hususlar) {
    yazici.text(ozelHususlarSurum(veri.sozlesme_ozel_hususlar.surum), { size: 9, gapAfter: 4 });
  }

  yazici.spacer(8);
  yazici.heading(S.veli, 11);
  yazici.keyValue(S.adiSoyadi, bos(veliImza?.ad_soyad));
  if (veliImza?.tckn) yazici.keyValue(S.tckn, veliImza.tckn);
  yazici.keyValue(S.imzasi, '');
  yazici.spacer(10);

  yazici.heading(S.mudur, 11);
  yazici.keyValue(S.adiSoyadi, '');
  yazici.keyValue(S.imzasi, '');
  yazici.spacer(8);

  yazici.text(S.dipnot, { size: 9, gapAfter: 2 });
  dipnotUcSatir(yazici, veri);
}

// `EF_METIN.sozlesme` grubunun tipini burada isimlendirmemek için `typeof`
// kullanılır (Sonnet-B'nin `metin.ts`sindeki asıl tanım TEK doğru kaynak).
function cizOdemePlani(yazici: PdfYazici, S: typeof EF_METIN.sozlesme, ucret: KayitBelgesiUcret | null): void {
  yazici.heading(S.odemePlani, 11);
  if (!ucret) {
    yazici.text(S.planYok, { size: 9.5, gapAfter: 6 });
    return;
  }

  const rows: string[][] = [];
  if (ucret.plan) {
    rows.push([
      `${ucret.plan.ad} · ${S.donemEtiketleri[ucret.plan.donem]}`,
      formatTutarSade(ucret.plan.tutar),
      '',
    ]);
  }
  for (const d of ucret.duzeltmeler) {
    rows.push([
      `${S.duzeltme.tur[d.tur]}: ${d.ad}`,
      d.hesap === 'yuzde' ? `%${d.deger}` : formatTutarSade(d.deger),
      '',
    ]);
  }
  for (const t of ucret.taksitler) {
    rows.push([formatTarihTr(t.vade), formatTutarSade(t.tutar), FEE_STATUS_LABEL[t.durum] ?? t.durum]);
  }
  rows.push([S.toplam, formatTutarSade(ucret.toplam), '']);

  yazici.table([S.plan, S.tutar, S.durum], rows);
  yazici.spacer(6);
}
