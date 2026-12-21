import { ShieldLock } from 'lucide-react';
import { KatlanirBolum } from '../../../components/ui/katlanir-bolum';
import { Checkbox } from '../../../components/ui/checkbox';
import { Label } from '../../../components/ui/label';
import { Button } from '../../../components/ui/button';
import { UyariKutusu } from '../../../components/ui/uyari-kutusu';
import { IlerlemeCubugu } from '../../../components/ui/ilerleme-cubugu';
import { PAKET_KIMLIKLERI } from '../paketler';
import { DATA_EXPORT_METIN } from '../messages';
import { MASAUSTU_METIN } from '../../masaustu/messages';
import type { UseOkulPaketiSonuc } from '../use-okul-paketi';
import type { IlerlemeAdimi } from '../tipler';

// features/data-export/components/okul-veri-paketi-bolumu.tsx — G69-C Görev
// 1 (Sonnet-A; spec §3, görev kartı adım 6). SAF bileşen — hiçbir hook
// ÇAĞIRMAZ, tüm durum `durum: UseOkulPaketiSonuc` prop'undan gelir (kvkk.tsx
// `useOkulPaketi`yi kendisi çağırıp buraya geçirir) — böylece bu dosya
// hook'tan BAĞIMSIZ, elle kurulmuş bir fikstürle test edilebilir.
//
// G69-D-1 Görsel tur F-6 (Sonnet-B, kullanıcı kararı: hepsini kapat) — kök
// artık `Card` değil `KatlanirBolum`: kvkk.tsx'teki komşu bölümlerin
// (ayar-riza-tarihcesi, ayar-hukuki-metinler, ayar-yeniden-onay, ayar-saklama,
// ayar-erisim-kayitlari, ayar-disa-aktarma-silme) HİÇBİRİ `acikBaslangic`
// GEÇMİYOR — bu bölüm de aynı kalıba uyar, varsayılan KAPALI başlar (sık
// bakılan bir bilgi DEĞİL, ayda birkaç kez kullanılan bir dışa aktarma aracı).
//
// İki durum: hazır (paket seçimi + hassas veri onayı + indirme düğmesi) /
// indiriliyor (ilerleme çubuğu + iptal).
export interface OkulVeriPaketiBolumuProps {
  durum: UseOkulPaketiSonuc;
}

const METIN = DATA_EXPORT_METIN.okulPaketi;

function adimEtiketi(adim: IlerlemeAdimi | undefined): string {
  if (!adim) return '';
  if (adim === 'saglik') return METIN.hassas.saglik;
  if (adim === 'tckn') return METIN.hassas.tckn;
  return METIN.paketler[adim];
}

export function OkulVeriPaketiBolumu({ durum }: OkulVeriPaketiBolumuProps) {
  return (
    <KatlanirBolum id="ayar-okul-veri-paketi" baslik={METIN.baslik} aciklama={METIN.aciklama}>
      <div className="flex flex-col gap-6">
        <div className="grid gap-3 sm:grid-cols-2">
          {PAKET_KIMLIKLERI.map((kimlik) => {
            const id = `okul-veri-paketi-${kimlik}`;
            const secili = durum.secim.paketler.includes(kimlik);
            return (
              <div key={kimlik} className="flex items-center gap-2">
                <Checkbox
                  id={id}
                  checked={secili}
                  disabled={durum.indiriliyor}
                  onCheckedChange={(checked) => {
                    const acik = checked === true;
                    const paketler = acik
                      ? [...durum.secim.paketler, kimlik]
                      : durum.secim.paketler.filter((k) => k !== kimlik);
                    durum.secimGuncelle({ ...durum.secim, paketler });
                  }}
                />
                <Label htmlFor={id}>{METIN.paketler[kimlik]}</Label>
              </div>
            );
          })}
        </div>

        <UyariKutusu tone="danger" baslik={METIN.hassas.baslik}>
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Checkbox
                id="okul-veri-paketi-hassas-tckn"
                checked={durum.secim.hassas.tckn}
                disabled={durum.indiriliyor}
                onCheckedChange={(checked) =>
                  durum.secimGuncelle({
                    ...durum.secim,
                    hassas: { ...durum.secim.hassas, tckn: checked === true },
                  })
                }
              />
              <Label htmlFor="okul-veri-paketi-hassas-tckn">{METIN.hassas.tckn}</Label>
            </div>
            {/* Y6-7 envanter 8 — disk şifrelemesi açık değilken "Sağlık" işaretlenemez; yanında kilit notu. */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Checkbox
                id="okul-veri-paketi-hassas-saglik"
                checked={durum.secim.hassas.saglik}
                disabled={durum.indiriliyor || durum.saglikKilitli}
                onCheckedChange={(checked) =>
                  durum.secimGuncelle({
                    ...durum.secim,
                    hassas: { ...durum.secim.hassas, saglik: checked === true },
                  })
                }
              />
              <Label htmlFor="okul-veri-paketi-hassas-saglik">{METIN.hassas.saglik}</Label>
              {durum.saglikKilitli ? (
                <span className="flex items-center gap-1 text-natural-text-muted">
                  <ShieldLock size={14} aria-hidden className="shrink-0" />
                  {MASAUSTU_METIN.diskSifreleme.secenekKilitli}
                </span>
              ) : null}
            </div>
            <p>{METIN.hassas.uyari}</p>
            {durum.hassasAcik ? (
              <div className="flex items-center gap-2">
                <Checkbox
                  id="okul-veri-paketi-hassas-onay"
                  checked={durum.hassasOnay}
                  disabled={durum.indiriliyor}
                  onCheckedChange={(checked) => durum.hassasOnayGuncelle(checked === true)}
                />
                <Label htmlFor="okul-veri-paketi-hassas-onay">{METIN.hassas.onay}</Label>
              </div>
            ) : null}
          </div>
        </UyariKutusu>

        {durum.indiriliyor ? (
          <div className="flex flex-col gap-3">
            <IlerlemeCubugu
              deger={durum.ilerleme?.yuzde ?? 0}
              etiket={METIN.ilerleme(adimEtiketi(durum.ilerleme?.adim), durum.ilerleme?.yuzde ?? 0)}
            />
            <Button variant="secondary" onClick={durum.iptal}>
              {METIN.iptal}
            </Button>
          </div>
        ) : null}

        <div>
          <Button loading={durum.indiriliyor} disabled={!durum.indirebilir} onClick={durum.indir}>
            {METIN.indir}
          </Button>
        </div>
      </div>
    </KatlanirBolum>
  );
}
