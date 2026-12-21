import { useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { PAYMENT_METHODS } from '@shared/fees';
import { gelirSchema, DOCUMENT_TYPES, type FinanceItem, type GelirInput } from '@shared/finance';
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
  saveIncome,
  signFinanceFileView,
  uploadFinanceDocument,
  type IncomeRow,
} from '../api';
import { INCOME_CATEGORY_ACCENT_CLASSES, FINANCE_METIN, mapFinanceError } from '../messages';
import { BelgeDosyasiAlani } from './belge-dosyasi-alani';
import { KalemSecici, grupEtiketi } from './kalem-secici';

// features/finance/components/gelir-formu.tsx — G99 Koşu C (C4): gelir ekle,
// düzenle ve kopyala formu (routes/finance/analytics.tsx'te Sheet içinde; spec
// §6.2) — gider-formu.tsx İKİZİ: aynı FormField/DatePicker iskeleti, aynı
// zod-coerce amount köprüsü, aynı kayıt akışı. Farklar: kalem seçici gelir
// kalemlerini listeler (aidat gelir kalemi DEĞİLDİR — aidat Aidat modülünden
// türer, K-A1/K-G99-5), grup pili gelir accent eşlemesini kullanır, belge dosyası
// 'income' kapsamına yüklenir. G30 Faz 5/A'daki "düzenleme YOK" kuralı (K-A4) G99
// ile kalktı: saveIncome kayıt id'si verilince günceller.
// Tarih alanı `disableFuture` ALMAZ: gelir tarihi ileri tarihli de olabilir.
//
// Başlangıç değerleri mount anında okunur (route formu `key` ile yeniden bağlar):
// kayıt → satırdan; kopya → satırdan ama tarih bugün, belge no boş, dosya yok ve
// kalem katalogda AKTİF değilse boş (save_income yeni kayıtta pasif kalemi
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
  const siniflar: Record<string, string | undefined> = INCOME_CATEGORY_ACCENT_CLASSES;
  return siniflar[grup] ?? INCOME_CATEGORY_ACCENT_CLASSES.diger;
}

// fee-plan-dialog.tsx'teki amount alanı İLE AYNI köprü: amount OPSİYONEL DEĞİL
// (gelirSchema'da .optional() yok) — boş→undefined kaçış yolu BURADA
// KULLANILAMAZ, ham metin `unknown` köprüsüyle number alanına yazılır (submit
// anında zod coerce çevirir/doğrular).
function baslangicDegerleri(items: ReadonlyArray<FinanceItem>, kayit?: IncomeRow, kopya?: IncomeRow): GelirInput {
  const kaynak = kayit ?? kopya;
  if (!kaynak) {
    return {
      description: '',
      amount: '' as unknown as number,
      kalem: '',
      incomeDate: toFormDate(new Date()),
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
    kayit !== undefined || items.some((item) => item.tur === 'gelir' && item.slug === kalem && item.aktif);
  return {
    description: kaynak.description,
    amount: kaynak.amount,
    kalem: kalemKullanilabilir ? kalem : '',
    incomeDate: kayit ? kayit.incomeDate : toFormDate(new Date()),
    // K-A2: gelirde belge türü ve numarası satırda BAŞTAN dolu (eski satır sorunu yok).
    documentType: kaynak.documentType,
    documentNo: kayit ? kayit.documentNo : '',
    paymentMethod: kaynak.paymentMethod,
    counterparty: kaynak.counterparty ?? '',
  };
}

export interface GelirFormuProps {
  orgId: string;
  /** Okulun kalem kataloğu (pasifler dahil; seçici aktif olmayanı kendisi eler). */
  items: ReadonlyArray<FinanceItem>;
  /** Kalem seçicinin "Sık kullanılanlar" bölümü (görünen defterde en çok geçen kalemler). */
  sikKullanilanlar: ReadonlyArray<string>;
  /** Düzenleme: form kaydın değerleriyle açılır, kaydet aynı kaydı günceller. */
  kayit?: IncomeRow;
  /** Kopyalama: değerler yeni forma taşınır (tarih bugün, belge no boş, dosya yok). `kayit` ile birlikte verilmez. */
  kopya?: IncomeRow;
  /** G93-F — form `Sheet` içinde açılıyor; kayıt oluşunca (belge adımı düşse bile) Sheet'i kapatmak için çağrılır. */
  onBasari?: () => void;
}

interface KayitGirdisi {
  values: GelirInput;
  dosya: File | null;
  mevcutSil: boolean;
}

export function GelirFormu({ orgId, items, sikKullanilanlar, kayit, kopya, onBasari }: GelirFormuProps) {
  const queryClient = useQueryClient();
  const { gelirEkle } = FINANCE_METIN;
  const [secilen, setSecilen] = useState<File | null>(null);
  const [mevcutKaldirildi, setMevcutKaldirildi] = useState(false);
  const [goruntuleniyor, setGoruntuleniyor] = useState(false);

  const form = useForm<GelirInput>({
    resolver: zodResolver(gelirSchema) as Resolver<GelirInput>,
    defaultValues: baslangicDegerleri(items, kayit, kopya),
  });

  const seciliKalemSlug = useWatch({ control: form.control, name: 'kalem' });
  const seciliKalem = items.find((item) => item.tur === 'gelir' && item.slug === seciliKalemSlug);
  const mevcutDosyaAdi = kayit?.filePath ? (kayit.fileName ?? FINANCE_METIN.belge.etiket) : undefined;

  // Kalem seçilince: belge türü kalemin varsayılanına döner (sonradan
  // değiştirilebilir); açıklama boşsa kalemin adıyla dolar. Doldurulan açıklama
  // hemen doğrulanır (geçerli bir metindir, yeni hata doğurmaz) ki gönderim
  // denendikten sonra kalan bayat "Açıklama gerekli" uyarısı silinsin.
  function kalemSecildi(slug: string) {
    const kalem = items.find((item) => item.tur === 'gelir' && item.slug === slug);
    if (!kalem) return;
    form.setValue('documentType', kalem.varsayilanBelgeTuru, { shouldDirty: true });
    if (form.getValues('description').trim() === '') {
      form.setValue('description', kalem.etiket, { shouldDirty: true, shouldValidate: true });
    }
  }

  // Kayıt ÖNCE, dosya SONRA: save_income id döndürür, dosya o id'ye bağlanır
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
      const id = await saveIncome(orgId, values, kayit?.id ?? null);
      let silmeHatasi = false;
      let yuklemeHatasi = false;
      try {
        if (mevcutSil && kayit?.filePath) await deleteFinanceFile(kayit.filePath);
      } catch {
        silmeHatasi = true;
      }
      try {
        if (dosya) await uploadFinanceDocument(orgId, 'income', id, dosya);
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
      else toast.success(kayit ? gelirEkle.guncellendi : gelirEkle.basarili);
      form.reset();
      setSecilen(null);
      setMevcutKaldirildi(false);
      void queryClient.invalidateQueries({ queryKey: financeKeys.incomes(orgId) });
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
    <div data-testid="gelir-formu-karti" className="flex flex-col gap-4">
      <p className="text-caption text-natural-text-secondary">{gelirEkle.aciklama}</p>
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-4">
        <FormField control={form.control} name="kalem" label={gelirEkle.alanlar.kalem.etiket} required>
          {(field, meta) => (
            <KalemSecici
              tur="gelir"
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
            <span className="text-caption font-semibold text-natural-text-secondary">
              {gelirEkle.alanlar.grup.etiket}
            </span>
            <span
              data-testid="grup-pili"
              className={cn(
                'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
                grupSinifi(seciliKalem.grup),
              )}
            >
              {grupEtiketi('gelir', seciliKalem.grup)}
            </span>
          </div>
        ) : null}

        <FormField control={form.control} name="description" label={gelirEkle.alanlar.description.etiket} required>
          {(field, meta) => (
            <Input
              {...field}
              id={meta.id}
              placeholder={gelirEkle.alanlar.description.yerTutucu}
              error={meta.invalid}
              aria-describedby={meta.describedBy}
            />
          )}
        </FormField>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField control={form.control} name="amount" label={gelirEkle.alanlar.amount.etiket} required>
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

          <FormField control={form.control} name="incomeDate" label={gelirEkle.alanlar.incomeDate.etiket} required>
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
          <FormField control={form.control} name="documentType" label={gelirEkle.alanlar.documentType.etiket} required>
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

          <FormField control={form.control} name="documentNo" label={gelirEkle.alanlar.documentNo.etiket} required>
            {(field, meta) => (
              <Input
                {...field}
                id={meta.id}
                placeholder={gelirEkle.alanlar.documentNo.yerTutucu}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
        </div>

        <FormField control={form.control} name="paymentMethod" label={gelirEkle.alanlar.paymentMethod.etiket}>
          {(field, meta) => (
            <Select
              value={field.value ?? ODEME_YOK}
              onValueChange={(deger) => field.onChange(PAYMENT_METHODS.find((yontem) => yontem === deger))}
            >
              <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ODEME_YOK}>{gelirEkle.alanlar.paymentMethod.yok}</SelectItem>
                {PAYMENT_METHODS.map((yontem) => (
                  <SelectItem key={yontem} value={yontem}>
                    {gelirEkle.alanlar.paymentMethod.secenekler[yontem]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>

        <FormField control={form.control} name="counterparty" label={gelirEkle.alanlar.counterparty.etiket}>
          {(field, meta) => (
            <Input
              id={meta.id}
              name={field.name}
              ref={field.ref}
              onBlur={field.onBlur}
              onChange={field.onChange}
              value={field.value ?? ''}
              placeholder={gelirEkle.alanlar.counterparty.yerTutucu}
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
            {kayit ? gelirEkle.guncelle : gelirEkle.kaydet}
          </Button>
        </div>
      </form>
    </div>
  );
}
