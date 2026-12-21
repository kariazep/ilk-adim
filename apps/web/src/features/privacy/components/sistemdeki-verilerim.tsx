import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../../../components/ui/button';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { useOrganization } from '../../../hooks/use-organization';
import { useSession } from '../../../hooks/use-session';
import { privacyKeys, fetchSistemdekiVerilerim } from '../api';
import { PRIVACY_METIN, formatIstanbul } from '../messages';

// features/privacy/components/sistemdeki-verilerim.tsx — G26 Bölüm 6 Görev 5
// (D5): personel kendi-verisi, "Sistemdeki Verilerim" bölümü. `/settings/hesabim`
// içinde KENDİ sorgusunu KENDİ içinde açar, kendi durumlarını kendi yönetir
// (RHF formunun/sayfa `query`'sinin DIŞINDA).
//
// Yetkisiz dalı YOK — sayfanın geneliyle AYNI ilke: her rol kendi profilini
// görür (routes/settings/hesabim/profil.tsx başlık yorumu). Salt-okunur — düzenleme
// yolu (input/form/kaydet) YOK. `MaskeliDeger` KULLANILMAZ (kendi verisi,
// kart §3.3 bağlayıcı — docs/audit/26-maskeleme.md §6 'Tekil kayıt görünümleri' maddesi İLE AYNI ilke). "Veri
// paketi indir" düğmesi YOK (personel için indirme v1.1 kapsamı, kart §6
// YAPMA listesi).
//
// "Boş durum" pratikte oluşmaz (kart §3.3): her authenticated kullanıcının
// bir `organization_members` satırı vardır (org_members_select/profiles_
// select HER rol için açık — kart §1 RLS teyidi), sorgu bu yüzden her zaman
// en az profil+üyelik döner. Y5-3b: hesabı personel kaydına bağlayan kolon
// kalktığı için personel kaydı ve izin talepleri alt bölümleri kalktı.
//
// G55 Dalga 3 (spec §5.4) — `baslikGizli` prop'u: profil.tsx artık bu
// bölümü `KatlanirBolum` içine alıyor (kendi başlığını KatlanirBolum
// basıyor); `true` iken bileşenin KENDİ `<h2>`'si render EDİLMEZ (çift
// başlık önlenir), açıklama/gövde/`not` metni AYNEN kalır.
export interface SistemdekiVerilerimBolumuProps {
  baslikGizli?: boolean;
}

export function SistemdekiVerilerimBolumu({ baslikGizli }: SistemdekiVerilerimBolumuProps = {}) {
  const { organization } = useOrganization();
  const orgId = organization?.organizationId;
  const { session } = useSession();
  const userId = session?.user.id;
  // hesabim/profil.tsx email kalıbı AYNEN — e-posta sorgudan DEĞİL, session'dan gelir.
  const email = session?.user.email ?? '';
  const K = PRIVACY_METIN.sistemdekiVerilerim;

  const query = useQuery({
    queryKey: privacyKeys.sistemdekiVerilerim(orgId ?? 'yok', userId ?? 'yok'),
    queryFn: () => fetchSistemdekiVerilerim(orgId as string, userId as string),
    enabled: Boolean(orgId) && Boolean(userId),
  });

  let govde: ReactNode;

  if (query.isPending) {
    govde = (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  } else if (query.isError) {
    govde = (
      <EmptyState
        title={K.hata.baslik}
        description={K.hata.aciklama}
        action={<Button onClick={() => void query.refetch()}>{K.hata.tekrarDene}</Button>}
      />
    );
  } else {
    const veri = query.data;
    govde = veri ? (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <h3 className="text-body font-semibold text-natural-text">{K.profil.baslik}</h3>
          <BilgiAlani etiket={K.profil.adSoyad} deger={veri.profil.fullName ?? K.belirtilmemis} />
          <BilgiAlani etiket={K.profil.eposta} deger={email} />
        </div>

        {veri.uyelik ? (
          <div className="flex flex-col gap-3">
            <h3 className="text-body font-semibold text-natural-text">{K.uyelik.baslik}</h3>
            <BilgiAlani etiket={K.uyelik.rol} deger={K.uyelik.rolEtiketleri[veri.uyelik.role]} />
            <BilgiAlani etiket={K.uyelik.durum} deger={K.uyelik.durumEtiketleri[veri.uyelik.status]} />
            <BilgiAlani etiket={K.uyelik.katilmaTarihi} deger={formatIstanbul(veri.uyelik.joinedAt)} />
          </div>
        ) : null}
      </div>
    ) : null;
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        {!baslikGizli ? <h2 className="text-subtitle font-semibold text-natural-text">{K.baslik}</h2> : null}
        <p className="mt-1 text-body text-natural-text-secondary">{K.aciklama}</p>
      </div>
      {govde}
      <p className="text-caption text-natural-text-muted">{K.not}</p>
    </div>
  );
}

interface BilgiAlaniProps {
  etiket: string;
  deger: string;
}

function BilgiAlani({ etiket, deger }: BilgiAlaniProps) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-caption text-natural-text-muted">{etiket}</span>
      <span className="text-body text-natural-text">{deger}</span>
    </div>
  );
}
