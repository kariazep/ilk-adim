import { CheckCircle2, Circle } from 'lucide-react';
import type { LotteryRow } from '../../lottery/api';
import { DASHBOARD_METIN } from '../messages';

// features/dashboard/components/kura-hazirlik-checklist.tsx — G30 Faz 3
// (§2, Yönetici) tabanı; G41 Kura v2 Görev 15 (§6.1 son madde) — 5 madde
// v2'ye taşındı: kurallar/gruplar tanımlı, sınıf eşleşmesi, tören saati,
// kilit, tören. KULLANICI TARAFINDAN İŞARETLENMEZ (gorevler-checklist.tsx'ten
// FARKLI): her maddenin durumu DOĞRUDAN veriden TÜRER (salt-okunur bir
// "hazır mı" özeti), localStorage YOK.
// Y4-8 F9 — kendi kart kabuğu yok: liste gövdesidir, tek "Kura" kartının
// (kura-durumu-seridi.tsx) "Hazırlık" alt başlığı altında çizilir.
export function KuraHazirlikMaddeleri({ kura }: { kura: LotteryRow }) {
  const K = DASHBOARD_METIN.yonetici.kuraHazirlik;

  const ageGroups = 'age_groups' in kura.criteria ? kura.criteria.age_groups : [];
  const kurallarTanimli = ageGroups.length > 0;
  const siniflarEslesti = ageGroups.length > 0 && ageGroups.every((g) => g.class_ids.length > 0);
  const torenSaatiVar = Boolean(kura.ceremonyAt);
  const kilitli = kura.status !== 'draft';
  const torenYapildi = kura.status === 'drawn' || kura.status === 'approved';

  const maddeler = [
    { tamam: kurallarTanimli, metin: kurallarTanimli ? K.kurallarTanimli : K.kurallarTanimliDegil },
    { tamam: siniflarEslesti, metin: siniflarEslesti ? K.siniflarEslesti : K.siniflarEslesmedi },
    { tamam: torenSaatiVar, metin: torenSaatiVar ? K.torenSaatiVar : K.torenSaatiYok },
    { tamam: kilitli, metin: kilitli ? K.kilitli : K.kilitliDegil },
    { tamam: torenYapildi, metin: torenYapildi ? K.toren : K.torenYapilmadi },
  ];

  return (
    <ul className="flex flex-col gap-2">
      {maddeler.map((madde) => (
        <li key={madde.metin} className="flex items-center gap-2">
          {madde.tamam ? (
            <CheckCircle2 aria-hidden className="size-4 shrink-0 text-semantic-success" />
          ) : (
            <Circle aria-hidden className="size-4 shrink-0 text-natural-text-muted" />
          )}
          <span className="text-body text-natural-text">{madde.metin}</span>
        </li>
      ))}
    </ul>
  );
}
