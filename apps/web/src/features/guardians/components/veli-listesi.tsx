import { useId } from 'react';
import { formatPhoneTR } from '@shared/children-sabitler';
import { maskeleTelefon, maskeleEposta } from '@shared/mask';
import { cn } from '../../../lib/cn';
import { ROZET_BICIM } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Checkbox } from '../../../components/ui/checkbox';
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
import type { GuardianFilters, GuardianRow } from '../api';
import { GUARDIANS_METIN } from '../messages';

// features/guardians/components/veli-listesi.tsx — G68-C1 Görev 1
// (Sonnet-A; spec docs/superpowers/specs/2026-09-18-g68-veliler-ekrani-design.md
// §3, PLAN "Dalga C" GÖREV 1). Veliler sekmesinin arama/süzgeç şeridi + tablo +
// sayfalama; dört durum (yükleniyor/boş/hata/dolu) burada. Rota (Dalga C2)
// `useVeliler`in `veliler: UseImlecliListeSonuc<GuardianRow>` sonucunu bu
// bileşenin sade prop sözleşmesine haritalar — bu dosya hook'a/route'a
// bağımlı DEĞİL (saf bileşen, kapsam-adimi.tsx İLE AYNI ilke).
//
// Radix Select boş dize KABUL ETMEZ (G66 dersi) — "Tümü" dalı SENTINEL_TUMU
// taşır, onValueChange'te null'a çevrilir (gerçek id değeriyle asla
// çakışmaz).

const SENTINEL_TUMU = 'tumu';

export interface VeliListesiProps {
  satirlar: GuardianRow[];
  yukleniyor: boolean;
  hata: boolean;
  onTekrarDene: () => void;
  suzgecler: GuardianFilters;
  onSuzgec: (yama: Partial<GuardianFilters>) => void;
  onSifirla: () => void;
  siniflar: { id: string; name: string }[];
  dahaVar: boolean;
  dahaFazlaYukleniyor: boolean;
  onDahaFazla: () => void;
  onAc: (id: string) => void;
  // G80 K8 — telefon/e-posta hücrelerinin `log_pii_view` çağrısı için
  // (routes/children/index.tsx kalıbı AYNEN).
  orgId: string;
}

const G = GUARDIANS_METIN;

export function VeliListesi({
  satirlar,
  yukleniyor,
  hata,
  onTekrarDene,
  suzgecler,
  onSuzgec,
  onSifirla,
  siniflar,
  dahaVar,
  dahaFazlaYukleniyor,
  onDahaFazla,
  onAc,
  orgId,
}: VeliListesiProps) {
  const aramaId = useId();

  const filtreAktif =
    suzgecler.search.trim() !== '' ||
    suzgecler.classId !== null ||
    suzgecler.cokCocuk;

  // G68-D-1 F-11 — 375px'te her kontrol tam genişlik + dikey istif; sm ve
  // üstünde bugünkü yatay şerit (w-64/w-44) AYNEN korunur.
  const filtreCubugu = (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={aramaId}>{G.arama.placeholder}</Label>
        <Input
          id={aramaId}
          value={suzgecler.search}
          onChange={(e) => onSuzgec({ search: e.target.value })}
          placeholder={G.arama.placeholder}
          className="w-full sm:w-64"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="veli-sinif-suzgec">{G.suzgecler.sinif.etiket}</Label>
        <Select
          value={suzgecler.classId ?? SENTINEL_TUMU}
          onValueChange={(v) => onSuzgec({ classId: v === SENTINEL_TUMU ? null : v })}
        >
          <SelectTrigger id="veli-sinif-suzgec" aria-label={G.suzgecler.sinif.etiket} className="w-full sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SENTINEL_TUMU}>{G.suzgecler.sinif.tumu}</SelectItem>
            {siniflar.map((sinif) => (
              <SelectItem key={sinif.id} value={sinif.id}>
                {sinif.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center gap-2 sm:pb-2.5">
        <Checkbox
          id="veli-cok-cocuk-suzgec"
          checked={suzgecler.cokCocuk}
          onCheckedChange={(deger) => onSuzgec({ cokCocuk: deger === true })}
        />
        <Label htmlFor="veli-cok-cocuk-suzgec" className="font-normal">
          {G.suzgecler.cokCocuk}
        </Label>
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
        {filtreAktif ? (
          <EmptyState
            title={G.bosDurum.aramaSonucYok}
            action={
              <Button variant="secondary" onClick={onSifirla}>
                {G.bosDurum.sifirla}
              </Button>
            }
          />
        ) : (
          <EmptyState title={G.bosDurum.veliYok} />
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {filtreCubugu}
      <VeriTablosu
        className="min-w-3xl"
        kolonlar={[
          G.tablo.sutunlar.ad,
          G.tablo.sutunlar.telefon,
          G.tablo.sutunlar.eposta,
          G.tablo.sutunlar.cocuklar,
          G.tablo.sutunlar.eylem,
        ]}
        etiket={G.sekmeler.veliler}
        kartlar={satirlar.map((satir) => (
          <VeliKarti key={satir.id} satir={satir} onAc={onAc} orgId={orgId} />
        ))}
      >
        {satirlar.map((satir) => (
          <VeliSatiri key={satir.id} satir={satir} onAc={onAc} orgId={orgId} />
        ))}
      </VeriTablosu>
      {dahaVar ? (
        <Button variant="secondary" loading={dahaFazlaYukleniyor} onClick={onDahaFazla}>
          {G.sayfalama.dahaFazla}
        </Button>
      ) : (
        <p className="text-caption text-natural-text-muted">{G.sayfalama.hepsiYuklendi}</p>
      )}
    </div>
  );
}

interface VeliSatiriProps {
  satir: GuardianRow;
  onAc: (id: string) => void;
  orgId: string;
}

function VeliSatiri({ satir, onAc, orgId }: VeliSatiriProps) {
  // "Sınıf" süzgeci api.ts:GUARDIAN_SELECT_SINIF_SUZGECLI'de AYRI bir takma
  // adlı gömme (`sinif_suzgeci`) üzerinden filtreler — satırın `cocuklar`
  // dizisi süzgeç açıkken de HER ZAMAN velinin TÜM çocuklarını taşır
  // (daralmış liste YOK). Bu sütun burada yalnız ilk ikisini gösterir.
  const gosterilenCocuklar = satir.cocuklar.slice(0, 2);
  const fazlaSayisi = satir.cocuklar.length - gosterilenCocuklar.length;

  return (
    <tr className="border-b border-natural-border-subtle last:border-0">
      <td className="px-4 py-3">
        <Button
          variant="ghost"
          className="h-auto p-0 text-body font-semibold text-natural-accent hover:bg-transparent hover:underline"
          onClick={() => onAc(satir.id)}
        >
          {satir.fullName}
        </Button>
      </td>
      <td className="px-4 py-3">
        {/* G80 K8 — telefon varsayılan MASKELİ (routes/children/index.tsx'teki birincil veli telefonu MaskeliDeger
            deseni AYNEN); "Göster" log_pii_view'a ('pii.viewed', entity='guardian',
            field='phone') iz bırakır. */}
        <MaskeliDeger
          maskeli={maskeleTelefon(satir.phone)}
          tam={formatPhoneTR(satir.phone)}
          onGoster={() => logPiiView(orgId, 'guardian', satir.id, 'phone')}
          onHata={() => toast.error(MASKELEME_METIN.hata)}
          gosterEtiketi={MASKELEME_METIN.goster}
          gizleEtiketi={MASKELEME_METIN.gizle}
          gosterAriaLabel={MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, satir.fullName)}
          gizleAriaLabel={MASKELEME_METIN.gizleAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, satir.fullName)}
          degerClassName="text-body text-natural-text"
        />
      </td>
      <td className="px-4 py-3">
        {satir.email ? (
          <MaskeliDeger
            maskeli={maskeleEposta(satir.email)}
            tam={satir.email}
            onGoster={() => logPiiView(orgId, 'guardian', satir.id, 'email')}
            onHata={() => toast.error(MASKELEME_METIN.hata)}
            gosterEtiketi={MASKELEME_METIN.goster}
            gizleEtiketi={MASKELEME_METIN.gizle}
            gosterAriaLabel={MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.eposta.etiket, satir.fullName)}
            gizleAriaLabel={MASKELEME_METIN.gizleAria(GUARDIANS_METIN.duzenle.alanlar.eposta.etiket, satir.fullName)}
            degerClassName="text-body text-natural-text"
          />
        ) : (
          <span className="text-body text-natural-text">—</span>
        )}
      </td>
      <td className="px-4 py-3">
        {satir.cocuklar.length === 0 ? (
          <span className="text-body text-natural-text-muted">—</span>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-body text-natural-text">
              {gosterilenCocuklar.map((c) => c.ad).join(', ')}
            </span>
            {fazlaSayisi > 0 ? (
              <span className={cn(ROZET_BICIM, 'bg-accent-sky-bg text-accent-sky')}>
                {G.tablo.dahaFazla(fazlaSayisi)}
              </span>
            ) : null}
          </div>
        )}
      </td>
      <td className="px-4 py-3">
        <Button variant="ghost" size="sm" onClick={() => onAc(satir.id)}>
          {G.tablo.ac}
        </Button>
      </td>
    </tr>
  );
}

// G93-C-1 — kart görünümü (<768px) için VeliSatiri'nin DOM emsali. AYNI
// `MaskeliDeger`/`logPiiView` davranışı, AYNI "+N" accent pill.
function VeliKarti({ satir, onAc, orgId }: VeliSatiriProps) {
  const gosterilenCocuklar = satir.cocuklar.slice(0, 2);
  const fazlaSayisi = satir.cocuklar.length - gosterilenCocuklar.length;

  return (
    <VeriKarti
      ariaLabel={satir.fullName}
      baslik={
        <Button
          variant="ghost"
          className="h-auto p-0 text-body font-semibold text-natural-accent hover:bg-transparent hover:underline"
          onClick={() => onAc(satir.id)}
        >
          {satir.fullName}
        </Button>
      }
      alanlar={[
        {
          etiket: G.tablo.sutunlar.telefon,
          deger: (
            <MaskeliDeger
              maskeli={maskeleTelefon(satir.phone)}
              tam={formatPhoneTR(satir.phone)}
              onGoster={() => logPiiView(orgId, 'guardian', satir.id, 'phone')}
              onHata={() => toast.error(MASKELEME_METIN.hata)}
              gosterEtiketi={MASKELEME_METIN.goster}
              gizleEtiketi={MASKELEME_METIN.gizle}
              gosterAriaLabel={MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, satir.fullName)}
              gizleAriaLabel={MASKELEME_METIN.gizleAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, satir.fullName)}
              degerClassName="text-body text-natural-text"
            />
          ),
        },
        {
          etiket: G.tablo.sutunlar.eposta,
          deger: satir.email ? (
            <MaskeliDeger
              maskeli={maskeleEposta(satir.email)}
              tam={satir.email}
              onGoster={() => logPiiView(orgId, 'guardian', satir.id, 'email')}
              onHata={() => toast.error(MASKELEME_METIN.hata)}
              gosterEtiketi={MASKELEME_METIN.goster}
              gizleEtiketi={MASKELEME_METIN.gizle}
              gosterAriaLabel={MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.eposta.etiket, satir.fullName)}
              gizleAriaLabel={MASKELEME_METIN.gizleAria(GUARDIANS_METIN.duzenle.alanlar.eposta.etiket, satir.fullName)}
              degerClassName="text-body text-natural-text"
            />
          ) : (
            <span className="text-body text-natural-text">—</span>
          ),
        },
        {
          etiket: G.tablo.sutunlar.cocuklar,
          deger:
            satir.cocuklar.length === 0 ? (
              <span className="text-body text-natural-text-muted">—</span>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-body text-natural-text">
                  {gosterilenCocuklar.map((c) => c.ad).join(', ')}
                </span>
                {fazlaSayisi > 0 ? (
                  <span className={cn(ROZET_BICIM, 'bg-accent-sky-bg text-accent-sky')}>
                    {G.tablo.dahaFazla(fazlaSayisi)}
                  </span>
                ) : null}
              </div>
            ),
        },
      ]}
      islemler={
        <Button variant="ghost" size="sm" onClick={() => onAc(satir.id)}>
          {G.tablo.ac}
        </Button>
      }
    />
  );
}
