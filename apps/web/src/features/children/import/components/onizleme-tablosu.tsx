import { Badge, type BadgeTone } from '../../../../components/ui/badge';
import { UyariKutusu } from '../../../../components/ui/uyari-kutusu';
import { EmptyState } from '../../../../components/ui/empty-state';
import { CHILDREN_METIN } from '../../messages';
import type { OnizlemeSatiri, OnizlemeDurumu, SatirHatasi } from '../tipler';

// features/children/import/components/onizleme-tablosu.tsx — G64 Dalga C
// Görev C5 (Sonnet-B) + G85-A (T1 'guncellenecek' rozeti, T3 parti sütunu).
// Adım 2'nin (dosya yüklendikten sonra) önizleme tablosu: semantik `<table>`
// (role="list" YOK — tablo zaten kendi semantiğini taşır), satır başına durum
// rozeti + hata/uyarı alt satırı. Dosya başına en fazla IMPORT_DOSYA_SATIR_
// TAVAN (2000) satır — partiler HALİNDE (500'lük) sunucuya gider ama tablo
// TEK liste olarak render edilir (K3) — sanallaştırma YOK (F5, spec).
// 'guncellenecek' 'warning' tonunu alır — 'zaten_kayitli' İLE AYNI ton (§9.4:
// bu bir DURUM rozetidir, kimlik/kategori etiketi DEĞİL, Badge 5 tonun
// dışına ÇIKILMADI).
const DURUM_TONE: Record<OnizlemeDurumu, BadgeTone> = {
  hazir: 'success',
  hata: 'danger',
  zaten_kayitli: 'warning',
  guncellenecek: 'warning',
};

function rozetMetni(durum: OnizlemeDurumu): string {
  const rozet = CHILDREN_METIN.iceAktar.yukle.rozet;
  if (durum === 'zaten_kayitli') return rozet.zatenKayitli;
  if (durum === 'guncellenecek') return rozet.guncellenecek;
  return rozet[durum];
}

// `SatirHatasi.kod` ya istemci zod kodu (`iceAktar.hatalar`) ya sunucu
// dry_run kodu (`iceAktar.sunucuKodlari`) olabilir — ikisi ayrı sözlük,
// TEK kod kümesinde çakışma yok (bkz. @shared/children-import). `alan`
// 'genel' ise sütun ÖNEKİ YAZILMAZ (tipler.ts'teki sözleşme notu AYNEN).
function hataMetni(hata: SatirHatasi): string {
  const M = CHILDREN_METIN.iceAktar;
  const metin =
    (M.hatalar as Record<string, string>)[hata.kod] ?? (M.sunucuKodlari as Record<string, string>)[hata.kod];
  if (hata.alan === 'genel') return metin;
  return `${M.sutunlar[hata.alan]}: ${metin}`;
}

// G85-A (T3) — `partiSayisi` opsiyonel, varsayılan 1: yalnız birden çok
// parti varken (dosya IMPORT_SATIR_TAVAN'ı aştığında) parti sütunu gösterilir
// — tek partili (bugünkü) dosyalarda tablo AYNEN kalır.
export function OnizlemeTablosu({
  satirlar,
  partiSayisi = 1,
}: {
  satirlar: OnizlemeSatiri[];
  partiSayisi?: number;
}) {
  const M = CHILDREN_METIN.iceAktar;
  const cokPartili = partiSayisi > 1;
  // G88-B — servis/aidat planı sütunları eklendi (Sınıf'tan SONRA, Veli 1'den
  // ÖNCE): 7→9 (tek partili), 8→10 (çok partili).
  const sutunSayisi = cokPartili ? 10 : 9;

  if (satirlar.length === 0) {
    return <EmptyState title={M.dosyaHatalari.bos} />;
  }

  return (
    <div className="overflow-x-auto relative">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-natural-border-subtle bg-natural-cream text-caption font-semibold text-natural-text-muted">
            {cokPartili ? (
              <th scope="col" className="px-4 py-3 font-semibold">
                {M.parti.baslik}
              </th>
            ) : null}
            <th scope="col" className="px-4 py-3 font-semibold">
              {M.yukle.kolonlar.satir}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {M.yukle.kolonlar.adSoyad}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {M.yukle.kolonlar.dogumTarihi}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {M.yukle.kolonlar.sinif}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {M.sutunlar.servis}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {M.sutunlar.aidatPlani}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {M.yukle.kolonlar.veli1}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {M.yukle.kolonlar.veli2}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {M.yukle.kolonlar.durum}
            </th>
          </tr>
        </thead>
        <tbody>
          {satirlar.map((satir) => (
            <OnizlemeSatirGrubu key={satir.index} satir={satir} cokPartili={cokPartili} sutunSayisi={sutunSayisi} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Her önizleme satırı 1-3 `<tr>` üretir: ana veri satırı + (varsa) hata
// listesi satırı + (varsa) veli-adı-farklı uyarı satırı. Bir fragment
// döndürüp `OnizlemeTablosu`'un `<tbody>`'sine düz eklenir (iç içe
// `<tbody>` YOK — geçersiz HTML olurdu).
function OnizlemeSatirGrubu({
  satir,
  cokPartili,
  sutunSayisi,
}: {
  satir: OnizlemeSatiri;
  cokPartili: boolean;
  sutunSayisi: number;
}) {
  const M = CHILDREN_METIN.iceAktar;
  return (
    <>
      <tr className="border-b border-natural-border-subtle last:border-b-0">
        {cokPartili ? <td className="px-4 py-3 text-body text-natural-text">{satir.parti ?? ''}</td> : null}
        <td className="px-4 py-3 text-body text-natural-text">{satir.index}</td>
        <td className="px-4 py-3 text-body text-natural-text">{satir.ozet.adSoyad}</td>
        <td className="px-4 py-3 text-body text-natural-text">{satir.ozet.dogumTarihi}</td>
        <td className="px-4 py-3 text-body text-natural-text">{satir.ozet.sinif}</td>
        <td className="px-4 py-3 text-body text-natural-text">{satir.ozet.servis ?? ''}</td>
        <td className="px-4 py-3 text-body text-natural-text">{satir.ozet.aidatPlani ?? ''}</td>
        <td className="px-4 py-3 text-body text-natural-text">{satir.ozet.veli1}</td>
        <td className="px-4 py-3 text-body text-natural-text">{satir.ozet.veli2}</td>
        <td className="px-4 py-3">
          <Badge tone={DURUM_TONE[satir.durum]}>{rozetMetni(satir.durum)}</Badge>
        </td>
      </tr>
      {satir.hatalar.length > 0 ? (
        <tr className="border-b border-natural-border-subtle">
          <td colSpan={sutunSayisi} className="px-4 py-2">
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
      {satir.uyari ? (
        <tr className="border-b border-natural-border-subtle">
          <td colSpan={sutunSayisi} className="px-4 py-2">
            <div className="sticky left-0 max-w-xs md:max-w-none">
              <UyariKutusu tone="warning">{M.yukle.uyariVeliAdi(satir.uyari.mevcutAd)}</UyariKutusu>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}
