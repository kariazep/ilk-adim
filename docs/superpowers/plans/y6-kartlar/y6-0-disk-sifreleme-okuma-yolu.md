# Y6-0 — Disk şifrelemesi okuma yolu ölçümü (paket kartı)

> **DURUM: Rev. 2 — ONAYLI 2026-12-08 — kullanıcı "Onay, gönder" (Rev. 2 itirazsız).** Rev. 1 aynı gün onaylandı
> ("Onay, başlat"; kart + lider kararları F1 … F10 itirazsız) ve P1 kabul edildi. İlk gerçek koşu kartın üç
> varsayımını çürüttü (aşağıda "Koşu kaydı"); durum sırası, oturum türleri, karar kuralının 4. koşulu ve kabul
> ölçütleri değişti. CLAUDE.md "Böl ve onay al": kabul ölçütü değiştiği için onay yeniden alındı.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> Aşama planı: `docs/superpowers/plans/2026-12-08-y6-masaustu-cekirdegi-plani.md` (Y6-0 satırı, Global Constraints,
> Review Focus 2, K-Y6-9, K-Y6-12). Dayanak kararlar: K-YW-48 (sağlık kilidi), K-YW-51 (ev bilgisayarı).

**Hedef:** Uygulamanın yönetici yetkisi OLMADAN "bu diskte şifreleme açık mı" sorusunu hangi yoldan okuyacağı ölçümle
karara bağlanır. Aday: Windows kabuğunun `System.Volume.BitLockerProtection` özelliği. Ürün kodu YOK; çıktı bir sonda
betiği, bir sanal makine koşucusu, bir ölçüm dosyası ve aşama planına yazılan okuma yolu kararıdır (Y6-7'nin girdisi).

**Yaklaşım:** Tek paket (P1), ardından liderin sanal makine adımı. P1 iki PowerShell dosyası yazar ve sanal makineye
DOKUNMADAN sınar (sonda ana makinede salt okur; koşucu `-Prova` kipinde çalışır). Lider P1'i kabul ettikten sonra
koşucuyu gerçek kipte kendisi koşar, ölçümü okur, karar kuralını (F8) uygular ve sonucu belgeye geçirir.

**Taban:** HEAD `15db6817` (`dev`, origin'in 1 commit önünde). Ürün kodu ve testi DEĞİŞMEZ: vitest 398 dosya / 7 202,
pgTAP 116 / 4 952, e2e 30 spec aynı kalır. Migration YOK. Yeni npm paketi YOK. Çalışma ağacı (Rev. 2 anında): yol
haritası değişmiş (`M`, PR #142 notu); izlenmeyenler aşama planı, bu kart, iki betik ve ilk koşunun ölçüm dosyası
(hepsi Y6-0 commit'ine girer; ölçüm dosyasının üzerine ikinci koşu yazar).

## Kanıt (lider ölçtü, 2026-12-08)

| Olgu | Ölçüm |
|---|---|
| Aday yol, ana makine | yükseltilmemiş PowerShell 5.1 oturumunda `(New-Object -ComObject Shell.Application).NameSpace('C:').Self.ExtendedProperty('System.Volume.BitLockerProtection')` → `C:` = 2, `E:` = 2. Ana makinede sürücüler `C`, `D`, `E` |
| Sanal makine | `IlkAdimDeneme`, 2. nesil, vTPM açık, Secure Boot açık, 8 GB, disk 64 GB (misafirde 63 GB, 40,8 GB boş); durumu `Off`; tek kontrol noktası `temiz` (2026-11-10 14:58:14); tek DVD sürücüsü (denetleyici 0, konum 1), Windows kurulum kalıbı takılı |
| Misafir | Windows 11 Pro 26H2 (yapı 26300.9457), `tr-TR`; tek etkin hesap `Çağlar Şimşek` (yönetici, otomatik oturum açık); standart kullanıcı YOK |
| Misafirde taban durum | `Get-BitLockerVolume C:` → `FullyEncrypted`, koruma `Off`, %100, koruyucu YOK. Windows temiz kurulumda diski kendiliğinden şifreleyip anahtarı açıkta bırakmış ("etkinleştirme bekliyor"). Rev. 1 bu durumu "kapalı" sayıyordu; gerçek "kapalı" (`FullyDecrypted`) ayrı bir durumdur |
| DVD kalıbı | misafir kalıbı görürken (`Win32_CDROMDrive.MediaLoaded` = True) koruyucu ekleme ve `Enable-BitLocker` `0x80310030` ile reddedilir. Ana makinede `Start-VM`den ÖNCE `Set-VMDvdDrive -Path $null` çağrılınca misafir `MediaLoaded` = False görür ve işlemler çalışır. Ana makinedeki `Get-VMDvdDrive` çağrıdan sonra da yolu gösterir — doğrulama misafirin içinden yapılır. `temiz`e dönüş DVD ayarını geri getirir |
| Sanal makine araçları | `spike/yerel-windows/arac/vm/`: `vm-ortak.ps1` (dot-source edilir; `Misafirde-Kos`, `Bekle-Durum`, `Parola-Al`, `Hata-Metni`, `Yaz-Satir`; sabitler `$script:VmAdi`, `$script:KullaniciAdi`), `vm-geri-al.ps1`, `vm-senaryo.ps1` (1 989 satır; yardımcıları kendi içinde, dot-source edilemez), `misafir-senaryo.ps1` |
| Denemeden dersler | T8: PowerShell Direct oturumundan etkileşimli iş yapılamaz, misafirde zamanlanmış görev gerekir · T9: koşucu Claude oturumuyla birlikte ölürse makine kirli kalır, koşucu `temiz`e dönüşü kendisi güvenceye alır |
| Ölçüm klasörü | `spike/yerel-windows/olcum/` git'te izlenir (23 dosya + ilk koşunun yazdığı `y6-0-disk-sifreleme.json`); `veri/` git dışıdır (parola dosyası orada, depoya girmez) |
| PowerShell + Türkçe karakter | Windows PowerShell 5.1 BOM'suz UTF-8 dosyadaki Türkçe karakteri bozuk okur; Write aracı BOM yazmaz (F2) |

### Tanı ölçümleri (lider; dört tanı koşusu, her biri `temiz`e dönerek bitti)

Değerler `C:` için, `Get-BitLockerVolume`un söylediği gerçek duruma karşı. "Sahip" = masaüstü oturumu açık olan hesap.

| Gerçek durum (`VolumeStatus` / koruma / koruyucu) | Sahip okur | Sahip olmayan hesap okur |
|---|---|---|
| `FullyEncrypted` / `Off` / yok (taban, "etkinleştirme bekliyor") | 8 | 0 |
| `FullyEncrypted` / `On` / Tpm (açık) | 1 | 0 |
| `FullyEncrypted` / `Off` / Tpm (askıda) | 5 | 0 |
| `DecryptionSuspended` ve `DecryptionInProgress` / `Off` / Tpm (çözülüyor) | 4 | ölçülmedi |
| `FullyDecrypted` / `Off` / yok (kapalı) | 2 | ölçülmedi |
| `EncryptionSuspended` %70 / `Off` / Tpm (şifreleniyor) | 3 | ölçülmedi |
| var olmayan sürücü | boş değer + `namespace-yok` | aynı |

- **Belirleyici olan yetki değil, oturum sahipliğidir.** Yönetici masaüstündeyken: yöneticinin süzülmüş belirteçli
  etkileşimli görevi, yükseltilmiş PowerShell Direct oturumu ve etkileşimsiz (S4U) görevleri doğru değeri okur;
  standart hesabın etkileşimsiz görevi 0 okur. Standart hesap masaüstündeyken: standart hesabın etkileşimli görevi
  doğru değeri okur (1 ve 5); yöneticinin yükseltilmiş PowerShell Direct oturumu ve S4U görevi 0 okur.
- **Süreler:** kabuk okuması 26–70 ms. Sonda süreci yönetici olmayan oturumda ≈ 6,2 sn sürer; bunun ≈ 5,2 sn'si WMI
  yolunun "erişim reddedildi" yanıtını beklemesidir (ürün WMI yolunu kullanmayacak). Tam çözme 46–49 sn; kullanılan
  alanı şifreleme %70'ten %100'e 47 sn; `manage-bde -pause` iki yönde de ilk denemede 0 döndü.
- **Standart hesabın etkileşimsiz görevi** hak verilmeden hiç çalışmaz (Güvenlik günlüğü 4625, durum `0xC000015B`,
  oturum türü 4: "toplu iş olarak oturum açma" hakkı yok). Rev. 2 bu oturum türünü ölçümden çıkarır (F4).
- **Otomatik oturumu standart hesaba çevirmek** çalışır: misafirin Winlogon kaydı (`DefaultUserName`,
  `DefaultDomainName`, `DefaultPassword`, `AutoAdminLogon`) + `Restart-Computer -Force`; standart hesabın masaüstü
  oturumu saniyeler içinde açılır ve o hesap adına `Interactive` + `Limited` görev okumayı alır.

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

F1, F2, F3 ve F10 Rev. 1'deki hâliyle durur. F4, F5, F6, F7, F8 ve F9 Rev. 2'de değişti; değişen yer **Rev. 2**
diye işaretlidir.

- **F1 — Yer:** iki yeni dosya denemenin sanal makine araçlarının yanına yazılır (`spike/yerel-windows/arac/vm/`).
  Gerekçe: `vm-ortak.ps1` orada; araçlar Y6-8 P2'de ürün klasörüne toplu taşınır. `vm-ortak.ps1`, `vm-senaryo.ps1`,
  `misafir-senaryo.ps1`, `vm-geri-al.ps1` DEĞİŞMEZ; koşucunun `vm-senaryo.ps1` içinden gereksindiği küçük mantık
  (oturumun hazır olmasını bekleme, kapatıp geri alma) yeni dosyada en az hâliyle yeniden yazılır.
- **F2 — Salt ASCII:** iki yeni `.ps1` dosyası yalnız ASCII karakter taşır (yorum, ileti ve JSON anahtarları dahil).
  Türkçe karakterli sabitler `vm-ortak.ps1`den gelir. Böylece BOM gerekmez ve dosyalar Write / Edit ile güvenle yazılır.
- **F3 — İkinci yol da kayda geçer:** sonda her sürücü için adayın yanında yönetici isteyen WMI yolunu
  (`root\CIMV2\Security\MicrosoftVolumeEncryption`, `Win32_EncryptableVolume.ProtectionStatus`) da dener ve sonucu ya
  da hatayı yazar. Amaç karşılaştırma ve "neden kullanılmadı" kanıtıdır; sanal makine koşusunu yinelememek için aynı
  koşuda toplanır.
- **F4 — Oturum türleri (Rev. 2):** koşu iki ayaktır; ayak, masaüstü oturumunun sahibine göre adlanır.
  **Yönetici ayağı** (masaüstünde `Çağlar Şimşek`): `etkilesimli-sinirli` (o hesap adına `Interactive` + `Limited`
  zamanlanmış görev; ürünün gerçek koşulu budur, KARAR bu okumaya dayanır) ve `psdirect-yonetici` (PowerShell Direct,
  yükseltilmiş). **Standart ayak** (koşucu otomatik oturumu yarattığı yönetici OLMAYAN `olcum-standart` hesabına
  çevirip misafiri yeniden başlatır): `standart-etkilesimli` (o hesap adına `Interactive` + `Limited` görev) ve
  `psdirect-yonetici` (bu ayakta masaüstünün sahibi DEĞİLDİR; "başka hesabın oturumu" okumasıdır). Rev. 1'deki
  `standart-gorev` (standart hesabın etkileşimsiz görevi) ÇIKARILDI: çalışması için misafirin güvenlik ilkesini
  değiştirmek gerekir ve "sahip olmayan hesap" durumunu standart ayaktaki `psdirect-yonetici` zaten ölçer.
- **F5 — Durumlar (Rev. 2; sıra sabit, on bir adım):** her adım önce yönetici oturumundan GERÇEK durumu kaydeder
  (`Get-BitLockerVolume`: `VolumeStatus`, `ProtectionStatus`, `EncryptionPercentage`, `LockStatus`, koruyucu TÜR
  adları), sonra o ayağın iki oturumundan okur. Adım adı denenen işlemin etiketidir; gerçekte ne olduğunu `gercek`
  alanı söyler. "Okunamıyor" iki yoldan ölçülür: her sonda çağrısına misafirde var OLMAYAN bir sürücü harfi eklenir;
  BitLocker hizmeti (`BDESVC`) durdurulup devre dışı bırakılarak iki adım alınır (sonra eski hâline döner).

| # | Adım | Ayak | İşlem (okumadan önce → okumadan sonra) | Beklenen `gercek` | Beklenen değer |
|---|---|---|---|---|---|
| 1 | `taban` | yönetici | yok | `FullyEncrypted` / `Off` / koruyucu yok | 8 |
| 2 | `taban-bdesvc-durmus` | yönetici | `BDESVC` durdur + devre dışı → eski hâline döndür | 1 ile aynı | kayıt |
| 3 | `acik` | yönetici | `Add-BitLockerKeyProtector -TpmProtector` + `Resume-BitLocker` | `FullyEncrypted` / `On` / Tpm | 1 |
| 4 | `acik-bdesvc-durmus` | yönetici | 2 ile aynı | 3 ile aynı | kayıt |
| 5 | `askida` | yönetici | `Suspend-BitLocker -RebootCount 0` → `Resume-BitLocker` | `FullyEncrypted` / `Off` / Tpm | 5 |
| 6 | `cozuluyor` | yönetici | `Disable-BitLocker` + `manage-bde -pause` → `manage-bde -resume` + `FullyDecrypted` olana dek bekle | `DecryptionSuspended` / `Off` | 4 |
| 7 | `kapali` | yönetici | yok | `FullyDecrypted` / `Off` / koruyucu yok | 2 |
| 8 | `sifreleniyor` | yönetici | `Enable-BitLocker -TpmProtector -UsedSpaceOnly -SkipHardwareTest` + `manage-bde -pause` → `manage-bde -resume` + `FullyEncrypted` olana dek bekle | `EncryptionSuspended` / `Off` / Tpm | 3 |
| 9 | `acik-yeniden` | yönetici | yok | `FullyEncrypted` / `On` / Tpm | 1 |
| 10 | `standart-acik` | standart | otomatik oturumu `olcum-standart`a çevir + yeniden başlat + o hesabın masaüstü oturumunu bekle | `FullyEncrypted` / `On` / Tpm | sahip 1 · `psdirect-yonetici` 0 |
| 11 | `standart-askida` | standart | `Suspend-BitLocker -RebootCount 0` → `Resume-BitLocker` | `FullyEncrypted` / `Off` / Tpm | sahip 5 · `psdirect-yonetici` 0 |

  "Beklenen değer" tanı ölçümünden gelir; resmî koşu bunu yeniden üretmelidir, sapma bulgudur (L4).
- **F6 — Hata yumuşak, geri dönüş sert (Rev. 2):** bir adımın işlemi ya da okuması başarısız olursa hata o adımın
  `hata` alanına yazılır ve koşu SÜRER. Koşucu başlarken her zaman `temiz`e geri alır, ardından `Start-VM`den ÖNCE
  makinenin her DVD sürücüsünün kalıbını çıkarır (`Set-VMDvdDrive -Path $null`); hazırlıkta misafirden
  `Win32_CDROMDrive.MediaLoaded` okunur ve ölçüme yazılır, kalıp hâlâ görünüyorsa koşu `OLCUM_HATA hazirlik` ile
  durur (bu durumda hiçbir BitLocker işlemi çalışmaz). Biterken (başarı, hata, zaman aşımı) makineyi kapatır
  (`Stop-VM -Force`, 2 dakikada kapanmazsa `-TurnOff`) ve `temiz`e geri alır (`try` / `finally`). Tavanlar: toplam
  45 dakika · çözmenin bitmesi 10 dakika · şifrelemenin bitmesi 10 dakika · standart hesabın oturumu 6 dakika.
- **F7 — Gizli değer (Rev. 2):** ana makine parolası yalnız `Parola-Al` üzerinden kullanılır. Standart hesabın
  parolası MİSAFİRDE rastgele üretilir ve yalnız misafirin Winlogon kaydına yazılır (otomatik oturum bunu ister);
  ana makineye DÖNMEZ, hiçbir çıktıya ve ana makinedeki hiçbir dosyaya yazılmaz; `temiz`e dönüş onu siler. Kurtarma
  parolası koruyucusu EKLENMEZ (yalnız TPM); ölçüme yalnız koruyucu tür adları girer, anahtar içeriği girmez.
- **F8 — Karar kuralı (Rev. 2):** koşul 1–3 ve kapalı devre eşleme ölçümden ÖNCE yazıldı ve değişmedi. Koşul 4 tanı
  ölçümünden SONRA yeniden yazıldı (Rev. 1 "standart hesabın etkileşimsiz görevi aynı değeri veriyor" diyordu; tanı,
  belirleyicinin oturum sahipliği olduğunu gösterdi); koşul 5 Rev. 1'deki "ara durum `acik` ile aynı değeri verirse
  bulgudur" cümlesinin bütün adımlara ve oturumlara genişletilmiş hâlidir. Aday şu beş koşulun hepsi sağlanırsa
  kabul edilir, `C:` sürücüsü için: (1) `kapali` ve `acik` adımlarında `etkilesimli-sinirli` değeri boş değil, sonda
  çıkışı 0; (2) iki değer birbirinden farklı; (3) çift okunan adımlarda art arda iki okuma aynı; (4)
  `standart-etkilesimli` okuması `standart-acik` adımında `acik` değerini, `standart-askida` adımında `askida`
  değerini veriyor; (5) `gercek` durumu "tam şifreli + koruma açık" OLMAYAN hiçbir adımda, hiçbir oturum `acik`
  değerini okumuyor. Eşleme kapalı devre yazılır: yalnız "tam şifreli + koruma açık" durumunda sahibin okuduğu değer
  "açık"tır; öbür her değer (sahip olmayan hesabın okuduğu değer dahil), boş değer, hata ve zaman aşımı "kilitli"dir.
  Koşullardan biri sağlanmazsa karar yazılmaz, seçeneklerle kullanıcıya taşınır (aşama planı Y6-0 satırı:
  "doğrulanamadı = kilitli" ve seçenekler). Karar yazılırken kullanıcıya ayrıca sorulur: askıdaki koruma (ör. bazı
  Windows güncellemeleri korumayı bir yeniden başlatma boyunca askıya alır) sağlık ekranlarını kilitlemeli mi —
  kapalı devre eşlemede yanıt "evet"tir.
- **F9 — Ölçülemeyenler (Rev. 2; kayda geçer, karar bunlara dayanmaz):** Windows Home "Cihaz şifrelemesi" (misafir
  Pro) · işletim sistemi dışındaki veri sürücüsü (ürünün veri kökü `C:` üzerinde) · gerçek donanım TPM'i (misafirde
  vTPM) · uygulamanın masaüstü sahibinden BAŞKA bir hesapla çalıştırılması ("farklı kullanıcı olarak çalıştır";
  tanıya göre 0 okur, eşlemede "kilitli"). Standart kullanıcının etkileşimli oturumu artık ÖLÇÜLÜR (F4).
- **F10 — Commit:** Y6-0 tek commit'tir ve kullanıcının açık onayıyla atılır: aşama planı (onay kaydı + okuma yolu
  kararı), bu kart, iki betik, ölçüm dosyası, ölçüm belgesi, yol haritası notu. Öneri başlığı: `docs(gecis): Y6 aşama
  planı ve Y6-0 — disk şifrelemesi okuma yolu ölçümü`.

## P1 — Sonda ve sanal makine koşucusu (Opus 5.5)

**Dosyalar (tam liste; başkasına dokunulmaz):**

- `spike/yerel-windows/arac/vm/disk-sifreleme-sonda.ps1` — Rev. 1'de yaratıldı ve kabul edildi; Rev. 2'de DEĞİŞMEZ
  (SHA-256 başı `6302f91e0c4b80d9`).
- `spike/yerel-windows/arac/vm/vm-disk-sifreleme.ps1` — Rev. 1'de yaratıldı; Rev. 2 değişikliği yalnız bu dosyadadır.

Sınama çıktıları oturumun scratchpad klasörüne yazılır; `spike/yerel-windows/olcum/` altına P1 dosya YAZMAZ.

### Arayüz 1 — `disk-sifreleme-sonda.ps1` (değişmedi)

Misafirde ve ana makinede aynı dosya çalışır; yalnız OKUR, hiçbir ayarı değiştirmez; yönetici yetkisi istemez.

```
powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File disk-sifreleme-sonda.ps1 -Surucu C,Q [-Cikti <dosya>]
```

- `-Surucu` (zorunlu): virgülle ayrılmış sürücü harfleri. `-Cikti` (isteğe bağlı): aynı JSON bu dosyaya da yazılır
  (UTF-8, BOM'suz; zamanlanmış görev çıktısı böyle toplanır).
- Standart çıktı: TEK satır JSON (UTF-8). Çıkış kodu: okuma denendiyse 0 (değer boş ya da hatalı olsa da);
  yalnız geçersiz argümanda 1.

```
{ "tarih": "<ISO 8601>", "kullanici": "<makine\\ad>", "yukseltilmis": false, "yoneticiGrubu": true,
  "oturumKimligi": 1, "etkilesimli": true, "psSurum": "5.1...", "sureMs": 0,
  "surucular": [ { "harf": "C", "var": true,
      "shell": { "deger": 2, "tur": "System.Int32", "hata": null, "sureMs": 0 },
      "wmi":   { "deger": null, "hata": "<ileti>", "sureMs": 0 } } ] }
```

- `yukseltilmis`: sürecin belirteci yönetici rolünde mi. `yoneticiGrubu`: hesap Administrators üyesi mi (süzülmüş
  belirteçte `yukseltilmis` false, `yoneticiGrubu` true olur).
- `shell.deger`: `System.Volume.BitLockerProtection` ham değeri, DÖNÜŞTÜRÜLMEDEN; okunamadıysa `null`. `tur`: dönen
  nesnenin .NET tür adı. Var olmayan sürücüde `var` false, `deger` null, çıkış yine 0.
- `wmi.deger`: `Win32_EncryptableVolume.ProtectionStatus` ham değeri; erişim reddinde `null` + `hata`.
- Her yol kendi `try` / `catch` bloğundadır; biri çökerse öbürü yine okunur.

### Arayüz 2 — `vm-disk-sifreleme.ps1` (Rev. 2)

```
powershell -NoProfile -ExecutionPolicy Bypass -File vm-disk-sifreleme.ps1 [-Prova] [-Cikti <dosya>]
```

- `-Cikti` varsayılanı: `spike/yerel-windows/olcum/y6-0-disk-sifreleme.json` (betiğin konumundan türetilir).
- Gerçek kip (YALNIZ lider koşar): F5 tablosundaki on bir adım o sırayla, F4 oturumları, F6 güvenceleri, F7 kuralları.
  Son satır `OLCUM_OK` (çıkış 0) ya da `OLCUM_HATA <aşama> <ileti>` (çıkış 1); hata hâlinde de ölçüm dosyası o ana
  dek toplananla yazılır ve makine `temiz`e döner. İlerleme satırları `Yaz-Satir` ile.
- `-Prova` kipi: Hyper-V komutu ÇAĞRILMAZ, `vm-ortak.ps1`in sanal makineye dokunan işlevi ÇAĞRILMAZ, parola dosyası
  OKUNMAZ. Durum değiştiren her işlem atlanır (`atlandi: true`); her adımın iki oturumu için sonda ana makinede gerçek
  süreç olarak koşulur ve çıktısı aynı JSON kalıbına yerleşir. Son satır `OLCUM_OK prova`, çıkış 0.
- Ölçüm dosyası (iki kipte aynı kalıp):

```
{ "tarih": "<ISO 8601>", "prova": false, "sureMs": 0, "geriAlindi": true, "hata": null,
  "vm": { "ad": "IlkAdimDeneme", "kontrolNoktasi": "temiz", "durumOnce": "Off", "durumSonra": "Off" },
  "misafir": { "urun": "...", "yapi": "...", "olmayanSurucu": "Q", "standartHesap": "olcum-standart",
               "dvdMedya": [ "D:=False" ] },
  "adimlar": [ { "ad": "taban", "ayak": "yonetici", "atlandi": false, "hata": null,
      "gercek": { "volumeStatus": "...", "protectionStatus": "...", "encryptionPercentage": 0,
                  "lockStatus": "...", "keyProtectorTypes": [] },
      "okumalar": [ { "oturum": "etkilesimli-sinirli", "sira": 1, "cikisKodu": 0, "disSureMs": 0,
                      "sonda": { }, "hata": null } ] } ] }
```

- `adimlar`: F5 tablosundaki on bir ad, o sırayla. `ayak`: `yonetici` (adım 1–9) ya da `standart` (adım 10–11).
  Okuma sırası yönetici ayağında `etkilesimli-sinirli` → `psdirect-yonetici`, standart ayakta `standart-etkilesimli`
  → `psdirect-yonetici`. `taban`, `acik`, `kapali` ve `standart-acik` adımlarında her oturum İKİ kez okunur (`sira` 1
  ve 2; F8 koşul 3); öbür yedi adımda birer kez. Toplam 4 × 4 + 7 × 2 = 30 okuma.
- `misafir.urun`: `Win32_OperatingSystem.Caption` (ilk koşu kayıt defterindeki ürün adını okuyup "Windows 10 Pro"
  yazdı). `misafir.dvdMedya`: hazırlıkta misafirin her DVD sürücüsü için `<harf>=<MediaLoaded>`.
- `disSureMs`: `powershell.exe` sürecinin başlatılmasından bitişine geçen süre; `sonda`: sondanın JSON'u ayrıştırılmış
  hâlde. `gercek` prova kipinde `null`.
- Bekleme adımları (çözmenin ve şifrelemenin bitmesi, standart hesabın oturumu) F6 tavanına ulaşırsa adımın `hata`
  alanına yazılır ve koşu sürer; standart hesabın oturumu açılmazsa adım 10 ve 11 `atlandi: true` + `hata` ile kayda
  geçer.
- Rev. 1'den KALKANLAR: `standart-gorev` oturumu, onun parolayla oturum açan zamanlanmış görevi ve
  `kapali-bdesvc-durmus` adı; "disk zaten şifreliyse `Enable-BitLocker` yerine …" dalı (adım 3 her zaman koruyucu
  ekler, adım 8 her zaman çözülmüş diskten başlar).

### Kısıtlar (P1)

- Bu projede **işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın.** Alt ajan, iş akışı ya da yeni oturum
  başlatma. Commit atma, dal değiştirme, push yapma.
- Sanal makineye DOKUNMA: `Start-VM`, `Stop-VM`, `Restore-VMSnapshot`, `Checkpoint-VM`, `Copy-VMFile`,
  `Set-VMDvdDrive`, `Invoke-Command -VMName` ve koşucunun `-Prova`sız çağrısı YASAK. `Get-VM`, `Get-VMSnapshot` ve
  `Get-VMDvdDrive` (salt okuma) serbest.
- Ana makinede BitLocker, hizmet, hesap ya da zamanlanmış görev DEĞİŞTİRME; sonda ana makinede yalnız okur.
- Yeni dosya Write ile yaratılır, sonraki her değişiklik Edit ile (önce Read). Dosyalar salt ASCII (F2). Yoruma satır
  numarası yazılmaz (simge adı yazılır). `Set-StrictMode -Version 2` ve `$ErrorActionPreference = 'Stop'` — komşu
  dosyaların üslubu.
- Parola, anahtar, kurtarma parolası hiçbir çıktıya, dosyaya ya da rapora yazılmaz (F7).
- Bilgi grafiği `spike/` klasörünü kapsamaz; komşu betikler doğrudan okunur. `graphify update` KOŞMA.
- Brief belirsizse ya da başka dosya gerekiyorsa tahmin yürütme: dur, lidere sor.

### Kabul ölçütü (P1, Rev. 2 — işçi koşar, lider yeniden ölçer)

Komutlar depo kökünden (`e:\Proje\Kayıt`), Bash aracıyla; `<s>` oturumun scratchpad klasörüdür. Rev. 1'in 4, 5 ve 6
numaralı ölçütleri (sonda) kabul edildi; sonda değişmediği için yerlerini 4 numaralı özet denetimi alır.

| # | Komut | Beklenen |
|---|---|---|
| 1 | `git status --short` | tam altı satır: ` M` yol haritası; `??` aşama planı, `docs/superpowers/plans/y6-kartlar/`, iki betik, `spike/yerel-windows/olcum/y6-0-disk-sifreleme.json`; başka satır yok |
| 2 | iki betiğin her biri için `tr -d '\000-\177' < <dosya> \| wc -c` | `0` |
| 3 | iki betiğin her biri için `powershell -NoProfile -Command "$h=$null;$t=$null;[void][System.Management.Automation.Language.Parser]::ParseFile((Resolve-Path '<dosya>'),[ref]$t,[ref]$h);$h.Count"` | `0` |
| 4 | `sha256sum spike/yerel-windows/arac/vm/disk-sifreleme-sonda.ps1 spike/yerel-windows/olcum/y6-0-disk-sifreleme.json` — işe başlamadan ÖNCE ve bittikten SONRA | iki özet de aynı (sonda `6302f91e0c4b80d9` ile başlar; ölçüm dosyasına P1 dokunmadı) |
| 5 | `powershell -NoProfile -ExecutionPolicy Bypass -File spike/yerel-windows/arac/vm/vm-disk-sifreleme.ps1 -Prova -Cikti <s>/prova.json; echo $?` | son çıktı satırı `OLCUM_OK prova`; `0`; `prova` true; `geriAlindi` false; `adimlar` adları sırayla F5 tablosundaki on bir ad; `ayak` ilk dokuzunda `yonetici`, son ikisinde `standart`; `taban`, `acik`, `kapali`, `standart-acik` 4'er, öbür yedi adım 2'şer okuma taşır (toplam 30); oturum adları F4'teki gibi; her okumada `cikisKodu` 0 ve `sonda.surucular` dolu |
| 6 | `powershell -NoProfile -Command "(Get-VM IlkAdimDeneme).State; (Get-VMSnapshot -VMName IlkAdimDeneme -Name temiz).CreationTime.ToString('s')"` (5'ten SONRA) | `Off` ve `2026-11-10T14:58:14` |
| 7 | `grep -c "standart-gorev" spike/yerel-windows/arac/vm/vm-disk-sifreleme.ps1` | `0` |
| 8 | `grep -nE "Start-VM\|Stop-VM\|Restore-VMSnapshot\|Set-VMDvdDrive\|Invoke-Command\|Misafirde-Kos\|Parola-Al" spike/yerel-windows/arac/vm/vm-disk-sifreleme.ps1` | her eşleşme prova kipinde ULAŞILMAYAN daldadır (işçi raporda dalı adıyla gösterir; lider okuyarak doğrular) |
| 9 | `apps/web` içinde `npx tsc --noEmit` ve `npx vitest run tests/satir-atif-bekcisi.test.ts` | çıkış 0; bekçi yeşil (TypeScript dosyası değişmedi, taban doğrulaması) |

**Rapor biçimi (P1):** değişen dosyaların tam listesi · 1–9 için komut + çıktı özeti (ham JSON'dan yalnız ilgili
alanlar) · gerçek kipte denenemeyen her varsayım ADIYLA · "Kapsam dışı bulgular". Kullanıcı adı ve makine adı rapora
yazılmaz.

**Efor (Rev. 2):** ikinci gönderim `high` (CLAUDE.md "Efor": geri gönderilmiş paket). Lider gönderimden önce
oturumun eforunu yükseltir ve `get_session` ile doğrular.

**Gönderim sayımı:** Rev. 1'de bir geri gönderim yapıldı (görev bekleme döngüsü). Rev. 2 gönderimi işçinin hatası
değil kartın değişmesidir, yine de İKİNCİ gönderim sayılır: resmî koşu bundan sonra betik hatası yüzünden L1–L7'yi
karşılamazsa lider yeniden göndermez, durur ve kanıtıyla kullanıcıya taşır.

## Lider adımları (P1 kabulünden sonra)

1. **P1 denetimi:** `git status --short` sahipliği; koşucunun değişen bölümlerini baştan sona okur (F5 sırası, F6
   `finally` ve DVD, F7); 1–9'u kendisi koşar.
2. **Kullanıcıya haber:** "Sanal makine koşusu başlıyor; Hyper-V 10–45 dakika meşgul" (aşama planı 🔒 bölümü).
3. **Gerçek koşu (arka planda, günlüğü scratchpad'e):**
   `powershell -NoProfile -ExecutionPolicy Bypass -File spike/yerel-windows/arac/vm/vm-disk-sifreleme.ps1`
4. **Kabul (koşu):**

| # | Komut / ölçüm | Beklenen |
|---|---|---|
| L1 | koşunun son satırı ve çıkış kodu | `OLCUM_OK`, 0 |
| L2 | `powershell -NoProfile -Command "$v=Get-VM IlkAdimDeneme; $v.State; $v.ParentCheckpointName; (Get-VMSnapshot -VMName IlkAdimDeneme -Name temiz).CreationTime.ToString('s')"` | `Off`, `temiz`, `2026-11-10T14:58:14` |
| L3 | ölçüm dosyası: `geriAlindi`, `misafir.dvdMedya` | `true`; her öğe `=False` |
| L4 | on bir adımın `gercek` alanı ve sahibin okuduğu değer | F5 tablosundaki "Beklenen `gercek`" ve "Beklenen değer" sütunlarıyla aynı; sapan her adım belgede adıyla yazılır ve F8'e girer |
| L5 | `etkilesimli-sinirli` (adım 1–9) ve `standart-etkilesimli` (adım 10–11) okumaları | `cikisKodu` 0, `sonda.yukseltilmis` false, `sonda.etkilesimli` true, `C` için `shell.deger` kayıtlı; standart ayakta `sonda.yoneticiGrubu` false |
| L6 | var olmayan sürücü ve iki `bdesvc-durmus` adımı | ham değer ya da hata kayıtlı ("okunamıyor" durumu) |
| L7 | standart ayakta `psdirect-yonetici` okumaları | değer kayıtlı ve `acik` değerinden FARKLI (F8 koşul 5) |
| L8 | ölçüm dosyasında parola ya da kurtarma parolası araması (48 haneli sayı kalıbı, `DefaultPassword`, `parola` / `password` anahtarı) | 0 eşleşme |

5. **Geri gönderim:** yok ("Gönderim sayımı"); koşu L1–L7'yi karşılamazsa lider durur.
6. **Karar:** F8 kuralı ölçüme uygulanır. Lider yazar: ölçüm belgesi
   `docs/superpowers/specs/2026-12-08-y6-0-disk-sifreleme-olcumu.md` (durum × oturum × ham değer tablosu, süreler,
   F9 ölçülemeyenler, karar) ve aşama planına "Y6-0 sonucu" (okuma yolu, değer → durum eşlemesi, okuma zaman aşımı
   önerisi; "Ölçülen olgular" satırı güncellenir).
7. **Yol haritası notu:** PR #142 (`dev → main`) 2026-12-08'de kullanıcı tarafından birleştirildi (merge commit
   `b2ae3238`; kullanıcı "Kalsın, ben yaptım"; dağıtım tetiklenmedi). YAZILDI (yol haritası §6, tek seferlik istisna).
8. **Kapanış:** `node .claude/araclar/tablo-tara.js` (iki belge + plan) · `apps/web` içinde
   `npx vitest run tests/satir-atif-bekcisi.test.ts` · 5 satırlık özet · kullanıcı onayıyla tek commit (F10) · hafıza.
   `graphify update .` gerekmez (ürün kodu değişmedi).

## Koşu kaydı

- **P1 (Rev. 1):** işçi iki betiği yazdı; lider Rev. 1'in on bir ölçütünü yeniden ölçtü, hepsi geçti (prova: yedi
  adım, 27 okuma, `OLCUM_OK prova`). **Geri gönderim 1:** etkileşimsiz görev sonuç üretmeden bittiğinde bekleme döngüsü
  okuma başına 120 sn harcıyordu; erken çıkış eklendi, lider değişikliğin yalnız okuma bloğunda olduğunu doğruladı.
- **Gerçek koşu 1:** `OLCUM_OK`, 242 sn, `geriAlindi` true, makine `Off` + `temiz`. Ölçüm kullanılamaz: yedi adımın
  hepsinde gerçek durum taban durumdu ya da ondan türedi, sahip her adımda 8 okudu. Nedenler: (a) taban "kapalı"
  değil "etkinleştirme bekliyor" durumuydu; (b) `acik` adımı `0x80310030` ile reddedildi (DVD kalıbı takılı), ardından
  `askida`nın geri alınması `0x80310007` verdi; (c) `standart-gorev` okumalarının hepsi `gorev-sonuc-uretmedi`,
  görev sonucu `0x00041303` (toplu oturum hakkı yok). Koşucu kartı doğru uyguladı; yanlış olan kartın varsayımlarıydı.
- **Dört tanı koşusu (lider, scratchpad betikleri; proje kodu değil):** sonuçları "Tanı ölçümleri" bölümündedir.
  Her biri `Off` + `temiz` + kontrol noktası zamanı değişmeden bitti.
- **P1 Rev. 2 (ikinci gönderim, efor `high`):** işçi yalnız `vm-disk-sifreleme.ps1`i değiştirdi. Lider dosyayı baştan
  sona okudu ve Rev. 2'nin dokuz ölçütünü yeniden ölçtü, hepsi geçti: çalışma ağacı altı satır · ASCII dışı bayt 0 / 0 ·
  ayrıştırma hatası 0 / 0 · sonda özeti `6302f91e0c4b80d9`, ilk ölçüm dosyası değişmedi · prova `OLCUM_OK prova`, on bir
  adım, 30 okuma · makine `Off`, kontrol noktası zamanı aynı · `standart-gorev` 0 eşleşme · sanal makineye dokunan her
  çağrı prova kipinde ulaşılmayan işlevlerde · `tsc --noEmit` 0, satır atıf bekçisi 116 / 116.
- **Gerçek koşu 2 (resmî, 2026-12-08 16:05):** `OLCUM_OK`, çıkış 0, 403 sn. L1–L8'in hepsi karşılandı: makine `Off` +
  `temiz` + `2026-11-10T14:58:14` · `geriAlindi` true, `dvdMedya` `D:=False` · on bir adımın `gercek` alanı ve sahibin
  okuduğu değer F5 tablosuyla birebir aynı (8, 8, 1, 1, 5, 4, 2, 3, 1, 1, 5) · sahip okumaları çıkış 0, yükseltilmemiş,
  etkileşimli; standart ayakta yönetici grubu üyesi değil · var olmayan sürücü boş değer + `namespace-yok`, iki
  `bdesvc-durmus` adımı kayıtlı · standart ayakta `psdirect-yonetici` 0 okudu (≠ 1) · gizli değer taraması 0 eşleşme.
- **Karar (F8):** beş koşul da sağlandı; aday kabul edildi. Eşleme: yalnız 1 "açık", öbür her şey "kilitli". Ölçüm
  belgesi `docs/superpowers/specs/2026-12-08-y6-0-disk-sifreleme-olcumu.md`; aşama planında "Y6-0 sonucu" bölümü.
  Geri gönderim gerekmedi. F8'in sonundaki soru kullanıcıya soruldu: askıdaki koruma sağlık ekranlarını kilitler
  ("Evet, kilitlensin").
- **Lider düzeltmesi:** tanı sırasında kullanıcıya "`Set-VMDvdDrive -Path $null` etkisiz" denmişti; yanlıştı (ana
  makine yolu göstermeye devam eder, misafir kalıbı görmez). Aynı oturumda düzeltildi.

## Bu koşuda YAPILMAYANLAR

- Ürün kodu (`apps/desktop/` Y6-1'de doğar); okuma yolunun TypeScript sarmalayıcısı, test kipi ve "kilitli" durumun
  ekranlara bağlanması Y6-7'dedir.
- Ana (ev) bilgisayarın ya da okul bilgisayarının BitLocker'ına dokunulmaz (🔒 kullanıcı adımı, Y8 öncesi).
- Sanal makineye kalıcı değişiklik: yok; koşu `temiz`e dönerek biter, yeni kontrol noktası alınmaz.
