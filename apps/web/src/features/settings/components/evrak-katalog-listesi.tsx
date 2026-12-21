import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowUp, ArrowDown, Trash2 } from 'lucide-react';
import {
  katalogSchema,
  DOCUMENT_ZORUNLULUK,
  DOCUMENT_YENILEME,
  type KatalogInput,
  type DocumentZorunluluk,
  type DocumentYenileme,
} from '@shared/documents';
import { Card } from '../../../components/ui/card';
import { Input } from '../../../components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Switch } from '../../../components/ui/switch';
import { Button } from '../../../components/ui/button';
import { FormField } from '../../../components/ui/form-field';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { UyariKutusu } from '../../../components/ui/uyari-kutusu';
import { EmptyState } from '../../../components/ui/empty-state';
import { ROZET_BICIM } from '../../../components/ui/badge';
import { toast } from '../../../components/ui/toast';
import { cn } from '../../../lib/cn';
import {
  documentKeys,
  saveDocumentCatalog,
  deleteDocumentCatalog,
  type DocumentCatalogRow,
} from '../../documents/api';
import { mapDocumentsError, BELGE_ZORUNLULUK_ETIKETLERI } from '../../documents/messages';
import { SETTINGS_METIN } from '../messages';
import { EvrakKatalogDialog } from './evrak-katalog-dialog';

// features/settings/components/evrak-katalog-listesi.tsx — G45 Faz 2 Görev 9.
// document_catalog (Faz 1) satırlarını okulun kendisinin düzenlediği liste.
// Her satır KENDİ react-hook-form örneğini taşır (kural-listesi.tsx'in
// tek-büyük-formu İLE AYNI DEĞİL — burada "Kaydet" düğmesi YOK, her alan
// KENDİ değişiminde (Select/Switch: değişir değişmez; Input: onBlur'da)
// ayrı bir save_document_catalog çağrısıyla anında kaydedilir; geri bildirim
// hesabim/profil.tsx'in tema ayarı İLE AYNI ilke — "anında kaydedilir, geri
// bildirim değerin kendisidir", başarı toast'ı YOK, yalnız hata toast'ı VAR).
//
// EF manage-child-documents:RIZA_GEREKEN_TURLER (sunucu, health_data açık
// rıza kapısı) İLE AYNI iki slug — yalnız bilgi kutusu göstermek için burada
// yerel bir kopya tutulur; davranış kilidi HER ZAMAN sunucudadır. Düzeltme
// turu 1 Minor #6 — bu listenin EF'in gerçek `RIZA_GEREKEN_TURLER`'ıyla
// eşleştiği artık `export` edilip tests/functions/evrak-riza-kapisi.test.ts:
// "Minor #6 — SAGLIK_RIZASI_TURLERI/RIZA_GEREKEN_TURLER paritesi" tarafından
// EF kaynağı `?raw` okunarak sınanıyor — sunucuya üçüncü bir tür eklenip bu
// dizi güncellenmezse artık SESSİZCE eksik kalmaz, o test kırmızı düşer.
export const SAGLIK_RIZASI_TURLERI = ['asi-karti', 'ram-heyet-raporu'];

const ZORUNLULUK_ACCENT: Record<DocumentZorunluluk, string> = {
  zorunlu: 'bg-accent-blue-bg text-accent-blue',
  kosullu: 'bg-accent-purple-bg text-accent-purple',
  istege_bagli: 'bg-accent-sky-bg text-accent-sky',
};

function rowToKatalogInput(row: DocumentCatalogRow): KatalogInput {
  return {
    docType: row.docType,
    etiket: row.etiket,
    kisaEtiket: row.kisaEtiket,
    aciklama: row.aciklama ?? undefined,
    zorunluluk: row.zorunluluk,
    kosul: row.kosul,
    yenileme: row.yenileme,
    sonTarihGun: row.sonTarihGun,
    dosyaIzinli: row.dosyaIzinli,
    aktif: row.aktif,
    sira: row.sira,
  };
}

export interface EvrakKatalogListesiProps {
  orgId: string;
  rows: DocumentCatalogRow[];
}

export function EvrakKatalogListesi({ orgId, rows }: EvrakKatalogListesiProps) {
  const queryClient = useQueryClient();
  const [ekleAcik, setEkleAcik] = useState(false);
  const S = SETTINGS_METIN.evrak;

  // Sıra takası — iki `saveDocumentCatalog` çağrısı (brief Adım 5): ikincisi
  // başarısız olursa İLKİNİ geri alma girişimi YAPILMAZ, hata toast ile
  // bildirilir ve `onSettled`'daki invalidateQueries gerçek (sunucudaki)
  // sırayı geri getirir — kısmi başarı durumunda bile.
  const siraMutation = useMutation({
    mutationFn: async ({ a, b }: { a: DocumentCatalogRow; b: DocumentCatalogRow }) => {
      await saveDocumentCatalog(orgId, { ...rowToKatalogInput(a), sira: b.sira });
      await saveDocumentCatalog(orgId, { ...rowToKatalogInput(b), sira: a.sira });
    },
    onError: (error: unknown) => toast.error(mapDocumentsError(error)),
    // M-1 düzeltmesi (final bütün-dal incelemesi) — I-3/P3 ile AYNI aile:
    // yalnız `catalog` DEĞİL, `documentKeys.all(orgId)` öneki invalidate
    // edilir. `catalog` matrix/compliance'ın ÖNEKİ DEĞİL — bir yönetici
    // /settings/kayit/evrak'ta belge sırasını değiştirirse, personel 30sn içinde
    // /documents'a dönerse eski kolon sırasını görürdü.
    onSettled: () => void queryClient.invalidateQueries({ queryKey: documentKeys.all(orgId) }),
  });

  // Yeni okul-özel tür — mevcut en büyük sıradan 10 fazlası (seed'in 10'ar
  // adımlı düzenine uyar), liste boşsa 10'dan başlar.
  const sonrakiSira = rows.length > 0 ? Math.max(...rows.map((r) => r.sira)) + 10 : 10;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-title font-semibold text-natural-text">{S.baslik}</h2>
          <p className="mt-1 text-body text-natural-text-secondary">{S.aciklama}</p>
        </div>
        <Button type="button" variant="secondary" onClick={() => setEkleAcik(true)}>
          {S.ekleButonu}
        </Button>
      </div>

      {/* G55 Dalga 3 (spec §5.4, D-3) — liste başlığının altında iki satırlık
          açıklama; her ikisi de arama sonucundan (`ayar-dizini.ts`) hedeflenen
          bir DOM çıpası taşır (SettingsShell'in hash döngüsü buraya kaydırır).
          "Tarama yükleme izni" satırı MEVCUT `S.saglikRizasiUyarisi`
          cümlesiyle biter — metin BURADA TEKRARLANMAZ, JSX'te eklenir. */}
      <dl className="flex flex-col gap-3">
        <div id="ayar-belge-zorunluluk" className="scroll-mt-24">
          <dt className="text-body font-semibold text-natural-text">{S.aciklamalar.zorunluluk.baslik}</dt>
          <dd className="text-caption text-natural-text-muted">{S.aciklamalar.zorunluluk.metin}</dd>
        </div>
        <div id="ayar-belge-tarama-izni" className="scroll-mt-24">
          <dt className="text-body font-semibold text-natural-text">{S.aciklamalar.taramaIzni.baslik}</dt>
          <dd className="text-caption text-natural-text-muted">
            {S.aciklamalar.taramaIzni.metin} {S.saglikRizasiUyarisi}
          </dd>
        </div>
      </dl>

      {rows.length === 0 ? (
        <EmptyState title={S.bos.baslik} description={S.bos.aciklama} />
      ) : (
        <div className="flex flex-col gap-4">
          {rows.map((row, index) => (
            <EvrakKatalogSatir
              key={row.docType}
              orgId={orgId}
              row={row}
              yukariTasiDisabled={index === 0 || siraMutation.isPending}
              asagiTasiDisabled={index === rows.length - 1 || siraMutation.isPending}
              onYukariTasi={() => siraMutation.mutate({ a: rows[index - 1] as DocumentCatalogRow, b: row })}
              onAsagiTasi={() => siraMutation.mutate({ a: row, b: rows[index + 1] as DocumentCatalogRow })}
            />
          ))}
        </div>
      )}

      {/* Düzeltme turu 1 Important #2 — `key={sonrakiSira}`: dialog HER ZAMAN
          mount'lu kaldığından (aşağıdaki `open` prop'u tek kontrol), içindeki
          `useForm({ defaultValues: varsayilanDeger(nextSira) })` yalnız İLK
          mount'ta değerlendirilir — `nextSira` prop'u değişse bile form
          BUNU YAKALAMAZ. `sira`da unique kısıt yok, ikinci ekleme sessizce
          BİRİNCİYLE AYNI sıraya düşer. `sonrakiSira` YALNIZ yeni bir tür
          eklendiğinde artar (bir sıra takası iki mevcut değeri YER
          DEĞİŞTİRİR, kümenin maksimumu DEĞİŞMEZ) — bu yüzden `key` olarak
          kullanmak dialog AÇIKKEN yarım kalmış bir taslağı asla silmez,
          yalnız "yeni tür eklendi → maksimum arttı" anında React'e dialogu
          TAZE bir `useForm` ile YENİDEN MOUNT ettirir. */}
      <EvrakKatalogDialog
        key={sonrakiSira}
        orgId={orgId}
        open={ekleAcik}
        onOpenChange={setEkleAcik}
        nextSira={sonrakiSira}
      />
    </div>
  );
}

interface EvrakKatalogSatirProps {
  orgId: string;
  row: DocumentCatalogRow;
  yukariTasiDisabled: boolean;
  asagiTasiDisabled: boolean;
  onYukariTasi: () => void;
  onAsagiTasi: () => void;
}

function EvrakKatalogSatir({
  orgId,
  row,
  yukariTasiDisabled,
  asagiTasiDisabled,
  onYukariTasi,
  onAsagiTasi,
}: EvrakKatalogSatirProps) {
  const queryClient = useQueryClient();
  const [silOnayAcik, setSilOnayAcik] = useState(false);
  // G55 Dalga 3 (spec §5.4, D-3) — satır varsayılan KAPALI (dokuz+ satırlık
  // sayfa çok uzundu). Katlama durumu HİÇBİR TARAYICI DEPOSUNDA TUTULMAZ —
  // her sayfa girişinde kapalı başlar; SettingsShell'in arama sonucu
  // yalnız `ayar-belge-katalogu`ya (liste geneline) gider, tek bir satırı
  // otomatik AÇMAZ.
  const [acik, setAcik] = useState(false);
  const S = SETTINGS_METIN.evrak;
  // Düzeltme turu 1 Minor #4 — satırın GÖRÜNÜR (kısa) alan etiketleri
  // dialogun alan adlarıyla PAYLAŞILIR (aynı alan, iki bağlam, tek kaynak).
  const D = SETTINGS_METIN.evrak.dialog;

  // `values:` + `keepDirtyValues` kalıbı — kural-listesi.tsx İLE
  // AYNI: sunucu verisi güncellenince (invalidate sonrası refetch) satır
  // ARALARINDA henüz kaydedilmemiş (dirty) bir alan varsa KORUNUR, diğerleri
  // TAZELENİR.
  const form = useForm<KatalogInput>({
    resolver: zodResolver(katalogSchema),
    values: rowToKatalogInput(row),
    resetOptions: { keepDirtyValues: true },
  });

  // M-1 düzeltmesi (final bütün-dal incelemesi) — `catalog` YERİNE
  // `documentKeys.all(orgId)`: bir belgeyi pasife almak/`son_tarih_gun`
  // değiştirmek/silmek de aynı bayatlık riskini taşır (yukarıdaki
  // siraMutation'ın gerekçesiyle AYNI).
  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: documentKeys.all(orgId) });
  }

  const saveMutation = useMutation({
    mutationFn: (values: KatalogInput) => saveDocumentCatalog(orgId, values),
    onSuccess: invalidate,
    onError: (error: unknown) => {
      toast.error(mapDocumentsError(error));
      invalidate();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteDocumentCatalog(orgId, row.docType),
    onSuccess: () => {
      setSilOnayAcik(false);
      invalidate();
    },
    onError: (error: unknown) => toast.error(mapDocumentsError(error)),
  });

  // Geçerli (schema) tüm alanları doğrular, geçersizse KAYDETMEZ (satır
  // altındaki hata metni FormField'ın fieldState.error'ından zaten görünür
  // — brief testi: "etiket boşaltılamaz").
  //
  // Düzeltme turu 1 Important #1 — "değişmeden çıkınca kaydetme" kapısı
  // EKLENDİ. Öncesinde her `onBlur` (kullanıcı hiçbir şey DEĞİŞTİRMEDEN bir
  // alana girip çıksa bile, ör. klavyeyle Tab'layarak) `commit()`'i
  // tetikliyordu; on satırlık bir ekranda tek Tab turu ≈ 30 sahte
  // `save_document_catalog` çağrısına (ve RPC'nin her çağrıda yazdığı
  // `document_catalog.updated` audit satırına —
  // 20260903170000_g45_katalog_rpc_duzeltme.sql:163-167) yol açıyordu.
  //
  // ⚠ react-hook-form'un `formState.isDirty`/`dirtyFields`'ı BİLEREK
  // KULLANILMAZ — AMPİRİK OLARAK denendi ve İKİ ayrı sorun bulundu: (1)
  // `values` prop'uyla (defaultValues DEĞİL) beslenen bu formda üst-düzey
  // `isDirty` boolean'ı bir alan GERÇEKTEN değiştiğinde bile `false`
  // kalabiliyor (`dirtyFields` doğru işaretleniyor, `isDirty` tutarsız);
  // (2) `dirtyFields` bir kez `true` olduktan sonra başarılı kayıt+refetch
  // sonrasında bile TEMİZLENMİYOR — ikinci (gerçekten no-op) bir blur da
  // yeniden kaydedilirdi, bu da kapıyı yalnız "hiç dokunulmamış alan"
  // durumunda işler, "bir kez düzenlenmiş alana geri dönüp dokunmadan
  // çıkma" durumunda İŞLEMEZ hâle getirirdi ("Düzeltme turu 1 Important #1:
  // değişmeden odak kaybı kaydetmez" describe bloğunun İKİNCİ testi bunu
  // AMPİRİK olarak yakaladı — 1 bekleniyordu, 3 kayıt gitti). Bunun yerine
  // mevcut form değerleri `row` prop'unun (sunucunun SON ONAYLADIĞI durum)
  // `KatalogInput` izdüşümüyle DOĞRUDAN karşılaştırılır — RHF'nin dahili
  // dirty muhasebesine hiç güvenilmez.
  function degisiklikVarMi(): boolean {
    return JSON.stringify(form.getValues()) !== JSON.stringify(rowToKatalogInput(row));
  }

  async function commit() {
    if (!degisiklikVarMi()) return;
    const valid = await form.trigger();
    if (!valid) return;
    saveMutation.mutate(form.getValues());
  }

  // `shouldDirty`/`shouldTouch` BİLİNÇLİ OLARAK verilmez — `commit()` artık
  // RHF'nin dirty muhasebesine değil `degisiklikVarMi()`'nin doğrudan
  // karşılaştırmasına bakıyor (yukarıdaki yorum); `setValue` bu bayraklar
  // olmadan da Controller'a bağlı görünen değeri günceller.
  function onZorunlulukChange(value: DocumentZorunluluk) {
    form.setValue('zorunluluk', value);
    // document_catalog_kosul_check (DB) — kosullu iken kosul dolu, DEĞİLKEN
    // null OLMAK ZORUNDA. Tek geçerli değer 'ozel_egitim' olduğundan burada
    // otomatik ayarlanır (satırdaki Koşul alanı yalnız 'kosullu' iken görünür).
    form.setValue('kosul', value === 'kosullu' ? 'ozel_egitim' : null);
    void commit();
  }

  function onKosulChange() {
    form.setValue('kosul', 'ozel_egitim');
    void commit();
  }

  function onYenilemeChange(value: DocumentYenileme) {
    form.setValue('yenileme', value);
    void commit();
  }

  function onDosyaIzinliChange(value: boolean) {
    form.setValue('dosyaIzinli', value);
    void commit();
  }

  function onAktifChange(value: boolean) {
    form.setValue('aktif', value);
    void commit();
  }

  const zorunlulukGoruntu = form.watch('zorunluluk');
  const uyariGorunur = SAGLIK_RIZASI_TURLERI.includes(row.docType);

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 data-testid="katalog-satir-etiket" className="text-body font-semibold text-natural-text">
            {row.etiket}
          </h3>
          <span className={cn(ROZET_BICIM, ZORUNLULUK_ACCENT[zorunlulukGoruntu])}>
            {BELGE_ZORUNLULUK_ETIKETLERI[zorunlulukGoruntu]}
          </span>
          {row.sistemTuru ? (
            <span className="text-caption text-natural-text-muted">{S.sistemTuruEtiketi}</span>
          ) : null}
        </div>
        <div className="flex items-center gap-1">
          {/* G55 Dalga 3 (spec §5.4, D-3) — satır varsayılan KAPALI; bu tek
              düğme açar/kapatır. Sıra/sil düğmeleri ve zorunluluk pill'i
              KAPALIYKEN DE görünür kalır (yukarı/aşağı taşıma ve silme bir
              form alanı DEĞİL, satırın kendisiyle ilgili bir eylem). */}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={acik}
            aria-controls={`evrak-${row.docType}-form`}
            aria-label={S.satirEtiket.duzenle(row.etiket)}
            onClick={() => setAcik((v) => !v)}
          >
            {acik ? S.duzenleButonu.kapat : S.duzenleButonu.ac}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={S.satirEtiket.yukariTasi(row.etiket)}
            disabled={yukariTasiDisabled}
            onClick={onYukariTasi}
          >
            <ArrowUp size={16} aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={S.satirEtiket.asagiTasi(row.etiket)}
            disabled={asagiTasiDisabled}
            onClick={onAsagiTasi}
          >
            <ArrowDown size={16} aria-hidden />
          </Button>
          {/* Sistem türü kilidi (brief kritik kural #2) — sunucu zaten
              reddeder (sistem_turu kapısı), ama ölü düğme göstermek
              kullanıcıyı yanıltır: bu yüzden HİÇ render edilmez. */}
          {!row.sistemTuru ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={S.satirEtiket.sil(row.etiket)}
              onClick={() => setSilOnayAcik(true)}
            >
              <Trash2 size={16} aria-hidden />
            </Button>
          ) : null}
        </div>
      </div>

      {/* G55 Dalga 3 (spec §5.4, D-3) — kapalıyken özet satırı: yenileme
          etiketi · son teslim günü · tarama açık/kapalı. `row.*`
          (form.watch DEĞİL) — bu son KAYDEDİLMİŞ durumu yansıtır. */}
      {!acik ? (
        <p className="text-caption text-natural-text-muted">
          {S.yenilemeEtiketleri[row.yenileme]} · {S.ozet.sonTeslim(row.sonTarihGun)} ·{' '}
          {row.dosyaIzinli ? S.ozet.taramaAcik : S.ozet.taramaKapali}
        </p>
      ) : null}

      <div id={`evrak-${row.docType}-form`} hidden={!acik} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Düzeltme turu 1 Minor #4 — `label` artık KISA (dialogla paylaşılan
              sabit metin); tam disambiguasyon `aria-label`'a taşındı (aria-label
              var olan `<label for>` ilişkisini erişilebilir ad hesaplamasında
              EZER — WCAG "Label in Name": görünür metin, `aria-label`'ın SONUNDA
              aynen geçtiği için ihlal YOK). Düzeltme turu 1 Minor #5 —
              `disabled={saveMutation.isPending}`: kaydetme sürerken ikinci bir
              değişikliğin eski payload'ı EZMESİNİ önler (sıra düğmelerindeki
              AYNI kalıp). */}
          <FormField control={form.control} name="etiket" label={D.alanlar.etiket}>
            {(field, meta) => (
              <Input
                {...field}
                id={meta.id}
                aria-label={S.satirEtiket.belgeAdi(row.etiket)}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
                disabled={saveMutation.isPending}
                onBlur={() => {
                  field.onBlur();
                  void commit();
                }}
              />
            )}
          </FormField>
          <FormField control={form.control} name="kisaEtiket" label={D.alanlar.kisaAd}>
            {(field, meta) => (
              <Input
                {...field}
                id={meta.id}
                maxLength={20}
                aria-label={S.satirEtiket.kisaAd(row.etiket)}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
                disabled={saveMutation.isPending}
                onBlur={() => {
                  field.onBlur();
                  void commit();
                }}
              />
            )}
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormField control={form.control} name="zorunluluk" label={D.alanlar.zorunluluk}>
            {(field, meta) => (
              <Select
                value={field.value}
                onValueChange={(v) => onZorunlulukChange(v as DocumentZorunluluk)}
                disabled={saveMutation.isPending}
              >
                <SelectTrigger
                  id={meta.id}
                  aria-label={S.satirEtiket.zorunluluk(row.etiket)}
                  error={meta.invalid}
                  aria-describedby={meta.describedBy}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOCUMENT_ZORUNLULUK.map((z) => (
                    <SelectItem key={z} value={z}>
                      {BELGE_ZORUNLULUK_ETIKETLERI[z]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>

          {zorunlulukGoruntu === 'kosullu' ? (
            <FormField control={form.control} name="kosul" label={S.alanlar.kosulKisaEtiket}>
              {(field, meta) => (
                <Select value={field.value ?? 'ozel_egitim'} onValueChange={onKosulChange} disabled={saveMutation.isPending}>
                  <SelectTrigger
                    id={meta.id}
                    aria-label={S.satirEtiket.kosul(row.etiket)}
                    error={meta.invalid}
                    aria-describedby={meta.describedBy}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ozel_egitim">{S.kosulSecenek}</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </FormField>
          ) : null}

          <FormField control={form.control} name="yenileme" label={D.alanlar.yenileme}>
            {(field, meta) => (
              <Select
                value={field.value}
                onValueChange={(v) => onYenilemeChange(v as DocumentYenileme)}
                disabled={saveMutation.isPending}
              >
                <SelectTrigger
                  id={meta.id}
                  aria-label={S.satirEtiket.yenileme(row.etiket)}
                  error={meta.invalid}
                  aria-describedby={meta.describedBy}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {/* Düzeltme turu 1 Minor #7 — iki elle yazılmış SelectItem
                      YERİNE @shared/documents:DOCUMENT_YENILEME üzerinden map;
                      evrak-katalog-dialog.tsx İLE AYNI kaynak, enum'a değer
                      eklenirse tek yer güncellenir. */}
                  {DOCUMENT_YENILEME.map((y) => (
                    <SelectItem key={y} value={y}>
                      {S.yenilemeEtiketleri[y]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>

          <FormField
            control={form.control}
            name="sonTarihGun"
            label={D.alanlar.sonTeslimGunu}
            description={S.alanlar.sonTeslimGunuYardim}
          >
            {(field, meta) => (
              <Input
                id={meta.id}
                name={field.name}
                ref={field.ref}
                type="number"
                min={0}
                max={365}
                aria-label={S.satirEtiket.sonTeslimGunu(row.etiket)}
                value={field.value === undefined ? '' : field.value}
                onChange={(e) => {
                  const raw = e.target.value;
                  field.onChange(raw === '' ? undefined : Number(raw));
                }}
                onBlur={() => {
                  field.onBlur();
                  void commit();
                }}
                error={meta.invalid}
                aria-describedby={meta.describedBy}
                disabled={saveMutation.isPending}
              />
            )}
          </FormField>
        </div>

        {uyariGorunur ? <UyariKutusu tone="info">{S.saglikRizasiUyarisi}</UyariKutusu> : null}

        <div className="flex flex-wrap items-center gap-6">
          <FormField
            control={form.control}
            name="dosyaIzinli"
            label={D.alanlar.taramaIzni}
            className="flex-row items-center gap-2"
          >
            {(field, meta) => (
              <Switch
                id={meta.id}
                aria-label={S.satirEtiket.taramaIzni(row.etiket)}
                checked={field.value}
                onCheckedChange={onDosyaIzinliChange}
                disabled={saveMutation.isPending}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
          <FormField
            control={form.control}
            name="aktif"
            label={S.alanlar.aktifKisaEtiket}
            className="flex-row items-center gap-2"
          >
            {(field, meta) => (
              <Switch
                id={meta.id}
                aria-label={S.satirEtiket.aktif(row.etiket)}
                checked={field.value}
                onCheckedChange={onAktifChange}
                disabled={saveMutation.isPending}
                aria-describedby={meta.describedBy}
              />
            )}
          </FormField>
        </div>
      </div>

      <ConfirmDialog
        open={silOnayAcik}
        onOpenChange={setSilOnayAcik}
        title={S.silOnay.baslik(row.etiket)}
        description={S.silOnay.aciklama}
        confirmLabel={S.silOnay.onayla}
        tone="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
      />
    </Card>
  );
}
