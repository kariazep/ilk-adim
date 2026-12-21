import { Heart, ShieldAlert } from 'lucide-react';
import { Logo } from '../../../components/brand/Logo';
import { tutarYaziyla } from '@shared/para-yazi';
import { formatTutar } from '@shared/fees';
import { OFFICIAL_LETTER_METIN, DOC_TYPE_BASLIK, DOC_TYPE_KONU, DOC_TYPE_YETKILI_ROLU } from '../messages';
import type { OfficialDocType } from '../api';

// features/official-letter/components/belge-govde.tsx — Görev 14 Adım 2:
// A4 belge gövdesi (kaynak — eski uygulama, silindi — 4ff0a4c OfficialDocumentPrintModal.tsx:723-1026
// BİREBİR yapı: üst blok → çift-çizgili başlık → gövde metni → tür-özel
// bölüm → imza blokları → KVKK footer). SAF sunum bileşeni — hiçbir veri
// çekmez/state taşımaz; resmi-yazi-modal.tsx tarafından İKİ KEZ render edilir
// (ekrandaki canlı önizleme + `data-print-area` yazdırma kopyası, dialog.tsx'in
// `print:hidden` DialogContent'i İÇİNDEKİ hiçbir düğümün print'te
// GÖRÜNEMEMESİ nedeniyle — tebligat-modal.tsx'teki AYNI "Dialog'un KARDEŞİ"
// gerekçesi, messages.ts başlık yorumundaki SAPMA 2/3/4 burada uygulanır).
//
// A4 ölçüsü — brief'in "max-w-[210mm]" İSTİSNASI: D2 yazdir-onizleme.tsx'in
// çözümü AYNEN izlendi (raporla) — fiziksel mm ölçüsü YERİNE normal Tailwind
// `max-w-3xl` + `p-8 sm:p-12` kullanılır; gerçek A4 sayfa boyutu zaten
// print.css'in `@page { size: A4; margin: 15mm }` kuralından gelir (ekran
// önizlemesinin fiziksel milimetreye BİREBİR eşit olması gerekmez — yazdir-
// onizleme.tsx'in kendi başlık yorumu AYNEN, ARBITRARY_PX kuralı zaten yalnız
// "px" sonekini yakalar, "mm" bu kurala hiç TAKILMAZ, ama D2 emsali daha
// sade/tutarlı olduğundan tercih edildi).
export interface OgrenciKayitGuardianRow {
  fullName: string;
  relationLabel: string;
  phone: string;
  email: string | null;
  isPrimary: boolean;
}

export interface OgrenciKayitBelgeRow {
  label: string;
  teslimEdildi: boolean;
}

export interface BelgeGovdeOgrenciKayitVeri {
  kind: 'ogrenci_kayit';
  cinsiyetLabel: string;
  dogumTarihi: string;
  subeAdi: string | null;
  kayitTarihi: string;
  durumLabel: string;
  guardians: OgrenciKayitGuardianRow[];
  belgeler: OgrenciKayitBelgeRow[];
}

export interface BelgeGovdeSaglikBilgiVeri {
  kind: 'saglik_bilgi';
  subeAdi: string | null;
  rizaVar: boolean;
  alerjiler: string[];
  hastaliklar: string[];
  diyetNotu: string | null;
  ilacNotu: string | null;
  acilNotu: string | null;
}

export interface BelgeGovdeAidatMakbuzuVeri {
  kind: 'aidat_makbuzu';
  subeAdi: string | null;
  donem: string | null;
  odemeSekliLabel: string | null;
  tutar: number;
  odemeYok: boolean;
}

// T4 (G31) — ıslak imzalı KVKK Açık Rıza Formu. Diğer üç `kind` ile aynı
// desen (SAF veri, hesaplama çağıranın işi) ama bu türde neredeyse hiç
// dinamik alan YOK — form içeriği (kategoriler/checkbox metinleri) STATİK
// (messages.ts:kvkkAcikRiza), yalnız şube adı (diğer türlerle tutarlılık
// için) taşınır.
export interface BelgeGovdeKvkkAcikRizaVeri {
  kind: 'kvkk_acik_riza';
  subeAdi: string | null;
}

export type BelgeGovdeVeri =
  | BelgeGovdeOgrenciKayitVeri
  | BelgeGovdeSaglikBilgiVeri
  | BelgeGovdeAidatMakbuzuVeri
  | BelgeGovdeKvkkAcikRizaVeri;

export interface BelgeGovdeProps {
  orgAdi: string;
  logoUrl: string | null;
  ogrenciAdi: string;
  docType: OfficialDocType;
  evrakNo: string;
  tarih: string;
  govdeMetni: string;
  veliAdi: string;
  // Y5-6 — elle yazılan ad (müdür ya da tahsil eden); boşsa imza bloğunda ad
  // satırı çizilmez (K-Y5-3 (a): hesap adı yerine geçmez).
  imzaYetkiliAdi: string | null;
  veri: BelgeGovdeVeri;
  // G20 Faz 5C — features/locations/filter.ts:kampusCiktiEtiketi'nin dönüşü.
  // Bu bileşen SAF sunum katmanıdır (dosya başı yorumu) — hesaplama/wiring
  // çağıranın (resmi-yazi-modal.tsx) sorumluluğu, kart kapsamı bu dosyayı
  // (belge-govde.tsx) kapsar; opsiyonel bırakılır (veri.subeAdi — ÇOCUĞUN
  // SINIFI/"Şube" — İLE KARIŞTIRILMAZ, bu AYRI, kampüs-düzeyi bir alan).
  kampusEtiketi?: string;
}

export function BelgeGovde({
  orgAdi,
  logoUrl,
  ogrenciAdi,
  docType,
  evrakNo,
  tarih,
  govdeMetni,
  veliAdi,
  imzaYetkiliAdi,
  veri,
  kampusEtiketi,
}: BelgeGovdeProps) {
  const B = OFFICIAL_LETTER_METIN.belge;

  return (
    <div
      data-print-yazi="serif"
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 bg-natural-surface-raised p-8 font-serif sm:p-12"
    >
      <div className="flex flex-col items-center gap-1 border-b border-natural-border pb-4 text-center">
        {/* G13 — okulun kendi logosu yoksa marka logosu (antet boş kalmaz) */}
        {logoUrl ? (
          <img src={logoUrl} alt="" className="mb-1 size-12 object-contain" />
        ) : (
          <Logo size={48} className="mb-1" />
        )}
        <h2 className="text-subtitle font-semibold text-natural-text">{orgAdi}</h2>
        {/* G20 Faz 5C — tek kampüslü okulda hiçbir şey EKLENMEZ. */}
        {kampusEtiketi ? <p className="text-caption text-natural-text-muted">{kampusEtiketi}</p> : null}
        <p className="text-caption text-natural-text-muted">{ogrenciAdi}</p>
      </div>

      <div className="flex flex-wrap justify-between gap-3 text-caption text-natural-text-secondary">
        <div className="flex flex-col gap-1">
          <span>
            <strong className="text-natural-text">{B.sayiEvrakNo}</strong> {evrakNo}
          </span>
          <span>
            <strong className="text-natural-text">{B.konu}</strong> {DOC_TYPE_KONU[docType]}
          </span>
        </div>
        <span>
          <strong className="text-natural-text">{B.tarih}</strong> {tarih}
        </span>
      </div>

      <h1 className="border-b-2 border-double border-natural-border pb-2 text-center text-title font-semibold uppercase text-natural-text">
        {DOC_TYPE_BASLIK[docType]}
      </h1>

      <p className="whitespace-pre-wrap text-justify text-body leading-relaxed text-natural-text-secondary">
        {govdeMetni}
      </p>

      {veri.kind === 'ogrenci_kayit' ? <OgrenciKayitBolumu ogrenciAdi={ogrenciAdi} veri={veri} /> : null}
      {veri.kind === 'saglik_bilgi' ? <SaglikBilgiBolumu ogrenciAdi={ogrenciAdi} veri={veri} /> : null}
      {veri.kind === 'aidat_makbuzu' ? (
        <AidatMakbuzuBolumu ogrenciAdi={ogrenciAdi} veliAdi={veliAdi} orgAdi={orgAdi} veri={veri} />
      ) : null}
      {veri.kind === 'kvkk_acik_riza' ? <KvkkAcikRizaBolumu ogrenciAdi={ogrenciAdi} /> : null}

      <div className="mt-6 grid grid-cols-2 gap-8 border-t border-natural-border-subtle pt-6 text-center text-caption">
        <div className="flex flex-col gap-1">
          <p className="font-semibold uppercase text-natural-text-muted">{B.veliImzaBaslik}</p>
          <div className="h-12" />
          <p className="font-semibold text-natural-text">{veliAdi}</p>
          <p className="text-natural-text-muted">{B.veliImzaAlt}</p>
        </div>
        <div className="flex flex-col gap-1">
          <p className="font-semibold uppercase text-natural-text-muted">{DOC_TYPE_YETKILI_ROLU[docType]}</p>
          <div className="h-12" />
          {/* Y7-5 P2 — ad boşken yerinde aynı sınıflarla boş bir satır durur: iki sütun da dört satır, imzalar aynı hizada. */}
          {imzaYetkiliAdi ? (
            <p className="font-semibold text-natural-text">{imzaYetkiliAdi}</p>
          ) : (
            <p aria-hidden="true" className="font-semibold text-natural-text">
              {' '}
            </p>
          )}
          <p className="text-natural-text-muted">{B.yetkiliImzaAlt}</p>
        </div>
      </div>

      <p className="border-t border-dashed border-natural-border-subtle pt-3 text-left text-caption leading-relaxed text-natural-text-muted">
        <strong className="text-natural-text">{B.kvkkBaslik} </strong>
        {B.kvkkFooter}
      </p>
    </div>
  );
}

function OgrenciKayitBolumu({ ogrenciAdi, veri }: { ogrenciAdi: string; veri: BelgeGovdeOgrenciKayitVeri }) {
  const M = OFFICIAL_LETTER_METIN.ogrenciKayit;
  const teslimSayisi = veri.belgeler.filter((b) => b.teslimEdildi).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-natural-border-subtle p-3">
          <h3 className="border-b border-natural-border-subtle pb-1 text-caption font-semibold uppercase text-natural-accent">
            {M.kimlikBaslik}
          </h3>
          <dl className="mt-2 flex flex-col gap-1 text-caption">
            <BelgeSatiri etiket={M.adSoyad} deger={ogrenciAdi} />
            <BelgeSatiri etiket={M.cinsiyet} deger={veri.cinsiyetLabel} />
            <BelgeSatiri etiket={M.dogumTarihi} deger={veri.dogumTarihi} />
            <BelgeSatiri etiket={M.sube} deger={veri.subeAdi ?? M.subeYok} />
            <BelgeSatiri etiket={M.kayitTarihi} deger={veri.kayitTarihi} />
            <BelgeSatiri etiket={M.durum} deger={veri.durumLabel} />
          </dl>
        </div>

        <div className="rounded-xl border border-natural-border-subtle p-3">
          <h3 className="border-b border-natural-border-subtle pb-1 text-caption font-semibold uppercase text-natural-accent">
            {M.veliBaslik}
          </h3>
          {veri.guardians.length === 0 ? (
            <p className="mt-2 text-caption italic text-natural-text-muted">{M.veliYok}</p>
          ) : (
            <dl className="mt-2 flex flex-col gap-2">
              {veri.guardians.map((g, i) => (
                <div key={i} className="flex flex-col gap-0.5 border-b border-natural-border-subtle pb-1.5 last:border-b-0">
                  <span className="text-caption font-semibold text-natural-text">
                    {g.fullName} ({g.relationLabel}
                    {g.isPrimary ? M.birincilVeliEki : ''})
                  </span>
                  <BelgeSatiri etiket={M.telefon} deger={g.phone} />
                  <BelgeSatiri etiket={M.eposta} deger={g.email ?? '—'} />
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-natural-border-subtle p-3">
        <h3 className="border-b border-natural-border-subtle pb-1 text-caption font-semibold uppercase text-natural-accent">
          {M.cizelgeBaslik(teslimSayisi, veri.belgeler.length)}
        </h3>
        <div className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-caption sm:grid-cols-2">
          {veri.belgeler.map((b) => (
            <div key={b.label} className="flex items-center justify-between border-b border-natural-border-subtle py-1">
              <span className="text-natural-text-secondary">{b.label}</span>
              <span className="font-mono font-semibold text-natural-text">
                {b.teslimEdildi ? M.teslimEdildi : M.eksik}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SaglikBilgiBolumu({ ogrenciAdi, veri }: { ogrenciAdi: string; veri: BelgeGovdeSaglikBilgiVeri }) {
  const M = OFFICIAL_LETTER_METIN.saglikBilgi;
  // Rıza-yoksa TÜM alanlar "—" (brief AYNEN) — veli KVKK açık rızası
  // yoksa gerçek veri ekranda görünse bile bu RESMÎ belgede BASILMAZ.
  const gizli = !veri.rizaVar;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-natural-border-subtle p-3 text-caption sm:grid-cols-2">
        <BelgeSatiri etiket={M.ogrenciEtiket} deger={ogrenciAdi} />
        <BelgeSatiri etiket={M.subeEtiket} deger={veri.subeAdi ?? '—'} />
      </div>

      {gizli ? (
        <p role="alert" className="rounded-lg bg-semantic-warning-bg p-3 text-caption font-semibold text-semantic-warning">
          {M.rizaYokUyari}
        </p>
      ) : null}

      <div className="rounded-xl border border-natural-border-subtle p-3">
        <h4 className="flex items-center gap-1.5 border-b border-natural-border-subtle pb-1 text-caption font-semibold uppercase text-semantic-danger">
          <Heart size={12} aria-hidden /> {M.alerjiBaslik}
        </h4>
        {gizli ? (
          <p className="mt-2 text-caption text-natural-text">—</p>
        ) : veri.alerjiler.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {veri.alerjiler.map((a) => (
              <span key={a} className="rounded-lg bg-accent-sky-bg px-2 py-0.5 text-caption font-semibold text-accent-sky">
                {a}
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-caption italic text-natural-text-muted">{M.alerjiYok}</p>
        )}
      </div>

      <div className="rounded-xl border border-natural-border-subtle p-3">
        <h4 className="flex items-center gap-1.5 border-b border-natural-border-subtle pb-1 text-caption font-semibold uppercase text-semantic-danger">
          <ShieldAlert size={12} aria-hidden /> {M.hastalikBaslik}
        </h4>
        {gizli ? (
          <p className="mt-2 text-caption text-natural-text">—</p>
        ) : veri.hastaliklar.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {veri.hastaliklar.map((h) => (
              <span key={h} className="rounded-lg bg-accent-amber-bg px-2 py-0.5 text-caption font-semibold text-accent-amber">
                {h}
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-caption italic text-natural-text-muted">{M.hastalikYok}</p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-natural-border-subtle p-3">
          <h4 className="border-b border-natural-border-subtle pb-1 text-caption font-semibold text-natural-text">{M.diyetBaslik}</h4>
          <p className="mt-1.5 whitespace-pre-wrap text-caption text-natural-text-secondary">
            {gizli ? '—' : (veri.diyetNotu ?? M.diyetYok)}
          </p>
        </div>
        <div className="rounded-xl border border-natural-border-subtle p-3">
          <h4 className="border-b border-natural-border-subtle pb-1 text-caption font-semibold text-natural-text">{M.ilacBaslik}</h4>
          <p className="mt-1.5 whitespace-pre-wrap text-caption text-natural-text-secondary">
            {gizli ? '—' : (veri.ilacNotu ?? M.ilacYok)}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-natural-border-subtle p-3">
        <h4 className="border-b border-natural-border-subtle pb-1 text-caption font-semibold text-natural-text">{M.acilBaslik}</h4>
        <p className="mt-1.5 whitespace-pre-wrap text-caption text-natural-text-secondary">
          {gizli ? '—' : (veri.acilNotu ?? M.acilYok)}
        </p>
      </div>
    </div>
  );
}

function AidatMakbuzuBolumu({
  ogrenciAdi,
  veliAdi,
  orgAdi,
  veri,
}: {
  ogrenciAdi: string;
  veliAdi: string;
  orgAdi: string;
  veri: BelgeGovdeAidatMakbuzuVeri;
}) {
  const M = OFFICIAL_LETTER_METIN.aidatMakbuzu;
  const donem = veri.donem ?? M.donemBelirtilmemis;
  const tutarYazi = tutarYaziyla(veri.tutar);

  return (
    <div className="flex flex-col gap-4">
      {veri.odemeYok ? (
        <p role="alert" className="rounded-lg bg-semantic-warning-bg p-3 text-caption font-semibold text-semantic-warning">
          {M.odemeYokUyari}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-x-6 gap-y-2 rounded-xl border border-natural-border-subtle p-3 text-caption sm:grid-cols-2">
        <BelgeSatiri etiket={M.ogrenciEtiket} deger={ogrenciAdi} />
        <BelgeSatiri etiket={M.subeEtiket} deger={veri.subeAdi ?? '—'} />
        <BelgeSatiri etiket={M.veliEtiket} deger={veliAdi} />
        <BelgeSatiri etiket={M.donemEtiket} deger={donem} />
        <BelgeSatiri etiket={M.odemeSekliEtiket} deger={veri.odemeSekliLabel ?? '—'} />
      </div>

      <table className="w-full border-collapse border border-natural-border text-left text-caption">
        <thead>
          <tr className="border-b border-natural-border bg-natural-cream font-semibold">
            <th className="border-r border-natural-border p-2" scope="col">{M.tabloAciklama}</th>
            <th className="p-2 text-right" scope="col">{M.tabloTutar}</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-natural-border-subtle">
            <td className="border-r border-natural-border-subtle p-3 leading-relaxed">{M.aciklamaMetni(orgAdi, donem)}</td>
            <td className="p-3 text-right font-mono font-semibold">{formatTutar(veri.tutar)}</td>
          </tr>
          <tr className="bg-natural-cream font-semibold">
            <td className="border-r border-natural-border-subtle p-2.5 text-right uppercase">{M.toplamEtiket}</td>
            <td className="p-2.5 text-right font-mono text-natural-accent">{formatTutar(veri.tutar)}</td>
          </tr>
        </tbody>
      </table>

      <p className="rounded-lg border border-dashed border-natural-border p-2.5 text-caption">
        <span className="font-semibold text-natural-text-muted">{M.yaziylaEtiket}</span>{' '}
        <span className="font-serif italic text-natural-text">{tutarYazi}</span>
      </p>
    </div>
  );
}

// T4 (G31) — Islak İmzalı KVKK Açık Rıza Formu gövdesi. 13-unsur döküm için
// messages.ts:kvkkAcikRiza'nın başlık yorumuna bakınız. STATİK yazdırma
// şablonu — hiçbir checkbox/input state'i YOK (☐ karakteri her zaman boş
// kutu basar, önceden işaretli bir kutu YASAK — Araştırma Raporu 2 §4.4).
function KvkkAcikRizaBolumu({ ogrenciAdi }: { ogrenciAdi: string }) {
  const M = OFFICIAL_LETTER_METIN.kvkkAcikRiza;
  return (
    <div className="flex flex-col gap-4">
      <p className="whitespace-pre-wrap text-justify text-caption leading-relaxed text-natural-text-secondary">
        {M.girisMetni}
      </p>

      <div className="rounded-xl border border-natural-border-subtle p-3">
        <h3 className="border-b border-natural-border-subtle pb-1 text-caption font-semibold uppercase text-natural-accent">
          {M.aydinlatmaBaslik}
        </h3>
        <p className="mt-2 flex items-baseline gap-1.5 text-caption text-natural-text">
          <span aria-hidden className="font-mono">☐</span> {M.aydinlatmaTeyit}
        </p>
      </div>

      <div className="rounded-xl border border-natural-border-subtle p-3">
        <h3 className="border-b border-natural-border-subtle pb-1 text-caption font-semibold uppercase text-natural-accent">
          {M.rizaBaslik}
        </h3>
        <div className="mt-2 flex flex-col gap-3">
          {M.kategoriler.map((kategori) => (
            <div key={kategori.baslik} className="flex flex-col gap-1 border-b border-natural-border-subtle pb-2 last:border-b-0">
              <p className="text-caption font-semibold text-natural-text">{kategori.baslik}</p>
              <p className="text-caption text-natural-text-secondary">{kategori.aciklama}</p>
              <p className="text-caption italic text-natural-text-muted">{kategori.amac}</p>
              <div className="mt-1 flex flex-wrap gap-4 text-caption text-natural-text">
                <span className="flex items-center gap-1.5">
                  <span aria-hidden className="font-mono">☐</span> {M.onayVeriyorum}
                </span>
                <span className="flex items-center gap-1.5">
                  <span aria-hidden className="font-mono">☐</span> {M.onayVermiyorum}
                </span>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-caption text-natural-text-muted">{M.rizaVermemeNotu}</p>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-natural-border-subtle p-3 text-caption sm:grid-cols-2">
        <BelgeSatiri etiket={M.ogrenciAdiEtiket} deger={ogrenciAdi} />
        <BelgeSatiri etiket={M.veliSifatiEtiket} deger="__________________" />
        <BelgeSatiri etiket={M.tcknEtiket} deger="__________________" />
      </div>

      <div className="rounded-xl border border-natural-border-subtle p-3">
        <h3 className="border-b border-natural-border-subtle pb-1 text-caption font-semibold uppercase text-natural-accent">
          {M.geriAlmaBaslik}
        </h3>
        <p className="mt-2 text-caption text-natural-text-secondary">{M.geriAlmaMetni}</p>
      </div>

      {/* 2018/10 sayılı Kurul kararı md.4/5-ç — kâğıt ortamdaki özel
          nitelikli veri belgeleri için "gizlilik dereceli belge" ibaresi. */}
      <p className="text-center text-caption font-semibold uppercase text-natural-text-muted">{M.gizlilikNotu}</p>
    </div>
  );
}

function BelgeSatiri({ etiket, deger }: { etiket: string; deger: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 border-b border-natural-border-subtle py-0.5 last:border-b-0">
      <dt className="text-natural-text-muted">{etiket}</dt>
      <dd className="text-right font-semibold text-natural-text">{deger}</dd>
    </div>
  );
}
