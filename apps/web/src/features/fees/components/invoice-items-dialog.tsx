import { useId, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  formatTutar,
  invoiceItemsSchema,
  INVOICE_ITEM_TURLERI,
  kalemToplam,
  ortukKalemler,
  type InvoiceItemInput,
  type InvoiceItemTur,
} from '@shared/fees';
import { trSayiAyristir } from '@shared/sayi';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Input } from '../../../components/ui/input';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { feeKeys, updateInvoiceItems, type InvoiceFilters, type InvoiceRow } from '../api';
import { FEES_METIN, mapFeeError } from '../messages';

// features/fees/components/invoice-items-dialog.tsx — G89-B (K11-b): "Kalemleri
// düzenle" satır eylemiyle açılan, bir faturanın kalemlerini (invoice_items)
// düzenleyen dialog. payment-sheet.tsx İLE AYNI null-güvenli `invoice` prop +
// `key={invoice?.id ?? 'closed'}` remount kalıbı (routes/fees/index.tsx bu
// bileşeni BÖYLE mount eder) — RHF KULLANILMAZ: satırlar düz `useState` ile
// tutulur (invoiceItemsSchema BİR DİZİ şeması, react-hook-form'un tekil alan
// odaklı Controller modeline uymuyor), "Kaydet" anında `invoiceItemsSchema.
// safeParse` ile TOPLU doğrulanır (ADIM 4 AYNEN).
//
// G114-A (T2): tutar alanı HAM METİN tutulur (`tutarMetin`, `inputMode="decimal"`
// metin girişi). Sayı türünde (number) girdi Türkçe biçimi ("1.250,50") tarayıcıya
// göre bozuyor, boş alanı da sessizce 0 sayıyordu. Kaydet'te her satırın metni
// `trSayiAyristir` ile sayıya çevrilir ve `invoiceItemsSchema` ile doğrulanır;
// boş ya da geçersiz tutar SATIR İÇİNDE (`role="alert"`) gösterilir ve mutation
// çağrılmaz. Canlı toplam yalnız gösterimdir: çözümlenemeyen metin 0 sayılır.
//
// Satır kontrolleri BİLEREK FormField/Label KULLANMAZ (guardians-form.tsx'in
// tekrarlı Label deseninden FARKLI): her satır aynı üç görünür sütun başlığını
// (Tür/Ad/Tutar) paylaşır, bu yüzden erişilebilir ad `aria-label` ile satır
// numarasına göre (1-bazlı `sira`) ayrıştırılır (web e2e kura kabul
// testinin — Y7-7'de silindi — "TEKRARLI FormField etiketleri" dersiyle AYNI kaçınma).
export interface InvoiceItemsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  invoice: InvoiceRow | null;
  filters: InvoiceFilters;
}

const MAKS_KALEM = 20;

// Dialogun İÇ satır durumu: tutar, kullanıcının yazdığı HAM METİN olarak
// tutulur (`tutarMetin`); sayıya çevirme yalnız Kaydet'te ve canlı toplamda
// yapılır. `tutarHata` o satırın Kaydet'teki doğrulama sonucudur, tutar alanı
// değişince temizlenir.
interface KalemSatiri {
  tur: InvoiceItemTur;
  ad: string;
  tutarMetin: string;
  tutarHata: string | null;
}

// `invoice.kalemler` (kayıtlı, `id`/`feeAdjustmentId` taşıyan geniş tip) bu
// dialogun İÇ state'ine indirgenir — Kaydet'te yalnız tur/ad/tutar üçlüsü
// `updateInvoiceItems`e gider (K4 sözleşmesi, `InvoiceItemInput` AYNEN).
// G114-A2 (F4): kayıtlı tutar Türkçe biçimle ("1.250,50") ön-doldurulur;
// `trSayiAyristir` aynı değeri geri okur, kullanıcı değiştirmeden Kaydet'e bassa
// da payload kayıtlı tutarla birebir aynıdır (eskiden ham "1250.5" metni yazılırdı).
// Kalemsiz (eski) fatura → `ortukKalemler` (tek örtük `aidat` satırı, @shared/
// fees'in K2 türetimi — bu katman TEKRAR TÜRETMEZ, doğrudan çağırır).
function baslangicSatirlari(invoice: InvoiceRow | null): KalemSatiri[] {
  if (!invoice) return [];
  const kalemler = invoice.kalemler ?? ortukKalemler(invoice.feePlanName, invoice.amount);
  return kalemler.map((kalem) => ({
    tur: kalem.tur,
    ad: kalem.ad,
    tutarMetin: kalem.tutar.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    tutarHata: null,
  }));
}

// Canlı toplam yalnız GÖSTERİM içindir: çözümlenemeyen metin 0 sayılır (hata
// Kaydet'te satır içinde çıkar); kaydedilen değer her zaman şemadan geçer.
function canliTutar(metin: string): number {
  const sayi = trSayiAyristir(metin);
  return typeof sayi === 'number' && Number.isFinite(sayi) ? sayi : 0;
}

// Şema sorunu bir satırın tutarına aitse o satırın dizin numarası, değilse
// null: tutar dışı sorunlar (ad, tür, kalem sayısı, aidat zorunluluğu) satır
// içine yazılmaz, eskisi gibi toast olarak kalır.
function tutarSatiri(sorun: { path: readonly PropertyKey[] }): number | null {
  const [satirNo, alan] = sorun.path;
  return typeof satirNo === 'number' && alan === 'tutar' ? satirNo : null;
}

export function InvoiceItemsDialog({ open, onOpenChange, orgId, invoice, filters }: InvoiceItemsDialogProps) {
  const queryClient = useQueryClient();
  // Satır içi tutar hatalarının `aria-describedby` bağı için bileşen başına tek önek.
  const hataOnek = useId();
  const [satirlar, setSatirlar] = useState<KalemSatiri[]>(() => baslangicSatirlari(invoice));

  const mutation = useMutation({
    mutationFn: (values: InvoiceItemInput[]) => updateInvoiceItems(orgId, (invoice as InvoiceRow).id, values),
    onSuccess: () => {
      toast.success(FEES_METIN.kalemler.basarili);
      void queryClient.invalidateQueries({ queryKey: feeKeys.invoices(orgId, filters, null) });
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(mapFeeError(error));
    },
  });

  function satirGuncelle(index: number, patch: Partial<KalemSatiri>) {
    setSatirlar((prev) => prev.map((satir, i) => (i === index ? { ...satir, ...patch } : satir)));
  }

  function satirEkle() {
    if (satirlar.length >= MAKS_KALEM) return;
    setSatirlar((prev) => [...prev, { tur: 'ek_kalem', ad: '', tutarMetin: '', tutarHata: null }]);
  }

  function satirSil(index: number) {
    setSatirlar((prev) => prev.filter((_, i) => i !== index));
  }

  function kaydet() {
    const aday = satirlar.map((satir) => ({
      tur: satir.tur,
      ad: satir.ad,
      tutar: trSayiAyristir(satir.tutarMetin),
    }));
    const sonuc = invoiceItemsSchema.safeParse(aday);
    if (sonuc.success) {
      mutation.mutate(sonuc.data);
      return;
    }
    // Tutar sorunları ilgili satırın altında gösterilir (satır başına İLK sorun;
    // boş ya da sayıya çevrilemeyen metin `invalid_type` verir, diğerlerinin
    // mesajı şemadan gelir). Tutar dışı sorunlar eskisi gibi tek toast olur.
    // Her iki durumda mutation ÇAĞRILMAZ.
    const sorunlar = sonuc.error.issues;
    const tutarMesajlari = new Map<number, string>();
    for (const sorun of sorunlar) {
      const satirNo = tutarSatiri(sorun);
      if (satirNo !== null && !tutarMesajlari.has(satirNo)) {
        tutarMesajlari.set(satirNo, sorun.code === 'invalid_type' ? FEES_METIN.kalemDialog.tutarHata : sorun.message);
      }
    }
    setSatirlar((onceki) => onceki.map((satir, i) => ({ ...satir, tutarHata: tutarMesajlari.get(i) ?? null })));
    const digerSorun = sorunlar.find((sorun) => tutarSatiri(sorun) === null);
    if (digerSorun || tutarMesajlari.size === 0) {
      toast.error(digerSorun?.message ?? FEES_METIN.hatalar.gecersiz_girdi);
    }
  }

  // "Sil" yalnız aidat türündeki SON kalemi kilitler (ADIM 4 kuralı):
  // `invoiceItemsSchema`nın "en az bir aidat" superRefine'ıyla BİREBİR aynı
  // ön koşulu istemci tarafında ÖNCEDEN uygular (kullanıcı geçersiz bir
  // duruma asla ULAŞAMAZ, yalnız safeParse'a bırakılmaz).
  const aidatSayisi = satirlar.filter((satir) => satir.tur === 'aidat').length;
  const canliToplam = kalemToplam(satirlar.map((satir) => ({ tur: satir.tur, tutar: canliTutar(satir.tutarMetin) })));
  const kalemDolu = satirlar.length >= MAKS_KALEM;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
      }}
    >
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{FEES_METIN.kalemDialog.baslik}</DialogTitle>
          <DialogDescription>{FEES_METIN.kalemDialog.aciklama}</DialogDescription>
        </DialogHeader>
        {invoice ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-[2fr_3fr_2fr_auto] gap-2 px-1 text-caption font-semibold text-natural-text-muted">
                <span>{FEES_METIN.kalemler.kolonlar.tur}</span>
                <span>{FEES_METIN.kalemler.kolonlar.ad}</span>
                <span>{FEES_METIN.kalemler.kolonlar.tutar}</span>
                <span className="sr-only">{FEES_METIN.kalemler.sil}</span>
              </div>
              {satirlar.map((satir, index) => {
                const sira = index + 1;
                const silinemez = satir.tur === 'aidat' && aidatSayisi <= 1;
                const hataKimligi = `${hataOnek}-tutar-hata-${sira}`;
                // Hata satırı tutar hücresini uzatır: denetimler üste hizalanır
                // (aksi hâlde Tür/Ad kutuları hata görününce aşağı kayar).
                return (
                  <div key={sira} className="grid grid-cols-[2fr_3fr_2fr_auto] items-start gap-2">
                    <Select
                      value={satir.tur}
                      onValueChange={(value) => satirGuncelle(index, { tur: value as InvoiceItemTur })}
                    >
                      <SelectTrigger aria-label={FEES_METIN.kalemDialog.satirTurAria(sira)}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {INVOICE_ITEM_TURLERI.map((tur) => (
                          <SelectItem key={tur} value={tur}>
                            {FEES_METIN.kalemler.turEtiketleri[tur]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      aria-label={FEES_METIN.kalemDialog.satirAdAria(sira)}
                      value={satir.ad}
                      onChange={(e) => satirGuncelle(index, { ad: e.target.value })}
                    />
                    <div className="flex flex-col gap-1">
                      <Input
                        aria-label={FEES_METIN.kalemDialog.satirTutarAria(sira)}
                        inputMode="decimal"
                        value={satir.tutarMetin}
                        onChange={(e) => satirGuncelle(index, { tutarMetin: e.target.value, tutarHata: null })}
                        error={satir.tutarHata !== null}
                        aria-describedby={satir.tutarHata !== null ? hataKimligi : undefined}
                      />
                      {satir.tutarHata !== null ? (
                        <p id={hataKimligi} role="alert" className="text-caption text-semantic-danger">
                          {satir.tutarHata}
                        </p>
                      ) : null}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="mt-1.5 pointer-coarse:mt-0"
                      disabled={silinemez}
                      title={silinemez ? FEES_METIN.kalemDialog.aidatSilinemez : undefined}
                      aria-label={FEES_METIN.kalemDialog.satirSilAria(sira)}
                      onClick={() => satirSil(index)}
                    >
                      {FEES_METIN.kalemler.sil}
                    </Button>
                  </div>
                );
              })}
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="self-start"
              disabled={kalemDolu}
              title={kalemDolu ? FEES_METIN.kalemler.enFazlaYirmi : undefined}
              onClick={satirEkle}
            >
              {FEES_METIN.kalemler.ekle}
            </Button>

            <div className="flex items-center justify-between border-t border-natural-border-subtle pt-3">
              <span className="text-body font-semibold text-natural-text">{FEES_METIN.kalemler.toplam}</span>
              <span className="text-body font-semibold text-natural-text tabular-nums">{formatTutar(canliToplam)}</span>
            </div>

            <DialogFooter>
              <Button type="button" loading={mutation.isPending} onClick={kaydet}>
                {FEES_METIN.kalemler.kaydet}
              </Button>
            </DialogFooter>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
