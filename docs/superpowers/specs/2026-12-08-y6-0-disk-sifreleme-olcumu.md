# Y6-0 — Disk şifrelemesi okuma yolu ölçümü

**Tarih:** 2026-12-08 · **Koşu:** Y6-0 (kart `docs/superpowers/plans/y6-kartlar/y6-0-disk-sifreleme-okuma-yolu.md`, Rev. 2) ·
**Ölçüm dosyası:** `spike/yerel-windows/olcum/y6-0-disk-sifreleme.json` (resmî koşu, 403 sn, `OLCUM_OK`) ·
**Araçlar:** `spike/yerel-windows/arac/vm/disk-sifreleme-sonda.ps1` (sonda), `vm-disk-sifreleme.ps1` (koşucu)

## Soru ve yanıt

**Soru:** Uygulama, yönetici yetkisi OLMADAN "bu diskte şifreleme açık mı" sorusunu hangi yoldan okur (K-YW-48 sağlık
kilidinin girdisi)?

**Yanıt:** Windows kabuğunun `System.Volume.BitLockerProtection` özelliği
(`Shell.Application` → `NameSpace('C:').Self.ExtendedProperty(...)`). Aday, kartın F8 karar kuralının beş koşulunu da
sağladı. Okunan değer yalnız **1** ise durum "açık"tır; öbür her değer, boş değer, hata ve zaman aşımı "kilitli"dir.

## Ortam

| Öğe | Değer |
|---|---|
| Sanal makine | Hyper-V `IlkAdimDeneme`, 2. nesil, vTPM açık, Secure Boot açık, 8 GB; kontrol noktası `temiz` (2026-11-10 14:58:14) |
| Misafir | Microsoft Windows 11 Pro, yapı 26300.9457, `tr-TR`; PowerShell 5.1 |
| Hesaplar | yönetici hesap (otomatik oturum; görevleri süzülmüş belirteçle koşar) · koşucunun yarattığı yönetici OLMAYAN yerel hesap `olcum-standart` |
| Sürücü | `C:` (işletim sistemi sürücüsü; ürünün veri kökü de burada olacak) · var olmayan sürücü örneği `Q:` |
| DVD | koşucu başlatmadan önce kurulum kalıbını çıkardı; misafir `D:=False` gördü (kalıp görünürken BitLocker işlemleri `0x80310030` ile reddedilir) |
| Gerçek durum kaynağı | her adımda yönetici oturumundan `Get-BitLockerVolume C:` (`VolumeStatus`, `ProtectionStatus`, yüzde, koruyucu tür adları) |

## Yöntem

Koşucu makineyi `temiz`e geri alır, on bir adımı sabit sırayla yürütür ve biterken yine `temiz`e döner. Her adım: işlem →
gerçek durumun kaydı → iki oturumdan sonda okuması → işlemin geri alınması. Koşu iki ayaktır; ayak, masaüstü oturumunun
sahibine göre adlanır.

- **Yönetici ayağı** (masaüstünde yönetici hesap): `etkilesimli-sinirli` — o hesap adına `Interactive` + `Limited`
  zamanlanmış görev (ürünün gerçek koşulu; yükseltilmemiş, etkileşimli) · `psdirect-yonetici` — PowerShell Direct,
  yükseltilmiş.
- **Standart ayak** (otomatik oturum `olcum-standart`a çevrildi, misafir yeniden başlatıldı): `standart-etkilesimli` — o
  hesap adına `Interactive` + `Limited` görev · `psdirect-yonetici` — bu ayakta masaüstünün sahibi DEĞİLDİR.

Sonda her çağrıda iki yolu okur: kabuk özelliği (aday) ve karşılaştırma için yönetici isteyen WMI yolu
(`root\CIMV2\Security\MicrosoftVolumeEncryption`, `Win32_EncryptableVolume.ProtectionStatus`).

## Sonuç: durum × oturum × ham değer (`C:`)

"Sahip" = o ayakta masaüstü oturumu açık olan hesabın yükseltilmemiş etkileşimli okuması. Çift okunan adımlarda iki
okuma da aynı değeri verdi. Kabuk değerinin türü her okumada `System.Int32`.

| # | Adım | Gerçek durum (`VolumeStatus` / koruma / yüzde / koruyucu) | Sahip | `psdirect-yonetici` (kabuk) | `psdirect-yonetici` (WMI) |
|---|---|---|---|---|---|
| 1 | `taban` | `FullyEncrypted` / `Off` / 100 / yok | 8, 8 | 8, 8 | 0, 0 |
| 2 | `taban-bdesvc-durmus` | aynı; `BDESVC` durdurulmuş | 8 | 8 | 0 |
| 3 | `acik` | `FullyEncrypted` / `On` / 100 / Tpm | 1, 1 | 1, 1 | 1, 1 |
| 4 | `acik-bdesvc-durmus` | aynı; `BDESVC` durdurulmuş | 1 | 1 | 1 |
| 5 | `askida` | `FullyEncrypted` / `Off` / 100 / Tpm | 5 | 5 | 0 |
| 6 | `cozuluyor` | `DecryptionSuspended` / `Off` / 30 / Tpm | 4 | 4 | 0 |
| 7 | `kapali` | `FullyDecrypted` / `Off` / 0 / yok | 2, 2 | 2, 2 | 0, 0 |
| 8 | `sifreleniyor` | `EncryptionSuspended` / `Off` / 66 / Tpm | 3 | 3 | 0 |
| 9 | `acik-yeniden` | `FullyEncrypted` / `On` / 100 / Tpm | 1 | 1 | 1 |
| 10 | `standart-acik` | `FullyEncrypted` / `On` / 100 / Tpm | 1, 1 | **0, 0** | 1, 1 |
| 11 | `standart-askida` | `FullyEncrypted` / `Off` / 100 / Tpm | 5 | **0** | 0 |

Okumalar (30 / 30): çıkış kodu 0, okuma hatası yok. Sahip okumalarının hepsinde `yukseltilmis` false, `etkilesimli`
true; standart ayakta `yoneticiGrubu` false.

### Değerlerin anlamı (bu ölçümde gözlenen)

| Değer | Gerçek durum | Eşleme |
|---|---|---|
| 1 | tam şifreli + koruma açık | **açık** |
| 2 | tam çözülmüş (şifreleme yok) | kilitli |
| 3 | şifreleniyor (duraklatılmış, %66) | kilitli |
| 4 | çözülüyor (duraklatılmış, %30) | kilitli |
| 5 | tam şifreli, koruma askıda | kilitli |
| 8 | tam şifreli, koruma kapalı, koruyucu yok ("etkinleştirme bekliyor"; Windows 11'in temiz kurulumdan sonraki hâli) | kilitli |
| 0 | okuyan hesap masaüstü oturumunun sahibi değil (gerçek durum açık da olsa askıda da olsa 0) | kilitli |
| boş + `namespace-yok` | sürücü yok | kilitli |

Ölçülmeyen değerler (6, 7 ve ötesi) eşlemede "kilitli"dir: yalnız 1 "açık" sayılır.

### Yan bulgular

- **Belirleyici olan yetki değil, oturum sahipliğidir.** Yönetici masaüstündeyken yükseltilmiş ve yükseltilmemiş
  okumalar aynı değeri verir. Standart hesap masaüstündeyken o hesap doğru değeri okur (1 ve 5); aynı anda yöneticinin
  yükseltilmiş oturumu 0 okur — WMI yolu aynı okumada doğru değeri (1 / 0) verdiği hâlde. Tanı koşularında aynı kural
  etkileşimsiz görevlerde de gözlendi: masaüstü sahibinin etkileşimsiz görevi doğru okur, başka hesabın görevi 0 okur.
- **BitLocker hizmeti (`BDESVC`) durdurulup devre dışı bırakıldığında** kabuk okuması değişmedi (8 ve 1): okuma hizmete
  bağlı değil.
- **Var olmayan sürücü:** boş değer + `namespace-yok`, çıkış kodu 0, 4–26 ms.
- **WMI yolu** yönetici olmayan oturumda her okumada "erişim reddedildi" verdi ve reddi 5,2–5,4 sn bekletti; yükseltilmiş
  oturumda 0,16–0,24 sn'de 0 / 1 döndürdü ama yalnız "koruma açık mı" söyler, ara durumları ayırmaz. Ürün için yol
  değildir (uygulama yönetici yetkisi istemez; Y6 kapısı "UAC istemi 0").

## Süreler

| Ölçüm | Değer |
|---|---|
| Kabuk okuması (sonda içinde, sahip, 15 okuma) | 25–102 ms |
| `powershell.exe` sonda süreci, sahip, WMI denemesi DAHİL | 6,1–6,9 sn |
| Aynı süreç, WMI bekleyişi düşüldüğünde (süreç başlatma + kabuk okuması) | 1,0–1,6 sn |
| `powershell.exe` sonda süreci, yükseltilmiş PowerShell Direct | 1,1–1,3 sn |
| Tam çözme (63 GB disk, kullanılan alan) | 45 sn (tanı koşularında 46–49 sn) |
| Kullanılan alanı şifreleme, %66'dan %100'e | 58 sn (tanı koşusunda %70'ten 47 sn) |
| Standart hesabın masaüstü oturumunun açılması (yeniden başlatmadan sonra) | 25 sn içinde |
| Koşunun tamamı | 403 sn |

## Karar kuralının uygulanması (kart F8)

| # | Koşul | Ölçüm | Sonuç |
|---|---|---|---|
| 1 | `kapali` ve `acik` adımlarında `etkilesimli-sinirli` değeri boş değil, sonda çıkışı 0 | 2 ve 1; çıkış 0 | sağlandı |
| 2 | iki değer birbirinden farklı | 2 ≠ 1 | sağlandı |
| 3 | çift okunan adımlarda art arda iki okuma aynı | `taban` 8 / 8 · `acik` 1 / 1 · `kapali` 2 / 2 · `standart-acik` 1 / 1 | sağlandı |
| 4 | `standart-etkilesimli`, `standart-acik`ta `acik` değerini, `standart-askida`da `askida` değerini veriyor | 1 = 1 · 5 = 5 | sağlandı |
| 5 | gerçek durumu "tam şifreli + koruma açık" OLMAYAN hiçbir adımda hiçbir oturum `acik` değerini okumuyor | o adımlarda okunan değerler: 8, 5, 4, 2, 3, 0 | sağlandı |

**Karar:** aday kabul edildi. Eşleme kapalı devredir: **1 = açık; öbür her şey = kilitli.**

## Y6-7 için girdiler

1. **Okuma yolu:** `Shell.Application` COM nesnesi → `NameSpace('<harf>:').Self.ExtendedProperty('System.Volume.BitLockerProtection')`;
   veri kökünün bulunduğu sürücü için. Dönen değer `Int32`.
2. **Eşleme:** değer tam olarak 1 ise "açık"; başka sayı, boş değer, hata, zaman aşımı, beklenmeyen tür "kilitli".
3. **Kim okur:** okuma, masaüstü oturumunun sahibi olan hesabın sürecinden yapılır (Electron ana süreci bu koşulu
   sağlar). Başka hesap adına çalışan bir süreçten (hizmet, zamanlanmış görev, "farklı kullanıcı olarak çalıştır")
   okunursa değer 0 gelir ve eşleme "kilitli" verir — yanlış "açık" üretmez.
4. **Zaman aşımı önerisi:** okuma ayrı bir `powershell.exe` süreciyle yapılacaksa süreç başına 1,0–1,6 sn ölçüldü;
   öneri 10 sn zaman aşımı, aşılırsa "kilitli". Okuma WMI yolunu DENEMEZ (yönetici olmayan oturumda 5 sn boşa bekletir).
5. **Yükseltme gerekmez, zararı da yok:** aynı hesabın yükseltilmiş ve yükseltilmemiş okuması aynı değeri verdi.
6. **Geliştirme bilgisayarı:** `C:` = 2 okunuyor (tam çözülmüş) → sağlık kilidi geliştirmede hep devrede; test kipi
   K-Y6-9'daki gibi gerekir.
7. **Rehber metni için olgu:** yeni kurulmuş Windows 11'de disk çoğu kez "etkinleştirme bekliyor" durumundadır (değer
   8): disk şifrelidir ama anahtar açıktadır; koruma, bir koruyucu eklenip BitLocker "açıldığında" başlar. "Nasıl
   açılır" rehberi bu durumu "kapalı" ile birlikte anlatmalıdır.
8. **Askıdaki koruma (değer 5) "kilitli"dir.** Bazı Windows ve aygıt yazılımı güncellemeleri korumayı bir yeniden
   başlatma boyunca askıya alır; o sırada sağlık ekranları kilitlenir ve bildirim "bilgisayarı yeniden başlatın"
   yönlendirmesini taşımalıdır. Kullanıcı kararı (2026-12-08): "Evet, kilitlensin".

## Ölçülemeyenler (karar bunlara dayanmaz)

- Windows Home'un "Cihaz şifrelemesi" (misafir Pro). Aynı kabuk özelliğini beslediği varsayılır; ÖLÇÜLMEDİ.
- İşletim sistemi dışındaki veri sürücüsü (ürünün veri kökü `C:` üzerinde).
- Gerçek donanım TPM'i ve PIN / başlangıç anahtarı koruyucuları (misafirde vTPM, yalnız TPM koruyucusu).
- Kilitli (`LockStatus` = `Locked`) veri sürücüsü.
- Okul bilgisayarının kendi durumu (🔒 kullanıcı adımı, Y8 öncesi).

Okul bilgisayarında BitLocker açıldıktan sonra sonda orada bir kez koşulup değerin 1 olduğu doğrulanabilir
(yönetici yetkisi istemez, hiçbir ayarı değiştirmez); bu, Y8 öncesi kullanıcı adımına eklenmeye adaydır.

## Koşu kaydı

- **Gerçek koşu 1 (Rev. 1 kartıyla):** `OLCUM_OK` ama kullanılamaz — tabanın "kapalı" değil "etkinleştirme bekliyor"
  olduğu, takılı DVD kalıbının BitLocker işlemlerini engellediği (`0x80310030`) ve standart hesabın etkileşimsiz
  görevinin hak yokluğundan çalışmadığı (`0x00041303`) ortaya çıktı. Üzerine resmî koşu yazıldı.
- **Dört tanı koşusu (lider):** nedenler ve değer tablosu çıkarıldı; kart Rev. 2 olarak yeniden yazıldı ve kullanıcı
  tarafından yeniden onaylandı.
- **Gerçek koşu 2 (resmî):** bu belgedeki ölçüm. On bir adımın gerçek durumu ve sahibin okuduğu değer kartın F5
  tablosundaki beklenenle birebir aynı; sapma yok. Makine koşudan sonra `Off`, üst kontrol noktası `temiz`, kontrol
  noktası zamanı değişmedi. Ölçüm dosyasında parola ya da kurtarma anahtarı kalıbı araması: 0 eşleşme.
