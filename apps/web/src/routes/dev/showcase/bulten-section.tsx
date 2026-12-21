// apps/web/src/routes/dev/showcase/bulten-section.tsx
// G23 Faz 7 — vasi-section.tsx anatomisi AYNEN (G22 Faz 6, en yeni emsal):
// yerel ExampleCard/ControlGroup yardımcıları o dosyadan KOPYALANDI, cross-
// import EDİLMEDİ (showcase bölümleri birbirinden İZOLE kalır —
// vasi-section.tsx'in dosya başı yorumundaki disiplin). `features/bulletins/components/*`
// (bulten-formu.tsx/gunluk-akis-karti.tsx/bulten-foto-bolumu.tsx) İTHAL
// EDİLMEZ — onlar useQuery/Supabase istemcisine bağlı, showcase'de mount
// edilemez; bu dosya onların GERÇEK JSX yapısını statik örnek veri + küçük
// yerel useForm ile YENİDEN üretir (form-section.tsx:FormFieldExample
// kalıbı). `features/bulletins/api.ts` gibi ağır bir modül BİLEREK ithal
// EDİLMEZ (bundle payı kritik — task-7-brief.md §4 uyarısı); yalnız
// `features/bulletins/messages.ts`ten METİN + `@shared/bulletins`ten GERÇEK
// zod şeması ithal edilir (vasi-section.tsx CHILDREN_METIN/RELATIONS emsali
// — ikisi de React'siz/Supabase'siz saf modüller).
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle } from 'lucide-react';
import { bulletinContentSchema, type BulletinContent } from '@shared/bulletins';
import { Badge } from '../../../components/ui/badge';
import { Label } from '../../../components/ui/label';
import { Input } from '../../../components/ui/input';
import { Textarea } from '../../../components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { RadioGroup, RadioGroupItem } from '../../../components/ui/radio-group';
import { FileTrigger } from '../../../components/ui/file-trigger';
import {
  BULTEN_METIN,
  BULTEN_BOLUM_METIN,
  BULTEN_OGUN_METIN,
  BULTEN_PORSIYON_METIN,
  BULTEN_DURUM_METIN,
  BULTEN_DURUM_TONE,
  GUNCELLENDI_TONE,
  GUNCELLENDI_METIN,
  formatBultenTarihi,
  rizaEksikUyarisi,
} from '../../../features/bulletins/messages';

function ExampleCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
      <p className="text-caption font-semibold text-natural-text-muted">{title}</p>
      {children}
    </div>
  );
}

function ControlGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">{title}</h3>
      <div className="mt-3">{children}</div>
    </div>
  );
}

const OGUNLER = ['kahvalti', 'ogle', 'ikindi'] as const;

// --- (a) Bölümlü bülten formu — öğretmen görünümü, statik örnek -----------
// bulten-formu.tsx'in küçültülmüş kopyası: dört bölüm (§3.3'ün istediği en
// az dördü) — etkinlikler/beslenme/uyku/yarın için notlar. Form değerleri
// GERÇEK `@shared/bulletins` şemasıyla (bulletinContentSchema) doğrulanır —
// prod RPC'nin girdi kapısıyla aynı sınırlar. `uyku.uyudu` başlangıçta
// TANIMLI (`false`) tutulur — production'ın bilinen Radix controlled/
// uncontrolled geçiş uyarısı (Task 6 raporu §7 madde 1: undefined→string
// geçişi) burada baştan TANIMLI bir değerle kurulup ÖNLENİR.
function BultenFormuOrnegi() {
  const { control, watch, setValue } = useForm<BulletinContent>({
    resolver: zodResolver(bulletinContentSchema),
    defaultValues: { etkinlikler: '', beslenme: {}, uyku: { uyudu: false }, yarin_notlari: '' },
  });
  const uyudu = watch('uyku.uyudu');

  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-natural-border-subtle bg-natural-surface-raised p-5 sm:p-6">
      <Controller
        control={control}
        name="etkinlikler"
        render={({ field }) => (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="showcase-bulten-etkinlikler">{BULTEN_METIN.form.etkinliklerEtiketi}</Label>
            <Textarea id="showcase-bulten-etkinlikler" rows={3} maxLength={2000} {...field} value={field.value ?? ''} />
          </div>
        )}
      />

      <fieldset className="flex flex-col gap-2">
        <Label>{BULTEN_METIN.form.beslenmeEtiketi}</Label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {OGUNLER.map((ogun) => (
            <Controller
              key={ogun}
              control={control}
              name={`beslenme.${ogun}`}
              render={({ field }) => (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`showcase-beslenme-${ogun}`}>{BULTEN_OGUN_METIN[ogun]}</Label>
                  <Select value={field.value ?? ''} onValueChange={field.onChange}>
                    <SelectTrigger id={`showcase-beslenme-${ogun}`} aria-label={BULTEN_OGUN_METIN[ogun]}>
                      <SelectValue placeholder={BULTEN_METIN.form.porsiyonYerTutucu} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{BULTEN_PORSIYON_METIN.all}</SelectItem>
                      <SelectItem value="some">{BULTEN_PORSIYON_METIN.some}</SelectItem>
                      <SelectItem value="none">{BULTEN_PORSIYON_METIN.none}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            />
          ))}
        </div>
      </fieldset>

      <Controller
        control={control}
        name="uyku.uyudu"
        render={({ field: uyuduField }) => (
          <fieldset className="flex flex-col gap-2">
            <Label>{BULTEN_METIN.form.uykuEtiketi}</Label>
            <RadioGroup
              value={uyuduField.value ? 'uyudu' : 'uyumadi'}
              onValueChange={(v) => {
                const deger = v === 'uyudu';
                uyuduField.onChange(deger);
                if (!deger) setValue('uyku.sure_dakika', undefined);
              }}
              className="flex flex-row gap-6"
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem id="showcase-uyku-evet" value="uyudu" />
                <Label htmlFor="showcase-uyku-evet">{BULTEN_METIN.form.uykuUyuduSecenegi}</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem id="showcase-uyku-hayir" value="uyumadi" />
                <Label htmlFor="showcase-uyku-hayir">{BULTEN_METIN.form.uykuUyumadiSecenegi}</Label>
              </div>
            </RadioGroup>
            {uyudu ? (
              <Controller
                control={control}
                name="uyku.sure_dakika"
                render={({ field: sureField }) => (
                  <div className="flex max-w-xs flex-col gap-1.5">
                    <Label htmlFor="showcase-uyku-suresi">{BULTEN_METIN.form.uykuSuresiEtiketi}</Label>
                    <Input
                      id="showcase-uyku-suresi"
                      type="number"
                      min={0}
                      max={600}
                      value={sureField.value ?? ''}
                      onChange={(e) => sureField.onChange(e.target.value === '' ? undefined : Number(e.target.value))}
                      onBlur={sureField.onBlur}
                    />
                  </div>
                )}
              />
            ) : null}
          </fieldset>
        )}
      />

      <Controller
        control={control}
        name="yarin_notlari"
        render={({ field }) => (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="showcase-bulten-yarin">{BULTEN_METIN.form.yarinNotlariEtiketi}</Label>
            <Textarea id="showcase-bulten-yarin" rows={2} maxLength={2000} {...field} value={field.value ?? ''} />
          </div>
        )}
      />
    </div>
  );
}

// --- (b) Veli bülten kartı — statik örnek veri ------------------------------
// gunluk-akis-karti.tsx'in görsel iskeleti: başlık + formatBultenTarihi ile
// biçimlendirilmiş tarih (saf fonksiyon, React'siz — messages.ts'ten ithal)
// + bölüm gövdeleri (etkinlikler/beslenme/uyku) + "Son Bültenler" satır
// listesi (iki örnek: biri Güncellendi rozetli, biri rozetsiz).
interface OrnekBulten {
  id: string;
  title: string;
  bulletinDate: string;
  guncellendi: boolean;
}

const SECILI_BULTEN_ICERIK = {
  etkinlikler: 'Bugün parkta oyun oynadık, boyama etkinliği yaptık.',
  beslenme: { kahvalti: 'all', ogle: 'some', ikindi: 'none' } as const,
  uyku: { uyudu: true, sure_dakika: 45 },
};

const SON_BULTENLER: OrnekBulten[] = [
  { id: 'showcase-bulten-1', title: 'Bugün Neler Yaptık', bulletinDate: '2026-08-13', guncellendi: true },
  { id: 'showcase-bulten-2', title: 'Renkler Günü', bulletinDate: '2026-08-12', guncellendi: false },
];

function VeliKartiOrnegi() {
  const secili = SON_BULTENLER[0];

  return (
    <div className="flex flex-col gap-4 rounded-3xl border border-natural-border p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-natural-border-subtle pb-3">
        <p className="text-caption font-semibold uppercase tracking-widest text-natural-text-strong">
          {BULTEN_METIN.veli.baslik}
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-natural-border-subtle bg-natural-cream/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-body font-semibold text-natural-text">{secili.title}</p>
            <p className="text-caption text-natural-text-muted">{formatBultenTarihi(secili.bulletinDate)}</p>
          </div>
          {secili.guncellendi ? <Badge tone={GUNCELLENDI_TONE}>{GUNCELLENDI_METIN}</Badge> : null}
        </div>

        <div>
          <p className="text-caption font-semibold text-natural-text-muted">{BULTEN_BOLUM_METIN.etkinlikler}</p>
          <p className="text-body text-natural-text">{SECILI_BULTEN_ICERIK.etkinlikler}</p>
        </div>

        <div>
          <p className="text-caption font-semibold text-natural-text-muted">{BULTEN_BOLUM_METIN.beslenme}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-natural-text">
            {OGUNLER.map((ogun) => (
              <span key={ogun}>
                {BULTEN_OGUN_METIN[ogun]}: {BULTEN_PORSIYON_METIN[SECILI_BULTEN_ICERIK.beslenme[ogun]]}
              </span>
            ))}
          </div>
        </div>

        <div>
          <p className="text-caption font-semibold text-natural-text-muted">{BULTEN_BOLUM_METIN.uyku}</p>
          <p className="text-body text-natural-text">
            {BULTEN_METIN.form.uykuUyuduSecenegi} · {BULTEN_METIN.veli.uykuSuresiMetni(SECILI_BULTEN_ICERIK.uyku.sure_dakika)}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-natural-border-subtle pt-4">
        <p className="text-caption font-semibold uppercase tracking-widest text-natural-text-muted">
          {BULTEN_METIN.veli.sonBultenlerBaslik}
        </p>
        <ul className="flex flex-col gap-1 p-0 list-none">
          {SON_BULTENLER.map((bulten) => (
            <li
              key={bulten.id}
              className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-caption"
            >
              <span className="min-w-0 flex-1 truncate text-natural-text">
                {formatBultenTarihi(bulten.bulletinDate)} · {bulten.title}
              </span>
              {bulten.guncellendi ? <Badge tone={GUNCELLENDI_TONE}>{GUNCELLENDI_METIN}</Badge> : null}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// --- (c) Rozet galerisi ------------------------------------------------------
// İki zorunlu kalem (task-7-brief.md §3.3c): 1) "Güncellendi" = info tonu
// (plan §0 anti-pattern'i: danger DEĞİL). 2) Rıza-engel danger bandı —
// bulten-foto-bolumu.tsx'in eksik-rıza uyarı bandının AYNI sınıflarıyla
// (danger uyarı kutusu + disabled FileTrigger); `missing_child_ids` benzeri
// bir id/çocuk adı ekrana BASILMAZ (KVKK) — yalnız SAYI (rizaEksikUyarisi).
// Durum rozetleri (taslak/hazır) de bu grupta.
function RozetGalerisiOrnegi() {
  const eksikRizaSayisi = 3;

  return (
    <div className="flex flex-col gap-4">
      <ExampleCard title="Durum rozetleri (BULTEN_DURUM_METIN — taslak/hazır)">
        <div className="flex flex-wrap gap-3">
          <Badge tone={BULTEN_DURUM_TONE.draft}>{BULTEN_DURUM_METIN.draft}</Badge>
          <Badge tone={BULTEN_DURUM_TONE.published}>{BULTEN_DURUM_METIN.published}</Badge>
        </div>
      </ExampleCard>

      <ExampleCard title="'Güncellendi' rozeti — info tonu (plan §0 anti-pattern: danger DEĞİL)">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={GUNCELLENDI_TONE}>{GUNCELLENDI_METIN}</Badge>
          <p className="text-caption text-natural-text-secondary">
            Hazır olarak kaydedildikten sonra içerik gerçekten değiştiyse (`updated_at` ilerlediyse) veli
            kartında beliren nötr durum rozeti — bir hata/risk göstergesi DEĞİL.
          </p>
        </div>
      </ExampleCard>

      <ExampleCard title="Rıza engeli — danger uyarı bandı (bulten-foto-bolumu.tsx İLE AYNI sınıflar)">
        <div className="flex flex-col gap-3">
          <div
            role="alert"
            // G28 Adım 4 Tur 2 · C5b — kaynağıyla (bulten-foto-bolumu.tsx)
            // birebir aynı kalsın diye ayna güncellendi.
            className="flex items-start gap-2.5 rounded-2xl border border-semantic-danger/30 bg-semantic-danger-bg p-3.5"
          >
            <span className="shrink-0 text-semantic-danger">
              <AlertTriangle size={13} aria-hidden />
            </span>
            <p className="text-caption font-semibold text-semantic-danger">{rizaEksikUyarisi(eksikRizaSayisi)}</p>
          </div>
          <FileTrigger variant="secondary" disabled onFileSelect={() => {}}>
            {BULTEN_METIN.foto.yukleButonu}
          </FileTrigger>
        </div>
      </ExampleCard>
    </div>
  );
}

export default function BultenSection() {
  return (
    <>
      <ControlGroup title="Bölümlü bülten formu — öğretmen görünümü (statik örnek)">
        <p className="mb-3 text-caption text-natural-text-secondary">
          bulten-formu.tsx'in küçültülmüş kopyası — dört bölüm (etkinlikler/beslenme/uyku/yarın
          için notlar), aynı FormField/Select/RadioGroup/Textarea bileşenleri + `@shared/
          bulletins`'in GERÇEK `bulletinContentSchema`si (prod RPC'nin girdi kapısıyla aynı
          sınırlar — sure_dakika 0-600, metin alanları ≤2000).
        </p>
        <BultenFormuOrnegi />
      </ControlGroup>

      <ControlGroup title="Veli bülten kartı — statik örnek veri">
        <p className="mb-3 text-caption text-natural-text-secondary">
          gunluk-akis-karti.tsx'in görsel iskeleti — başlık + biçimli tarih + bölüm gövdeleri +
          "Son Bültenler" satır listesi (biri Güncellendi rozetli, biri rozetsiz).
        </p>
        <VeliKartiOrnegi />
      </ControlGroup>

      <ControlGroup title="Rozet galerisi — durum + 'Güncellendi' + rıza engeli">
        <RozetGalerisiOrnegi />
      </ControlGroup>
    </>
  );
}
