// features/lottery/sahne/messages.ts — G41 Görev 18 / Y7-4. Kura töreni Sahne
// sayfasının TÜM görünür metinleri (CLAUDE.md — "Arayüzde görünen hiçbir metin
// koda gömülmez"). Ekran durumları burada "bulunamadı / hata / faz" olarak
// karşılık bulur (yükleniyor durumu Skeleton'la, ayrı metin İSTEMEZ).
import type { BadgeTone } from '../../../components/ui/badge';
import type { CeremonyStage } from '../api';

// Durum → Badge tone — `features/lottery/messages.ts#LOTTERY_STATUS_TONE`
// İLE AYNI eşleme (kura başlığı kimlik değil DURUM bilgisidir, Görev 11
// netleştirmesi AYNEN geçerli) — kasıtlı KÜÇÜK bir kopya (4 satır).
export const KURA_STATUS_TONE: Record<'draft' | 'locked' | 'drawn' | 'approved', BadgeTone> = {
  draft: 'neutral',
  locked: 'warning',
  drawn: 'info',
  approved: 'success',
};

// Düzeltme turu 1 (Orta/Düşük #12, kontrolör kararı) — DÖNEM ("2027-2028")
// bir KİMLİK/KATEGORİ etiketidir, DURUM değil (§9.4 md.7 — kategori-kimlik
// etiketi ASLA semantic tone ALMAZ); durumun KENDİSİ ayrı bir metinle,
// `KURA_STATUS_TONE` Badge'iyle gösterilir. Bu harita o Badge'in metnidir.
export const KURA_STATUS_METIN: Record<'draft' | 'locked' | 'drawn' | 'approved', string> = {
  draft: 'Taslak',
  locked: 'Kilitli',
  drawn: 'Çekildi',
  approved: 'Onaylandı',
};

export const KURA_CEREMONY_STAGE_METIN: Record<CeremonyStage, string> = {
  bekliyor: 'Tören saatini bekliyor',
  baslatildi: 'Tören başlıyor…',
  beacon_bekleniyor: 'Dış rastgelelik bekleniyor (en çok 10 dk)',
  salon_girisi: 'Komisyon salon rakamlarını giriyor',
  cekildi: 'Çekiliş tamamlandı',
};

// lottery_events.kind allowlist'i (20260829110000_g41_kura_sema.sql:257-259)
// AYNEN — zaman çizelgesinin gösterdiği TÜM olay türleri.
export const KURA_OLAY_BASLIKLARI: Record<string, string> = {
  locked: 'Kura kilitlendi',
  beacon_pinned: 'Dış rastgelelik turu belirlendi',
  unlocked: 'Kilit açıldı',
  rescheduled: 'Tören saati ertelendi',
  ceremony_started: 'Tören başladı',
  beacon_fetched: 'Dış rastgelelik alındı',
  beacon_fallback: 'Dış rastgelelik alınamadı — yedek yönteme geçildi',
  seed_revealed: 'Gizli sayı açıklandı',
  group_drawn: 'Grup çekildi',
  assigned: 'Sınıf dağıtımı tamamlandı',
  constraint_relaxed: 'Bir kural gevşetildi',
  unmet_summary: 'Karşılanamayan talepler özetlendi',
  drawn: 'Çekiliş tamamlandı',
  approved: 'Sonuçlar onaylandı',
  reserve_called: 'Yedek çağrıldı',
};

const UNLOCK_REASON_METIN: Record<string, string> = {
  gec_basvuru: 'geç başvuru',
  geri_cekme: 'geri çekme',
  veri_duzeltme: 'veri düzeltme',
  kural_duzeltme: 'kural düzeltme',
  diger: 'diğer',
};

const RESCHEDULE_REASON_METIN: Record<string, string> = {
  salon_gecikmesi: 'salon gecikmesi',
  teknik_ariza: 'teknik arıza',
  okul_karari: 'okul kararı',
  diger: 'diğer',
};

export function olayGerekceMetni(kind: string, payload: Record<string, unknown>): string | null {
  if (kind === 'unlocked' && typeof payload.reason_code === 'string') {
    return UNLOCK_REASON_METIN[payload.reason_code] ?? payload.reason_code;
  }
  if (kind === 'rescheduled' && typeof payload.reason_code === 'string') {
    return RESCHEDULE_REASON_METIN[payload.reason_code] ?? payload.reason_code;
  }
  return null;
}

export const KURA_PUBLIC_METIN = {
  bulunamadi: {
    baslik: 'Kura bulunamadı',
    aciklama: 'Bu adres geçerli bir kuraya karşılık gelmiyor. Sahne Modu ekranını Kura sayfasındaki düğmeden açın.',
  },
  hata: {
    baslik: 'Yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  hatalar: {
    gecersiz_girdi: 'Kura adresi geçersiz görünüyor.',
    bilinmeyen: 'Bir şeyler ters gitti. Lütfen tekrar deneyin.',
  },
  faz0: {
    baslik: 'Kura yeniden hazırlanıyor',
    aciklama:
      'Bu kuranın kilidi bir gerekçeyle açıldı; okul kuralları/başvuruları güncelliyor. Yeniden kilitlendiğinde bu sayfa güncellenir.',
  },
  duyuru: {
    kurallarBaslik: 'Nasıl çekilecek?',
    kural1: 'Gruplar tanımdaki sırayla — büyükten küçüğe — çekilir.',
    kural2: 'Kardeş bağı önce çekilen gruba göre kurulur; birliktelik garanti kontenjana bağlıdır.',
    geriSayimBaslik: 'Tören saatine kalan',
    geriSayimGecti: 'Tören saati geldi',
    gruplarBaslik: 'Yaş grupları',
    grupKontenjan: 'Kontenjan',
    grupYedek: 'Yedek',
    grupAday: 'Aday',
    grupDogrudan: 'Doğrudan',
    grupSe: 'Kaynaştırma',
    adayNumaramBaslik: 'Aday numaram',
    adayNumaramAciklama: 'Aday numaranızı girin, listede kendi satırınızı bulun.',
    adayNumaramPlaceholder: 'ör. 24',
    adayNumaramBulunamadi: 'Bu numarada bir aday bulunamadı.',
  },
  toren: {
    graceBaslik: 'Sonuç hesaplandı, tören başlıyor',
    sonrakiAdim: 'Sonraki adım',
    duraklat: 'Duraklat',
    surdur: 'Sürdür',
    bastan: 'Baştan izle',
    sonucaAtla: 'Sonuca atla',
    klavyeIpucu: 'Boşluk: duraklat/sürdür · →: sonraki · S: sonuca atla · R: baştan izle',
    tamEkranIpucu: 'F11: tam ekran · Esc: tam ekrandan çık',
    kilitKaniti: {
      baslik: 'Kilit kanıtı',
      aciklama: 'Kura, çekilişten önce kilitlenmiş ve başvuru listesi dondurulmuştu.',
    },
    beacon: {
      baslik: 'Dış rastgelelik',
      aciklama: 'Okulun kontrolü dışındaki bağımsız bir kaynaktan (drand ağı) rastgelelik alındı.',
    },
    tohum: {
      baslik: 'Gizli sayı açıklandı',
      aciklama: 'Kilit anında üretilen gizli sayı açıklandı — bu bilgisayar çekilişi bu sayıyla yeniden üretiyor.',
    },
    dogrudanBlok: (adet: number) => `${adet} aday, mevzuat gereği doğrudan yerleşti (kontenjandan düşer)`,
    katmanBasligi: (index: number) => `${index + 1}. öncelik katmanı`,
    karistirma: 'Bu katmandaki adaylar karıştırılıyor…',
    aileBileti: (kisi: number, kalan: number | undefined) =>
      kalan !== undefined
        ? `Aile bileti · ${kisi} kişi · ${kalan} yer kaldı → yedeğin başına`
        : `Aile bileti · ${kisi} kişi`,
    biletAsil: 'Asil',
    biletYedek: 'Yedek',
    kalanOzet: (adet: number) => (adet === 0 ? 'Bu grupta sıraya kalan yok' : `${adet} aday sıraya kaldı`),
    sinifSayfasi: (sayfaNo: number, toplamSayfa: number) =>
      toplamSayfa > 1 ? `Sınıf dağıtımı (${sayfaNo}/${toplamSayfa})` : 'Sınıf dağıtımı',
    grupOzeti: 'Grup tamamlandı',
    finalOzet: {
      baslik: 'Tören tamamlandı',
      aciklama: 'Aşağıda tüm sonuçları ve kanıt bilgilerini görebilirsiniz.',
      sonuclaraGit: 'Sonuçları gör',
    },
    dogrulama: {
      baslik: 'Bağımsız doğrulama',
      dogrulandi: 'Çekiliş sonucu bu pencerede bağımsız olarak yeniden üretildi ✅',
      dogrulanamadi: 'Çekiliş sonucu bu pencerede doğrulanamadı ❌',
      hesaplaniyor: 'Bu pencerede hesaplanıyor…',
      hataAciklama: 'Kayıtlı verilerle çekiliş yeniden üretilemedi. Bu, verinin bozuk olduğu anlamına gelebilir.',
    },
    // Ceremony devri (kontrolör eki): kader-bağlı yedek biletler sahnede
    // ticket adımı ALMAZ — sonuç listesi bu adayları KAPSAR (sonuc-listesi).
    hataSiniri: {
      baslik: 'Tören canlandırılamadı',
      aciklama: 'Sahne oluşturulamadı, ama sonuçları aşağıda statik olarak görebilirsiniz.',
    },
  },
  sonuc: {
    baslik: 'Sonuçlar',
    grupSekmesi: (etiket: string) => etiket,
    kolonAdayNo: 'Aday No',
    kolonDurum: 'Durum',
    kolonSinif: 'Sınıf',
    durumDogrudan: 'Doğrudan',
    durumAsil: 'Asil',
    durumYedek: 'Yedek',
    bosGrup: 'Bu grupta aday yok.',
    adayNoSuzgecPlaceholder: 'Aday numarasıyla ara',
    adayNoSuzgecBulunamadi: 'Bu numarada bir aday bulunamadı.',
    yedekCagriBaslik: 'Yedek çağırma olayları',
    yedekCagriBos: 'Henüz yedek çağrılmadı.',
    yedekCagri: (aday: number, sinif: string | null) =>
      sinif ? `Aday ${aday} → ${sinif}` : `Aday ${aday} çağrıldı`,
    onayDamgasi: 'Sonuçlar okul tarafından onaylandı',
  },
  taahhut: {
    baslik: 'Taahhüt',
    aciklama: 'Kilit anında dondurulmuş kanıtlar — çekilişten önce kayda geçirildi, sonradan değiştirilemez.',
    lockNo: 'Kilit no',
    rulesHash: 'Kurallar özeti',
    payloadHash: 'Havuz özeti',
    seedHash: 'Tohum özeti',
    beaconRound: 'Dış rastgelelik turu',
    beaconLink: 'drand turunu görüntüle',
  },
  adayListesi: {
    baslik: 'Aday listesi',
    kolonAdayNo: 'Aday No',
    kolonGrup: 'Grup',
    kolonIsim: 'Baş harfler',
    bos: 'Aday listesi henüz yok.',
    suzgecSonucYok: 'Bu numarada eşleşen aday yok.',
    suzgecPlaceholder: 'Aday numarasıyla ara',
  },
  zamanCizelgesi: {
    baslik: 'Zaman çizelgesi',
    bos: 'Henüz bir olay yok.',
  },
  kanit: {
    baslik: 'Kanıt zinciri',
    aciklama:
      'Bu değerler tutanaktakiyle karşılaştırılabilir; hash\'ler bu pencerede yeniden hesaplanır.',
    rulesHash: 'Kurallar özeti (rules_hash)',
    payloadHash: 'Havuz özeti (payload_hash)',
    seedHash: 'Tohum özeti (seed_hash)',
    seed: 'Gizli sayı (seed)',
    mixSeed: 'Karma tohum (mix_seed)',
    resultHash: 'Sonuç özeti (result_hash)',
    assignmentHash: 'Dağıtım özeti (assignment_hash)',
    beaconRound: 'Dış rastgelelik turu',
    beaconLink: 'drand API — bağımsız doğrula',
    durumEslesiyor: 'eşleşiyor ✅',
    durumEslesmiyor: 'eşleşmiyor ❌',
    durumUygulanamaz: '—',
    sinirDenetimiBaslik: 'Sınıf dağıtım sınır denetimi',
    sinirDenetimiTamam: 'Hiçbir sınıf kapasitesini aşmadı ✅',
    sinirDenetimiIhlal: (adet: number) => `${adet} sınıfta kapasite aşımı görünüyor ❌`,
    assignmentAciklama:
      'Sınıf ataması, kimlik/kaynaştırma bilgisi içerdiğinden bu pencerede yeniden üretilmez; yalnızca kapasite sınırı denetlenir. Kişi bazlı dağıtım denetimi komisyon denetim ekindedir.',
    algoritmaBaslik: 'Bu kanıt zinciri ne anlama gelir?',
    algoritmaMetin:
      'Kura kilitlenirken kurallar ve başvuru listesi dondurulup özetleri (hash) kayda geçirildi; sonra ' +
      'okulun kontrolü dışındaki bağımsız bir kaynaktan (drand ağı) rastgele bir sayı alındı. Bu iki değer ' +
      'birleştirilip gizli tohumla karıştırılarak sıralama hesaplandı. Aynı kurallar, aynı liste ve aynı ' +
      'sayılarla sıralama her zaman birebir aynı çıkar — okul dahil hiç kimse çekilişten sonra sonucu ' +
      'değiştiremez; bu pencere sonucu bağımsız olarak yeniden hesaplayarak gösteriyor.',
  },
  // Eski (v1) motorla çekilmiş kuralar — bu sayfanın kendi küçük metin sözlüğü.
  v1: {
    baslik: 'Kura sonucu (eski format)',
    // Düzeltme turu 1 (B9, kontrolör kararı) — DB enum'u (`drawn`/`approved`)
    // DOĞRUDAN ekrana basılmaz (CLAUDE.md "Veritabanı enum değerlerini
    // değiştirme; kullanıcıya gösterilecek etiketi ayrı bir eşleme üzerinden
    // üret") — `KURA_STATUS_METIN`in v1'in yalnız iki geçerli durumunu
    // (`drawn`/`approved`) kapsayan küçük bir kopyası (v1 hiçbir zaman
    // draft/locked döndürmez, §4.4 geçiş kuralı).
    durumCekildi: 'Çekildi',
    durumOnaylandi: 'Onaylandı',
    okulAdi: 'Okul',
    kuraBasligi: 'Kura',
    donem: 'Dönem',
    kontenjan: 'Kontenjan',
    yedek: 'Yedek',
    kilitlemeZamani: 'Kilitleme Zamanı',
    cekilisZamani: 'Çekiliş Zamanı',
    payloadHash: 'Havuz Özeti',
    seedHash: 'Tohum Özeti',
    seed: 'Tohum',
    sonucHash: 'Sonuç Özeti',
    kendinDogrulaBaslik: 'Kendinizi Doğrulayın',
    kendinDogrulaAciklama:
      'Aşağıdaki tohum ve tohum özeti, bu pencerede bağımsız olarak yeniden hesaplanır.',
    dogrulandi: 'Tohum bütünlüğü doğrulandı ✅',
    dogrulanamadi: 'Tohum bütünlüğü uyuşmuyor',
  },
} as const;
