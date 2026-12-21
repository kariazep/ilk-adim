import { useId, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  DOCUMENT_TYPES,
  FINANCE_ITEM_TURLERI,
  grupListesi,
  type FinanceItem,
  type FinanceItemTur,
} from '@shared/finance';
import { cn } from '../../../lib/cn';
import { Button } from '../../../components/ui/button';
import { Label } from '../../../components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '../../../components/ui/sheet';
import { Switch } from '../../../components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../components/ui/tabs';
import { toast } from '../../../components/ui/toast';
import { financeKeys, saveFinanceItem } from '../api';
import { FINANCE_METIN, mapFinanceError } from '../messages';
import { KalemFormu } from './kalem-formu';
import { grupEtiketi } from './kalem-secici';

// features/finance/components/kalem-katalog-sheet.tsx — G99 Koşu D (D1): Gelir-Gider
// ekranının "Kalemler" paneli (spec §6.4; rotanın `expense.manage` kapısı Y5-5b'de kalktı).
// Sağdan açılan Sheet iki görünüm taşır: LİSTE (Yeni kalem düğmesi + Gider / Gelir
// sekmeleri + grup başlıklı kalem listesi) ve FORM (kalem-formu.tsx; Yeni kalem ya da
// Düzenle ile listenin YERİNE geçer, kayıt ya da Vazgeç listeye döndürür). Görünüm ve
// sekme bileşen durumudur; panel kapanırken görünüm listeye sıfırlanır (olay
// işleyicisinde — efekt gerekmez).
//
// Liste: her sekmede türün grup listesi sırasıyla (grupListesi) YALNIZ kalemi olan
// gruplar, her grup bir başlık (h3) + kalem listesi; grup içi sira artan, eşitlikte
// etiket Türkçe sıralı (kalem-secici.tsx ile aynı kural). Pasif kalemler de listelenir
// (burada yeniden açılabilirler). Satır: kalem adı, sistem kalemiyse nötr "Sistem"
// kimlik pili, varsayılan belge türü, hesap kodu (varsa), Aktif anahtarı, Düzenle.
//
// Aktif anahtarı save_finance_item'ı TAM yükle çağırır: RPC güncellemesi tam
// değiştirmedir (gönderilmeyen alan varsayılana döner), bu yüzden kalemin bütün
// alanları geri gönderilir, yalnız `aktif` tersine döner. Mutasyon o satırda sürerken
// anahtar devre dışıdır; başarıda katalog sorgusu (financeKeys.items) geçersiz kılınır,
// hata toast olur. Kalem adları katalogdan gelir, kodda yazılmaz.
//
// "Sistem" pili kategori/kimlik etiketidir: semantic tonlu rozet bileşeni KULLANILMAZ,
// gider-listesi.tsx'teki belge pili ile AYNI nötr kimlik pili sınıfı yazılır (§9.4).
// Dokunma hedefi: anahtar + "Aktif" metni min-h-11 sarmalayıcıdadır ve metin anahtara
// bağlı bir etikettir (metne dokunmak da anahtarı çevirir).
const BELGE_TUR_ETIKET = new Map(DOCUMENT_TYPES.map((tur) => [tur.slug, tur.etiket]));
const SISTEM_PILI_SINIF =
  'inline-flex min-h-6 items-center rounded-lg px-2 py-0.5 text-caption font-semibold bg-natural-cream text-natural-text-secondary';

type Gorunum = { tip: 'liste' } | { tip: 'form'; kalem?: FinanceItem };
const LISTE: Gorunum = { tip: 'liste' };

export interface KalemKatalogSheetProps {
  orgId: string;
  /** Okulun kalem kataloğu (pasifler dahil, her iki tür). */
  items: ReadonlyArray<FinanceItem>;
  acik: boolean;
  onAcikChange(acik: boolean): void;
}

function turSec(deger: string): FinanceItemTur | undefined {
  return FINANCE_ITEM_TURLERI.find((tur) => tur === deger);
}

function kalemSirala(a: FinanceItem, b: FinanceItem): number {
  return a.sira - b.sira || a.etiket.localeCompare(b.etiket, 'tr');
}

interface KalemSatiriProps {
  orgId: string;
  item: FinanceItem;
  onDuzenle: (item: FinanceItem) => void;
}

function KalemSatiri({ orgId, item, onDuzenle }: KalemSatiriProps) {
  const queryClient = useQueryClient();
  const etiketId = useId();
  const anahtarId = useId();
  const { kalemler } = FINANCE_METIN;

  const anahtarMutation = useMutation({
    mutationFn: () =>
      saveFinanceItem(orgId, {
        slug: item.slug,
        tur: item.tur,
        grup: item.grup,
        etiket: item.etiket,
        aciklama: item.aciklama ?? undefined,
        varsayilanBelgeTuru: item.varsayilanBelgeTuru,
        thpKodu: item.thpKodu ?? undefined,
        aktif: !item.aktif,
        sira: item.sira,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: financeKeys.items(orgId) });
    },
    onError: (error: unknown) => toast.error(mapFinanceError(error)),
  });

  return (
    <li data-testid="kalem-satiri" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            id={etiketId}
            className={cn(
              'min-w-0 break-words text-body font-semibold',
              item.aktif ? 'text-natural-text' : 'text-natural-text-secondary',
            )}
          >
            {item.etiket}
          </span>
          {item.sistemTuru ? <span className={SISTEM_PILI_SINIF}>{kalemler.sistem}</span> : null}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-natural-text-secondary">
          <span>{BELGE_TUR_ETIKET.get(item.varsayilanBelgeTuru) ?? item.varsayilanBelgeTuru}</span>
          {item.thpKodu ? <span>{`${kalemler.thp} ${item.thpKodu}`}</span> : null}
        </div>
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-x-3">
        <div className="flex min-h-11 items-center gap-2">
          <Switch
            id={anahtarId}
            checked={item.aktif}
            disabled={anahtarMutation.isPending}
            onCheckedChange={() => anahtarMutation.mutate()}
            aria-label={kalemler.aktifAria(item.etiket)}
          />
          <Label htmlFor={anahtarId} className="flex min-h-11 cursor-pointer items-center">
            {kalemler.aktif}
          </Label>
        </div>
        <Button type="button" variant="ghost" size="sm" aria-describedby={etiketId} onClick={() => onDuzenle(item)}>
          {kalemler.duzenle}
        </Button>
      </div>
    </li>
  );
}

interface KalemListesiProps {
  orgId: string;
  tur: FinanceItemTur;
  items: ReadonlyArray<FinanceItem>;
  onDuzenle: (item: FinanceItem) => void;
}

// Bir sekmenin içeriği: türün grup listesi sırasıyla yalnız kalemi olan gruplar. Grubu
// türün listesinde olmayan kalem (olmamalı; finance_items_grup_check engeller) atlanır.
function KalemListesi({ orgId, tur, items, onDuzenle }: KalemListesiProps) {
  const gruplar = grupListesi(tur)
    .map((grup) => ({
      grup,
      kalemler: items.filter((item) => item.tur === tur && item.grup === grup).sort(kalemSirala),
    }))
    .filter((bolum) => bolum.kalemler.length > 0);

  if (gruplar.length === 0) {
    return <p className="text-body text-natural-text-secondary">{FINANCE_METIN.kalemler.bos}</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {gruplar.map(({ grup, kalemler }) => (
        <section key={grup} className="flex flex-col gap-1">
          <h3 className="text-caption font-semibold text-natural-text-secondary">{grupEtiketi(tur, grup)}</h3>
          <ul className="flex flex-col divide-y divide-natural-border-subtle">
            {kalemler.map((item) => (
              <KalemSatiri key={item.slug} orgId={orgId} item={item} onDuzenle={onDuzenle} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function KalemKatalogSheet({ orgId, items, acik, onAcikChange }: KalemKatalogSheetProps) {
  const [aktifSekme, setAktifSekme] = useState<FinanceItemTur>('gider');
  const [gorunum, setGorunum] = useState<Gorunum>(LISTE);
  const { kalemler } = FINANCE_METIN;

  function listeyeDon() {
    setGorunum(LISTE);
  }

  function formAc(kalem?: FinanceItem) {
    setGorunum({ tip: 'form', kalem });
  }

  return (
    <Sheet
      open={acik}
      onOpenChange={(yeniAcik) => {
        if (!yeniAcik) listeyeDon();
        onAcikChange(yeniAcik);
      }}
    >
      <SheetContent side="right" className="w-full gap-4 overflow-y-auto sm:w-96" data-testid="kalem-katalog-sheet">
        <SheetHeader>
          <SheetTitle>{kalemler.baslik}</SheetTitle>
          <SheetDescription>{kalemler.aciklama}</SheetDescription>
        </SheetHeader>
        {gorunum.tip === 'form' ? (
          <KalemFormu
            key={gorunum.kalem?.slug ?? 'yeni'}
            orgId={orgId}
            tur={gorunum.kalem?.tur ?? aktifSekme}
            kalem={gorunum.kalem}
            onBasari={listeyeDon}
            onVazgec={listeyeDon}
          />
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex justify-end">
              <Button type="button" variant="secondary" size="sm" onClick={() => formAc()}>
                {kalemler.yeni}
              </Button>
            </div>
            <Tabs
              value={aktifSekme}
              onValueChange={(deger) => {
                const tur = turSec(deger);
                if (tur) setAktifSekme(tur);
              }}
            >
              <TabsList>
                <TabsTrigger value="gider">{kalemler.sekme.gider}</TabsTrigger>
                <TabsTrigger value="gelir">{kalemler.sekme.gelir}</TabsTrigger>
              </TabsList>
              <TabsContent value="gider">
                <KalemListesi orgId={orgId} tur="gider" items={items} onDuzenle={formAc} />
              </TabsContent>
              <TabsContent value="gelir">
                <KalemListesi orgId={orgId} tur="gelir" items={items} onDuzenle={formAc} />
              </TabsContent>
            </Tabs>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
