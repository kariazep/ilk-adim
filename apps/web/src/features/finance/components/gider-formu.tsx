import { useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { PAYMENT_METHODS } from '@shared/fees';
import { giderSchema, DOCUMENT_TYPES, type FinanceItem, type GiderInput } from '@shared/finance';
import { cn } from '../../../lib/cn';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { DatePicker } from '../../../components/ui/date-picker';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import {
  deleteFinanceFile,
  financeKeys,
  saveExpense,
  signFinanceFileView,
  uploadFinanceDocument,
  type ExpenseRow,
} from '../api';
import { EXPENSE_CATEGORY_ACCENT_CLASSES, FINANCE_METIN, mapFinanceError } from '../messages';
import { BelgeDosyasiAlani } from './belge-dosyasi-alani';
import { KalemSecici, grupEtiketi } from './kalem-secici';

// features/finance/components/gider-formu.tsx — G99 Koşu C (C4): gider ekle,
// düzenle ve kopyala formu (routes/finance/analytics.tsx'te Sheet içinde; spec
// §6.2). Dalga 4 Görev 10'daki "Yeni Okul Gideri Tanımla" formunun (AidatPanel
// klonu, izin-formu.tsx'in DatePicker+FormField iskeleti) yerine geçer: serbest
// kategori seçici gruplu KalemSecici oldu, grup kalemden türeyen salt-okunur
// accent pili, ödeme yöntemi + karşı taraf + tek belge dosyası eklendi.
// Tarih alanı `disableFuture` ALMAZ: fatura/harcama tarihi ileri tarihli de
// olabilir (ör. peşin ödenen bir fatura).
//
// Başlangıç değerleri mount anında okunur (route formu `key` ile yeniden bağlar):
// kayıt → satırdan; kopya → satırdan ama tarih bugün, belge no boş, dosya yok ve
// kalem katalogda AKTİF değilse boş (save_expense yeni kayıtta pasif kalemi
// reddeder); hiçbiri → boş form.
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function toPickerDate(value: string): Date | undefined {
  if (!ISO_DATE_PATTERN.test(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toFormDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

// Radix Select boş dize kabul etmez (G66 dersi): "Belirtilmedi" seçeneği bu
// sentinel değerle temsil edilir ve forma undefined olarak yazılır.
const ODEME_YOK = 'yok';

// Grup pilinin accent sınıfı (grup slug'ı katalogdan string gelir; bilinmeyen
// grup nötr 'diger' tonuna düşer).
function grupSinifi(grup: string): string {
  const siniflar: Record<string, string | undefined> = EXPENSE_CATEGORY_ACCENT_CLASSES;
  return siniflar[grup] ?? EXPENSE_CATEGORY_ACCENT_CLASSES.diger;
}

// fee-plan-dialog.tsx'teki amount alanı İLE AYNI köprü: amount OPSİYONEL DEĞİL
// (giderSchema'da .optional() yok) — boş→undefined kaçış yolu BURADA
// KULLANILAMAZ, ham metin `unknown` köprüsüyle number alanına yazılır (submit
// anında zod coerce çevirir/doğrular).
function baslangicDegerleri(items: ReadonlyArray<FinanceItem>, kayit?: ExpenseRow, kopya?: ExpenseRow): GiderInput {
  const kaynak = kayit ?? kopya;
  if (!kaynak) {
    return {
      description: '',
      amount: '' as unknown as number,
      kalem: '',
      expenseDate: toFormDate(new Date()),
      // Belge türü ilk seçeneğe ön-doldurulur (kalem seçilince kalemin varsayılanına
      // döner); numara boş bırakılır (kullanıcı yazmak ZORUNDA).
      documentType: DOCUMENT_TYPES[0].slug,
      documentNo: '',
      paymentMethod: undefined,
      counterparty: '',
    };
  }
  const kalem = kaynak.kalem ?? '';
  const kalemKullanilabilir =
    kayit !== undefined || items.some((item) => item.tur === 'gider' && item.slug === kalem && item.aktif);
  return {
    description: kaynak.description,
    amount: kaynak.amount,
    kalem: kalemKullanilabilir ? kalem : '',
    expenseDate: kayit ? kayit.expenseDate : toFormDate(new Date()),
    documentType: kaynak.documentType ?? DOCUMENT_TYPES[0].slug,
    documentNo: kayit ? (kayit.documentNo ?? '') : '',
    paymentMethod: kaynak.paymentMethod,
    counterparty: kaynak.counterparty ?? '',
  };
}

export interface GiderFormuProps {
  orgId: string;
  /** Okulun kalem kataloğu (pasifler dahil; seçici aktif olmayanı kendisi eler). */
  items: ReadonlyArray<FinanceItem>;
  /** Kalem seçicinin "Sık kullanılanlar" bölümü (görünen defterde en çok geçen kalemler). */
  sikKullanilanlar: ReadonlyArray<string>;
  /** Düzenleme: form kaydın değerleriyle açılır, kaydet aynı kaydı günceller. */
  kayit?: ExpenseRow;
  /** Kopyalama: değerler yeni forma taşınır (tarih bugün, belge no boş, dosya yok). `kayit` ile birlikte verilmez. */
  kopya?: ExpenseRow;
  /** G93-F — form `Sheet` içinde açılıyor; kayıt oluşunca (belge adımı düşse bile) Sheet'i kapatmak için çağrılır. */
  onBasari?: () => void;
}

interface KayitGirdisi {
  values: GiderInput;
  dosya: File | null;
  mevcutSil: boolean;
}

export function GiderFormu({ orgId, items, sikKullanilanlar, kayit, kopya, onBasari }: GiderFormuProps) {
  const queryClient = useQueryClient();
  const { ekle } = FINANCE_METIN;
  const [secilen, setSecilen] = useState<File | null>(null);
  const [mevcutKaldirildi, setMevcutKaldirildi] = useState(false);
  const [goruntuleniyor, setGoruntuleniyor] = useState(false);

  const form = useForm<GiderInput>({
    resolver: zodResolver(giderSchema) as Resolver<GiderInput>,
    defaultValues: baslangicDegerleri(items, kayit, kopya),
  });

  const seciliKalemSlug = useWatch({ control: form.control, name: 'kalem' });
  const seciliKalem = items.find((item) => item.tur === 'gider' && item.slug === seciliKalemSlug);
  const mevcutDosyaAdi = kayit?.filePath ? (kayit.fileName ?? FINANCE_METIN.belge.etiket) : undefined;

  // Kalem seçilince: belge türü kalemin varsayılanına döner (sonradan
  // değiştirilebilir); açıklama boşsa kalemin adıyla dolar. Doldurulan açıklama
  // hemen doğrulanır (geçerli bir metindir, yeni hata doğurmaz) ki gönderim
  // denendikten sonra kalan bayat "Açıklama gerekli" uyarısı silinsin.
  function kalemSecildi(slug: string) {
    const kalem = items.find((item) => item.tur === 'gider' && item.slug === slug);
    if (!kalem) return;
    form.setValue('documentType', kalem.varsayilanBelgeTuru, { shouldDirty: true });
    if (form.getValues('description').trim() === '') {
      form.setValue('description', kalem.etiket, { shouldDirty: true, shouldValidate: true });
    }
  }

  // Kayıt ÖNCE, dosya SONRA: save_expense id döndürür, dosya o id'ye bağlanır
  // (yeni kayıtta id ancak RPC'den sonra vardır). Kayıt hatası → onError (toast,
  // form açık kalır). Dosya adımları (mevcut dosyanın silinmesi, ardından yükleme)
  // BİRBİRİNDEN BAĞIMSIZ denenir ve kaydı GERİ ALMAZ: kayıt vardır, belge sonradan
  // düzenlemeden eklenebilir. Silme hatası yüklemeyi DURDURMAZ (finalize eski
  // dosyayı zaten değiştirir). Hata metni duruma göre seçilir: yükleme hatası
  // düzenlemede belgeGuncellenemedi, yeni kayıtta ve kopyada belgeYuklenemedi;
  // yalnız silme hatası belgeKaldirilamadi; ikisi birden düşerse yükleme metni
  // gösterilir. Dosya hatasında TEK uyarı gösterilir (başarı toast'ı basılmaz),
  // liste yine tazelenir ve form kapanır.
  const saveMutation = useMutation({
    mutationFn: async ({ values, dosya, mevcutSil }: KayitGirdisi) => {
      const id = await saveExpense(orgId, values, kayit?.id ?? null);
      let silmeHatasi = false;
      let yuklemeHatasi = false;
      try {
        if (mevcutSil && kayit?.filePath) await deleteFinanceFile(kayit.filePath);
      } catch {
        silmeHatasi = true;
      }
      try {
        if (dosya) await uploadFinanceDocument(orgId, 'expense', id, dosya);
      } catch {
        yuklemeHatasi = true;
      }
      return { yuklemeHatasi, silmeHatasi };
    },
    onSuccess: ({ yuklemeHatasi, silmeHatasi }) => {
      const { hatalar } = FINANCE_METIN;
      let belgeHatasi: string | null = null;
      if (yuklemeHatasi) belgeHatasi = kayit ? hatalar.belgeGuncellenemedi : hatalar.belgeYuklenemedi;
      else if (silmeHatasi) belgeHatasi = hatalar.belgeKaldirilamadi;
      if (belgeHatasi) toast.error(belgeHatasi);
      else toast.success(kayit ? ekle.guncellendi : ekle.basarili);
      form.reset();
      setSecilen(null);
      setMevcutKaldirildi(false);
      void queryClient.invalidateQueries({ queryKey: financeKeys.expenses(orgId) });
      // financeKeys.summary anahtarı start/end taşıdığından tam eşleşme yerine
      // ÖNEK ile TÜM finans özet sorguları invalidate edilir — dönem seçilebilir
      // olsa da güvenli/kalıcı bir kalıp.
      void queryClient.invalidateQueries({ queryKey: ['org', orgId, 'finance', 'summary'] });
      onBasari?.();
    },
    onError: (error: unknown) => toast.error(mapFinanceError(error)),
  });

  const onSubmit = form.handleSubmit((values) =>
    saveMutation.mutate({ values, dosya: secilen, mevcutSil: mevcutKaldirildi }),
  );

  async function handleGoruntule() {
    if (!kayit?.filePath) return;
    setGoruntuleniyor(true);
    try {
      const url = await signFinanceFileView(kayit.filePath);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      toast.error(mapFinanceError(error));
    } finally {
      setGoruntuleniyor(false);
    }
  }

  return (
    // G93-F/B DÜZELTME TURU 1 — başlık YALNIZ SheetTitle'de (routes/finance/
    // analytics.tsx); form kök testid'i taşıyan sade bir kapsayıcıdır, açıklama
    // metni SheetTitle'ın hemen altına, form içine konur.
    <div data-testid="gider-formu-karti" className="flex flex-col gap-4">
      <p className="text-caption text-natural-text-secondary">{ekle.aciklama}</p>
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
        <FormField control={form.control} name="kalem" label={ekle.alanlar.kalem.etiket} required>
          {(field, meta) => (
            <KalemSecici
              tur="gider"
              items={items}
              sikKullanilanlar={sikKullanilanlar}
              value={field.value}
              onChange={(slug) => {
                field.onChange(slug);
                kalemSecildi(slug);
              }}
              onBlur={field.onBlur}
              id={meta.id}
              error={meta.invalid}
              aria-describedby={meta.describedBy}
            />
          )}
        </FormField>

        {seciliKalem ? (
          <div className="flex items-center gap-2">
            <span className="text-caption font-semibold text-natural-text-secondary">{ekle.alanlar.grup.etiket}</span>
            <span
              data-testid="grup-pili"
              className={cn(
                'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
                grupSinifi(seciliKalem.grup),
              )}
            >
              {grupEtiketi('gider', seciliKalem.grup)}
            </span>
          </div>
        ) : null}

        <FormField control={form.control} name="description" label={ekle.alanlar.description.etiket} required>
          {(field, meta) => (
            <Input
              {...field}
              id={meta.id}
              placeholder={ekle.alanlar.description.yerTutucu}
              error={meta.invalid}
              aria-describedby={meta.describedBy}
            />
          )}
        </FormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField control={form.control} name="amount" label={ekle.alanlar.amount.etiket} required>
            {(field, meta) => (
              <Input
                id={meta.id}
                name={field.name}
                ref={field.ref}
                onBlur={field.onBlur}
                value={field.value === undefined ? '' : field.value}
                onChange={(e) => field.onChange(e.target.value as unknown as number)}
                inputMode="decimal"
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>

          <FormField control={form.control} name="expenseDate" label={ekle.alanlar.expenseDate.etiket} required>
            {(field, meta) => (
              <DatePicker
                ref={field.ref}
                id={meta.id}
                value={toPickerDate(field.value)}
                onChange={(date) => field.onChange(date ? toFormDate(date) : '')}
                onBlur={field.onBlur}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
        </div>

        {/* G30 Faz 5/A Adım 2 — belge alanları (K-A2), her ikisi de zorunlu. */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField control={form.control} name="documentType" label={ekle.alanlar.documentType.etiket} required>
            {(field, meta) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOCUMENT_TYPES.map((tur) => (
                    <SelectItem key={tur.slug} value={tur.slug}>
                      {tur.etiket}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>

          <FormField control={form.control} name="documentNo" label={ekle.alanlar.documentNo.etiket} required>
            {(field, meta) => (
              <Input
                {...field}
                id={meta.id}
                placeholder={ekle.alanlar.documentNo.yerTutucu}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
        </div>

        <FormField control={form.control} name="paymentMethod" label={ekle.alanlar.paymentMethod.etiket}>
          {(field, meta) => (
            <Select
              value={field.value ?? ODEME_YOK}
              onValueChange={(deger) => field.onChange(PAYMENT_METHODS.find((yontem) => yontem === deger))}
            >
              <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ODEME_YOK}>{ekle.alanlar.paymentMethod.yok}</SelectItem>
                {PAYMENT_METHODS.map((yontem) => (
                  <SelectItem key={yontem} value={yontem}>
                    {ekle.alanlar.paymentMethod.secenekler[yontem]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>

        <FormField control={form.control} name="counterparty" label={ekle.alanlar.counterparty.etiket}>
          {(field, meta) => (
            <Input
              id={meta.id}
              name={field.name}
              ref={field.ref}
              onBlur={field.onBlur}
              onChange={field.onChange}
              value={field.value ?? ''}
              placeholder={ekle.alanlar.counterparty.yerTutucu}
              error={meta.invalid}
              aria-describedby={meta.describedBy}
            />
          )}
        </FormField>

        <BelgeDosyasiAlani
          mevcutDosyaAdi={mevcutDosyaAdi}
          mevcutKaldirildi={mevcutKaldirildi}
          secilen={secilen}
          onSec={setSecilen}
          onSecimiKaldir={() => setSecilen(null)}
          onMevcutKaldir={() => setMevcutKaldirildi(true)}
          onMevcutGeriAl={() => setMevcutKaldirildi(false)}
          onGoruntule={kayit?.filePath ? () => void handleGoruntule() : undefined}
          goruntuleniyor={goruntuleniyor}
        />

        <div className="flex justify-end">
          <Button type="submit" loading={saveMutation.isPending}>
            {kayit ? ekle.guncelle : ekle.kaydet}
          </Button>
        </div>
      </form>
    </div>
  );
}
