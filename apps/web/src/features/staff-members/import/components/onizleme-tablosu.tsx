import { Badge, type BadgeTone } from '../../../../components/ui/badge';
import { EmptyState } from '../../../../components/ui/empty-state';
import { STAFF_MEMBERS_METIN } from '../../messages';
import type { OnizlemeSatiri, OnizlemeDurumu, SatirHatasi } from '../tipler';

// features/staff-members/import/components/onizleme-tablosu.tsx — G85-B
// (Dalga B, görev kartı adım 6). children/import/components/onizleme-
// tablosu.tsx'in (G64/G85-A) SADELEŞTİRİLMİŞ ikizi — parti sütunu YOK (bu
// sihirbazda büyük dosya partileme yok, görev kartı KAPSAM DIŞI kararı).
// Adım 2'nin (dosya yüklendikten sonra) önizleme tablosu: semantik `<table>`,
// satır başına durum rozeti + hata alt satırı.
const DURUM_TONE: Record<OnizlemeDurumu, BadgeTone> = {
  hazir: 'success',
  hata: 'danger',
  zaten_kayitli: 'warning',
};

const SUTUN_SAYISI = 7;

function rozetMetni(durum: OnizlemeDurumu): string {
  const rozet = STAFF_MEMBERS_METIN.iceAktar.yukle.rozet;
  if (durum === 'zaten_kayitli') return rozet.zatenKayitli;
  return rozet[durum];
}

// `SatirHatasi.kod` ya istemci zod kodu (`iceAktar.hatalar`) ya sunucu
// dry_run kodu (`iceAktar.sunucuKodlari`) olabilir — ikisi ayrı sözlük,
// TEK kod kümesinde çakışma yok. `alan` 'genel' ise sütun ÖNEKİ YAZILMAZ.
function hataMetni(hata: SatirHatasi): string {
  const M = STAFF_MEMBERS_METIN.iceAktar;
  const metin =
    (M.hatalar as Record<string, string>)[hata.kod] ?? (M.sunucuKodlari as Record<string, string>)[hata.kod];
  if (hata.alan === 'genel') return metin;
  return `${M.sutunlar[hata.alan]}: ${metin}`;
}

export function OnizlemeTablosu({ satirlar }: { satirlar: OnizlemeSatiri[] }) {
  const M = STAFF_MEMBERS_METIN.iceAktar;

  if (satirlar.length === 0) {
    return <EmptyState title={M.dosyaHatalari.bos} />;
  }

  return (
    <div className="overflow-x-auto relative">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-natural-border-subtle bg-natural-cream text-caption font-semibold text-natural-text-muted">
            <th scope="col" className="px-4 py-3 font-semibold">
              {M.yukle.kolonlar.satir}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {M.yukle.kolonlar.adSoyad}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {M.yukle.kolonlar.rol}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {M.yukle.kolonlar.telefon}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {M.yukle.kolonlar.eposta}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {M.yukle.kolonlar.vardiya}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {M.yukle.kolonlar.durum}
            </th>
          </tr>
        </thead>
        <tbody>
          {satirlar.map((satir) => (
            <OnizlemeSatirGrubu key={satir.index} satir={satir} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Her önizleme satırı 1-2 `<tr>` üretir: ana veri satırı + (varsa) hata
// listesi satırı. Fragment döndürüp `OnizlemeTablosu`nun `<tbody>`'sine düz
// eklenir (iç içe `<tbody>` YOK — geçersiz HTML olurdu).
function OnizlemeSatirGrubu({ satir }: { satir: OnizlemeSatiri }) {
  return (
    <>
      <tr className="border-b border-natural-border-subtle last:border-b-0">
        <td className="px-4 py-3 text-body text-natural-text">{satir.index}</td>
        <td className="px-4 py-3 text-body text-natural-text">{satir.ozet.adSoyad}</td>
        <td className="px-4 py-3 text-body text-natural-text">{satir.ozet.rol}</td>
        <td className="px-4 py-3 text-body text-natural-text">{satir.ozet.telefon}</td>
        <td className="px-4 py-3 text-body text-natural-text">{satir.ozet.eposta}</td>
        <td className="px-4 py-3 text-body text-natural-text">{satir.ozet.vardiya}</td>
        <td className="px-4 py-3">
          <Badge tone={DURUM_TONE[satir.durum]}>{rozetMetni(satir.durum)}</Badge>
        </td>
      </tr>
      {satir.hatalar.length > 0 ? (
        <tr className="border-b border-natural-border-subtle">
          <td colSpan={SUTUN_SAYISI} className="px-4 py-2">
            <div className="sticky left-0 max-w-xs md:max-w-none">
              <ul className="flex flex-col gap-1 text-caption text-semantic-danger">
                {satir.hatalar.map((hata, i) => (
                  <li key={i}>{hataMetni(hata)}</li>
                ))}
              </ul>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}
