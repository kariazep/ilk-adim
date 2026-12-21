import { useState } from 'react';
import { formatPhoneTR } from '@shared/children-sabitler';
import { maskeleTelefon } from '@shared/mask';
import { cn } from '../../../lib/cn';
import { Badge, ROZET_BICIM } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { EmptyState } from '../../../components/ui/empty-state';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { MaskeliDeger } from '../../../components/ui/maskeli-deger';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Skeleton } from '../../../components/ui/skeleton';
import { toast } from '../../../components/ui/toast';
import { VeriTablosu, VeriKarti } from '../../../components/ui/veri-tablosu';
import { logPiiView } from '../../privacy/reveal-api';
import { MASKELEME_METIN } from '../../privacy/reveal-messages';
import type { ChildContactStatus } from '@shared/contacts';
import type { ContactFilters, ContactRow } from '../api';
import { GUARDIANS_METIN } from '../messages';
import { CONTACTS_METIN, CONTACT_DURUM_TONE } from '../../contacts/messages';
import type { UpdateChildContactInput } from '../../contacts/api';
import { KisiRetDialog } from './kisi-ret-dialog';
import { KisiDuzenleDialog } from './kisi-duzenle-dialog';

// features/guardians/components/kisi-listesi.tsx — G68-C1 Görev 1 (Sonnet-A;
// spec §3, PLAN "Dalga C" GÖREV 1). "Diğer kişiler" sekmesi — okul geneli
// child_contacts kuyruğu: durum süzgeci + arama + tablo + durum makinesi
// eylemleri (pending→onayla/reddet, approved→düzenle/sil, rejected→işlem
// yok — RPC kapıları 20260806120000_kisiler_sema.sql: resolve YALNIZ
// pending, update/delete YALNIZ approved). Üç dialogun (ret/düzenle/sil)
// açık/seçili-satır state'i BU bileşenin İÇİNDE (görev kartı BİLEŞEN 2).
//
// `orgId` — görev kartındaki KisiListesiProps taslağında YOKTU; `onGuncelle`
// prop'u `UpdateChildContactInput`in TAMAMINI (organizationId dahil) ister,
// ve `ContactRow`da organizationId ALANI YOK (api.ts:ContactRow) — bu prop
// olmadan sözleşme YERİNE GETİRİLEMEZ. Bu, dosya TAMAMEN bana ait olduğu için
// (kapsam ihlali DEĞİL, C2 rotası bu bileşeni `orgId={organizationId}` ile
// çağıracak) eklenen minimal bir tamamlayıcı prop — raporun `notlar`
// alanında ayrıca belirtilir.

const SENTINEL_TUMU = 'tumu';

export interface KisiListesiProps {
  satirlar: ContactRow[];
  yukleniyor: boolean;
  hata: boolean;
  onTekrarDene: () => void;
  suzgecler: ContactFilters;
  onSuzgec: (yama: Partial<ContactFilters>) => void;
  dahaVar: boolean;
  dahaFazlaYukleniyor: boolean;
  onDahaFazla: () => void;
  onOnayla: (kisi: ContactRow) => void;
  // G68-C2 Opus bulgusu (1) — üç dialog artık mutasyon Promise'i ÇÖZÜLÜNCE
  // kapanır, REDDEDİLİNCE açık kalır (hata zaten toast'la bildirilir; dialog
  // açık kalması kullanıcının notunu/düzenlemesini kaybetmemesini sağlar).
  onReddet: (kisi: ContactRow, not: string) => Promise<unknown>;
  onGuncelle: (input: UpdateChildContactInput) => Promise<unknown>;
  onSil: (kisi: ContactRow) => Promise<unknown>;
  islemde: boolean;
  orgId: string;
}

const G = GUARDIANS_METIN;

export function KisiListesi({
  satirlar,
  yukleniyor,
  hata,
  onTekrarDene,
  suzgecler,
  onSuzgec,
  dahaVar,
  dahaFazlaYukleniyor,
  onDahaFazla,
  onOnayla,
  onReddet,
  onGuncelle,
  onSil,
  islemde,
  orgId,
}: KisiListesiProps) {
  const [retKisi, setRetKisi] = useState<ContactRow | null>(null);
  const [duzenleKisi, setDuzenleKisi] = useState<ContactRow | null>(null);
  const [silKisi, setSilKisi] = useState<ContactRow | null>(null);

  const filtreAktif = suzgecler.status !== null || suzgecler.search.trim() !== '';

  // veli-listesi.tsx'teki F-11 kalıbıyla BİREBİR AYNI: 375px'te her kontrol
  // tam genişlik + dikey istif; sm ve üstünde bugünkü yatay şerit (w-64/w-44)
  // AYNEN korunur.
  const filtreCubugu = (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="kisi-durum-suzgec">{G.kisiler.sutunlar.durum}</Label>
        <Select
          value={suzgecler.status ?? SENTINEL_TUMU}
          onValueChange={(v) =>
            onSuzgec({ status: v === SENTINEL_TUMU ? null : (v as ChildContactStatus) })
          }
        >
          <SelectTrigger id="kisi-durum-suzgec" aria-label={G.kisiler.sutunlar.durum} className="w-full sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SENTINEL_TUMU}>{G.kisiler.suzgec.tumu}</SelectItem>
            <SelectItem value="pending">{G.kisiler.suzgec.bekleyen}</SelectItem>
            <SelectItem value="approved">{G.kisiler.suzgec.onayli}</SelectItem>
            <SelectItem value="rejected">{G.kisiler.suzgec.reddedilen}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="kisi-arama">{G.kisiler.aramaPlaceholder}</Label>
        <Input
          id="kisi-arama"
          value={suzgecler.search}
          onChange={(e) => onSuzgec({ search: e.target.value })}
          placeholder={G.kisiler.aramaPlaceholder}
          className="w-full sm:w-64"
        />
      </div>
    </div>
  );

  if (yukleniyor) {
    return (
      <div className="flex flex-col gap-4">
        {filtreCubugu}
        <div className="flex flex-col gap-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      </div>
    );
  }

  if (hata) {
    return (
      <div className="flex flex-col gap-4">
        {filtreCubugu}
        <EmptyState
          title={G.hataDurumu.baslik}
          description={G.hataDurumu.aciklama}
          action={<Button onClick={onTekrarDene}>{G.hataDurumu.tekrarDene}</Button>}
        />
      </div>
    );
  }

  if (satirlar.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        {filtreCubugu}
        <EmptyState title={filtreAktif ? G.kisiler.bos : G.bosDurum.kisiYok} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {filtreCubugu}
      <VeriTablosu
        className="min-w-4xl"
        kolonlar={[
          G.kisiler.sutunlar.ad,
          G.kisiler.sutunlar.cocuk,
          G.kisiler.sutunlar.iliski,
          G.kisiler.sutunlar.telefon,
          G.kisiler.sutunlar.teslim,
          G.kisiler.sutunlar.durum,
          G.kisiler.sutunlar.talepEden,
          G.kisiler.sutunlar.eylem,
        ]}
        etiket={G.sekmeler.kisiler}
        kartlar={satirlar.map((row) => (
          <KisiKarti
            key={row.id}
            row={row}
            islemde={islemde}
            onOnayla={() => onOnayla(row)}
            onReddet={() => setRetKisi(row)}
            onDuzenle={() => setDuzenleKisi(row)}
            onSil={() => setSilKisi(row)}
            orgId={orgId}
          />
        ))}
      >
        {satirlar.map((row) => (
          <tr key={row.id} className="border-b border-natural-border-subtle last:border-0">
            <td className="px-4 py-3 text-body font-semibold text-natural-text">{row.name}</td>
            <td className="px-4 py-3">
              <div className="flex flex-col">
                <span className="text-body text-natural-text">{row.cocukAd}</span>
                {row.sinifAd ? (
                  <span className="text-caption text-natural-text-muted">{row.sinifAd}</span>
                ) : null}
              </div>
            </td>
            <td className="px-4 py-3 text-body text-natural-text">{row.relationship}</td>
            <td className="px-4 py-3">
              {/* G80 K8 — telefon varsayılan MASKELİ (routes/children/
                  index.tsx'teki birincil veli telefonu `MaskeliDeger` deseni AYNEN); entity 'child' (bu kişi
                  bir çocuğun kaydına bağlı), field 'contact_phone'. */}
              <MaskeliDeger
                maskeli={maskeleTelefon(row.phone)}
                tam={formatPhoneTR(row.phone)}
                onGoster={() => logPiiView(orgId, 'child', row.childId, 'contact_phone')}
                onHata={() => toast.error(MASKELEME_METIN.hata)}
                gosterEtiketi={MASKELEME_METIN.goster}
                gizleEtiketi={MASKELEME_METIN.gizle}
                gosterAriaLabel={MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, row.name)}
                gizleAriaLabel={MASKELEME_METIN.gizleAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, row.name)}
                degerClassName="text-body text-natural-text"
              />
            </td>
            <td className="px-4 py-3">
              {row.canPickup ? (
                <span className={cn(ROZET_BICIM, 'bg-accent-blue-bg text-accent-blue')}>
                  {CONTACTS_METIN.teslimAlabilir}
                </span>
              ) : (
                <span className="text-body text-natural-text-muted">—</span>
              )}
            </td>
            <td className="px-4 py-3">
              <Badge tone={CONTACT_DURUM_TONE[row.status]}>{G.kisiler.durum[row.status]}</Badge>
            </td>
            <td className="px-4 py-3 text-body text-natural-text">{G.kisiler.talepEden[row.talepEden]}</td>
            <td className="px-4 py-3">
              {row.status === 'pending' ? (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => onOnayla(row)} disabled={islemde}>
                    {G.kisiler.onayla}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setRetKisi(row)} disabled={islemde}>
                    {G.kisiler.reddet}
                  </Button>
                </div>
              ) : row.status === 'approved' ? (
                <div className="flex flex-wrap gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setDuzenleKisi(row)} disabled={islemde}>
                    {G.kisiler.duzenle}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setSilKisi(row)} disabled={islemde}>
                    {G.kisiler.sil}
                  </Button>
                </div>
              ) : (
                <span className="text-caption text-natural-text-muted">{G.kisiler.islemYok}</span>
              )}
            </td>
          </tr>
        ))}
      </VeriTablosu>
      {dahaVar ? (
        <Button variant="secondary" loading={dahaFazlaYukleniyor} onClick={onDahaFazla}>
          {G.sayfalama.dahaFazla}
        </Button>
      ) : (
        <p className="text-caption text-natural-text-muted">{G.sayfalama.hepsiYuklendi}</p>
      )}

      <KisiRetDialog
        open={retKisi !== null}
        onOpenChange={(acik) => {
          if (!acik) setRetKisi(null);
        }}
        kisiAd={retKisi?.name ?? ''}
        loading={islemde}
        onReddet={(not) => {
          if (!retKisi) return;
          void onReddet(retKisi, not)
            .then(() => setRetKisi(null))
            .catch(() => {});
        }}
      />

      <KisiDuzenleDialog
        open={duzenleKisi !== null}
        onOpenChange={(acik) => {
          if (!acik) setDuzenleKisi(null);
        }}
        kisi={duzenleKisi}
        loading={islemde}
        onKaydet={(values) => {
          if (!duzenleKisi) return;
          void onGuncelle({
            organizationId: orgId,
            contactId: duzenleKisi.id,
            childId: duzenleKisi.childId,
            name: values.name,
            relationship: values.relationship,
            phone: values.phone,
            canPickup: values.canPickup,
          })
            .then(() => setDuzenleKisi(null))
            .catch(() => {});
        }}
      />

      <ConfirmDialog
        open={silKisi !== null}
        onOpenChange={(acik) => {
          if (!acik) setSilKisi(null);
        }}
        title={G.kisiler.silOnay.baslik}
        description={G.kisiler.silOnay.aciklama}
        confirmLabel={G.kisiler.silOnay.onayla}
        tone="danger"
        loading={islemde}
        onConfirm={() => {
          if (!silKisi) return;
          void onSil(silKisi)
            .then(() => setSilKisi(null))
            .catch(() => {});
        }}
      />
    </div>
  );
}

// G93-C-1 — kart görünümü (<768px) için tbody satırının DOM emsali. AYNI
// durum makinesi (pending→onayla/reddet, approved→düzenle/sil, diğer→işlem
// yok), AYNI `MaskeliDeger`/`logPiiView` davranışı. B-2 kuralı (birden çok
// düğmede ilki primary) — pending'de Onayla, approved'da Düzenle KARTTA
// primary (Reddet/Sil ghost KALIR, tablodaki gibi).
interface KisiKartiProps {
  row: ContactRow;
  islemde: boolean;
  onOnayla: () => void;
  onReddet: () => void;
  onDuzenle: () => void;
  onSil: () => void;
  orgId: string;
}

function KisiKarti({ row, islemde, onOnayla, onReddet, onDuzenle, onSil, orgId }: KisiKartiProps) {
  return (
    <VeriKarti
      baslik={row.name}
      rozet={<Badge tone={CONTACT_DURUM_TONE[row.status]}>{G.kisiler.durum[row.status]}</Badge>}
      alanlar={[
        {
          etiket: G.kisiler.sutunlar.cocuk,
          deger: (
            <div className="flex flex-col">
              <span className="text-body text-natural-text">{row.cocukAd}</span>
              {row.sinifAd ? <span className="text-caption text-natural-text-muted">{row.sinifAd}</span> : null}
            </div>
          ),
        },
        { etiket: G.kisiler.sutunlar.iliski, deger: row.relationship },
        {
          etiket: G.kisiler.sutunlar.telefon,
          deger: (
            <MaskeliDeger
              maskeli={maskeleTelefon(row.phone)}
              tam={formatPhoneTR(row.phone)}
              onGoster={() => logPiiView(orgId, 'child', row.childId, 'contact_phone')}
              onHata={() => toast.error(MASKELEME_METIN.hata)}
              gosterEtiketi={MASKELEME_METIN.goster}
              gizleEtiketi={MASKELEME_METIN.gizle}
              gosterAriaLabel={MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, row.name)}
              gizleAriaLabel={MASKELEME_METIN.gizleAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, row.name)}
              degerClassName="text-body text-natural-text"
            />
          ),
        },
        {
          etiket: G.kisiler.sutunlar.teslim,
          deger: row.canPickup ? (
            <span className={cn(ROZET_BICIM, 'bg-accent-blue-bg text-accent-blue')}>
              {CONTACTS_METIN.teslimAlabilir}
            </span>
          ) : (
            <span className="text-body text-natural-text-muted">—</span>
          ),
        },
        { etiket: G.kisiler.sutunlar.talepEden, deger: G.kisiler.talepEden[row.talepEden] },
      ]}
      islemler={
        row.status === 'pending' ? (
          <>
            <Button size="sm" onClick={onOnayla} disabled={islemde}>
              {G.kisiler.onayla}
            </Button>
            <Button variant="ghost" size="sm" onClick={onReddet} disabled={islemde}>
              {G.kisiler.reddet}
            </Button>
          </>
        ) : row.status === 'approved' ? (
          <>
            <Button size="sm" onClick={onDuzenle} disabled={islemde}>
              {G.kisiler.duzenle}
            </Button>
            <Button variant="ghost" size="sm" onClick={onSil} disabled={islemde}>
              {G.kisiler.sil}
            </Button>
          </>
        ) : (
          <span className="text-caption text-natural-text-muted">{G.kisiler.islemYok}</span>
        )
      }
    />
  );
}
