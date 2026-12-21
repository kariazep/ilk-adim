// features/lottery/sahne/components/sahne-hata-siniri.tsx — G41 Görev 18
// (ceremony devri, kontrolör eki): `buildCeremonyTimeline` artık throw
// ETMEZ (Görev 17), ama sahne render'ında BEKLENMEDİK bir hata çıkarsa
// (savunma derinliği) TÜM sayfa çökmemeli — yalnız sahne bölümü statik bir
// bildirime düşer, altındaki Faz C sonuç listesi (kendi verisini doğrudan
// PUBLIC `results`ten okur, sahneye/motora bağımlı DEĞİLDİR) etkilenmeden
// render olmaya devam eder. Bu depoda genel bir ErrorBoundary YOK (main.tsx
// yorumu) — bu SINIRLI kapsamlı sınıf bileşeni yalnız bu alt ağaç için var.
import { Component, type ReactNode } from 'react';
import { KURA_PUBLIC_METIN } from '../messages';

interface SahneHataSiniriState {
  hataVar: boolean;
}

export class SahneHataSiniri extends Component<{ children: ReactNode }, SahneHataSiniriState> {
  state: SahneHataSiniriState = { hataVar: false };

  static getDerivedStateFromError(): SahneHataSiniriState {
    return { hataVar: true };
  }

  render(): ReactNode {
    if (this.state.hataVar) {
      const t = KURA_PUBLIC_METIN.toren.hataSiniri;
      return (
        <div className="flex flex-col gap-2 rounded-2xl border border-natural-border-subtle bg-natural-surface-raised p-6">
          <p className="text-body font-semibold text-natural-text">{t.baslik}</p>
          <p className="text-body text-natural-text-secondary">{t.aciklama}</p>
        </div>
      );
    }
    return this.props.children;
  }
}
