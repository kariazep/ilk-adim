; İLK ADIM kurucu ve kaldırıcı kancaları (Y8-6 kartı L3, L4, L5, M2; electron-builder.yml `nsis.include`).
;
; electron-builder bu dosyayı NSIS şablonunun başlığına ekler: şablonun kendi dosyalarından ÖNCE okunur. Bu yüzden
; burada yalnız makro, değişken ve LangString tanımlanır; makrolar şablonun işlevlerinin içinde açılır. Şablon uyarıları
; hata sayar (-WX): kaldırıcıya ait değişken ve metinler yalnız kaldırıcı derlemesinde (BUILD_UNINSTALLER) tanımlanır.
;
; "Etkileşimli" = komut satırında `/S` YOK ve `--updated` YOK. Tek tık kaldırıcı ilk sorudan sonra kendini sessiz kipe
; aldığı için NSIS'in sessizlik bayrağına bakılmaz; parametreler okunur ve ileti kutularına `/SD` verilmez.
;
; Kaldırma sırası (şablon: un.onInit → un.checkAppRunning → customUnInit → kaldırma bölümü → customUnInstall):
;   1. customCheckAppRunning  kaldırıcıda ve `--updated` yokken: kurulum klasöründen çalışan bir süreç varsa
;                             etkileşimlide ilkadimProgramAcik gösterilir; iki kipte de hiçbir şey silinmeden çıkış
;                             kodu 2. Kurucuda ve güncellemede şablonun _CHECK_APP_RUNNING davranışı aynen sürer.
;   2. customUnInit           yalnız etkileşimlide veri sorusu ve ikinci onay; "veri silinecek" işareti yalnız burada.
;   3. customUnInstall        `--updated` yokken indirme önbelleği silinir; işaret kuruluysa veri silinir (L4); son
;                             ileti yalnız etkileşimlide.
;
; Veri silme kuralı (L4): veri kökü yalnız `ProgramData` ortam değişkeni + `\IlkAdim`. Değişken boşsa, kök yoksa,
; klasör değilse ya da kökün kendisi bir bağlantıysa (reparse point) silme yapılmaz. Kökün üst düzey girdileri tek tek
; gezilir; korunan klasör atlanır; öbür her girdi cmd.exe'nin `rd /s /q` (dosya için `del /f /q /a`) komutuyla silinir
; (bağlantının hedefine dokunmaz). NSIS'in özyinelemeli klasör silme komutu veri kökünde ve altında KULLANILMAZ.
; Silmeden sonra üst düzeyde korunan klasör dışında girdi kaldıysa sonuç "yarım"dır.

!define ILKADIM_ONBELLEK "ilkadim-updater"
!define ILKADIM_KORUNAN "yedekler"

; customCheckAppRunning tanımlanınca şablon getProcessInfo.nsh dosyasını ve pid değişkenini eklemez
; (include/allowOnlyOneInstallerInstance.nsh); şablonun _CHECK_APP_RUNNING makrosu ikisini de ister.
!include "getProcessInfo.nsh"
Var pid

!ifdef BUILD_UNINSTALLER
  Var ilkadimVeriKoku
  Var ilkadimEtkilesimli
  Var ilkadimVeriSil
  Var ilkadimSonuc

  LangString ilkadimProgramAcik 1055 `İLK ADIM açık.$\nÖnce programı kapatın, sonra kaldırmayı yeniden başlatın.`
  LangString ilkadimVeriSorusu 1055 `Okul verileri de silinsin mi?$\nHAYIR (önerilen): Program kaldırılır; öğrenci kayıtları, evraklar ve ayarlar bu bilgisayarda kalır. Programı yeniden kurduğunuzda kaldığınız yerden devam edersiniz.$\nEVET: Bu bilgisayardaki bütün okul verileri kalıcı olarak silinir.`
  LangString ilkadimVeriOnayi 1055 `Emin misiniz? Bu işlem geri alınamaz.$\nSilinecek klasör: $ilkadimVeriKoku$\nBu klasördeki "${ILKADIM_KORUNAN}" klasörü silinmez.$\nElinizde güncel bir yedek ve kurtarma anahtarınız yoksa HAYIR'a basın.`
  LangString ilkadimVeriKaldi 1055 `İLK ADIM kaldırıldı.$\nOkul verileriniz silinmedi; şu klasörde duruyor:$\n$ilkadimVeriKoku$\nProgramı yeniden kurduğunuzda verileriniz geri gelir.`
  LangString ilkadimVeriSilindi 1055 `İLK ADIM kaldırıldı ve okul verileri silindi.$\nYedekleriniz silinmedi; şu klasörde duruyor:$\n$ilkadimVeriKoku\${ILKADIM_KORUNAN}$\nBu yedeklere ihtiyacınız yoksa klasörü elle silebilirsiniz.`
  LangString ilkadimVeriSilinemedi 1055 `İLK ADIM kaldırıldı, ancak okul verilerinin tamamı silinemedi.$\nBilgisayarı yeniden başlatıp şu klasörü elle silebilirsiniz:$\n$ilkadimVeriKoku`
!endif

!macro customCheckAppRunning
  !insertmacro IS_POWERSHELL_AVAILABLE
  !ifdef BUILD_UNINSTALLER
    ${If} ${isUpdated}
      !insertmacro _CHECK_APP_RUNNING
    ${Else}
      !insertmacro ilkadimAcikMiDenetle
    ${EndIf}
  !else
    !insertmacro _CHECK_APP_RUNNING
  !endif
!macroend

; Kurulum klasöründen çalışan, bu kaldırıcı dışındaki herhangi bir süreç (program, veritabanı, ağ geçidi …) varsa
; hiçbir şey silinmeden çıkılır. PowerShell kullanılamıyorsa şablonun yolu: program dosyası adıyla süreç listesi.
!macro ilkadimAcikMiDenetle
  ${GetProcessInfo} 0 $pid $1 $2 $3 $4
  ${If} $IsPowerShellAvailable == 0
    nsExec::Exec `"$PowerShellPath" -NoProfile -NonInteractive -C "if ((Get-CimInstance -ClassName Win32_Process | ? {$$_.Path -and $$_.ProcessId -ne $pid -and $$_.Path.StartsWith('$INSTDIR\', 'CurrentCultureIgnoreCase')}).Count -gt 0) { exit 0 } else { exit 1 }"`
    Pop $R0
  ${Else}
    !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
  ${EndIf}
  ${If} $R0 == 0
    ${GetParameters} $R1
    ClearErrors
    ${GetOptions} $R1 "/S" $R2
    ${If} ${Errors}
      MessageBox MB_OK|MB_ICONEXCLAMATION "$(ilkadimProgramAcik)"
    ${EndIf}
    SetErrorLevel 2
    Quit
  ${EndIf}
!macroend

!macro customUnInit
  ReadEnvStr $ilkadimVeriKoku "ProgramData"
  ${If} $ilkadimVeriKoku != ""
    StrCpy $ilkadimVeriKoku "$ilkadimVeriKoku\IlkAdim"
  ${EndIf}
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/S" $R1
  ${If} ${Errors}
    ${IfNot} ${isUpdated}
      StrCpy $ilkadimEtkilesimli "1"
      MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "$(ilkadimVeriSorusu)" IDNO ilkadimSoruBitti
      MessageBox MB_YESNO|MB_ICONEXCLAMATION|MB_DEFBUTTON2 "$(ilkadimVeriOnayi)" IDNO ilkadimSoruBitti
      StrCpy $ilkadimVeriSil "1"
      ilkadimSoruBitti:
    ${EndIf}
  ${EndIf}
!macroend

!macro customUnInstall
  ${IfNot} ${isUpdated}
    ; Güncellemede silinmez: çalışan yeni kurucu bu klasördedir.
    RMDir /r "$LOCALAPPDATA\${ILKADIM_ONBELLEK}"
    ${If} $ilkadimVeriSil == "1"
      !insertmacro ilkadimVeriyiSil
    ${EndIf}
    ${If} $ilkadimEtkilesimli == "1"
      ${If} $ilkadimVeriSil != "1"
        MessageBox MB_OK|MB_ICONINFORMATION "$(ilkadimVeriKaldi)"
      ${ElseIf} $ilkadimSonuc == "silindi"
        MessageBox MB_OK|MB_ICONINFORMATION "$(ilkadimVeriSilindi)"
      ${Else}
        MessageBox MB_OK|MB_ICONEXCLAMATION "$(ilkadimVeriSilinemedi)"
      ${EndIf}
    ${EndIf}
  ${EndIf}
!macroend

; Sonuç $ilkadimSonuc: "silindi" ya da "yarim".
!macro ilkadimVeriyiSil
  StrCpy $ilkadimSonuc "yarim"
  ${If} $ilkadimVeriKoku == ""
    Goto ilkadimSilmeBitti
  ${EndIf}
  ; GetFileAttributesW: yoksa -1; 0x10 klasör, 0x400 bağlantı (reparse point).
  System::Call 'kernel32::GetFileAttributesW(w "$ilkadimVeriKoku") i .R0'
  IntOp $R1 $R0 & 0x400
  IntOp $R2 $R0 & 0x10
  ${If} $R0 = -1
  ${OrIf} $R1 <> 0
  ${OrIf} $R2 = 0
    Goto ilkadimSilmeBitti
  ${EndIf}

  FindFirst $R3 $R4 "$ilkadimVeriKoku\*"
  ${DoWhile} $R4 != ""
    ${If} $R4 != "."
    ${AndIf} $R4 != ".."
    ${AndIf} $R4 != "${ILKADIM_KORUNAN}"
      System::Call 'kernel32::GetFileAttributesW(w "$ilkadimVeriKoku\$R4") i .R5'
      IntOp $R5 $R5 & 0x10
      ${If} $R5 <> 0
        nsExec::Exec `"$SYSDIR\cmd.exe" /c rd /s /q "$ilkadimVeriKoku\$R4"`
      ${Else}
        nsExec::Exec `"$SYSDIR\cmd.exe" /c del /f /q /a "$ilkadimVeriKoku\$R4"`
      ${EndIf}
      Pop $R6
    ${EndIf}
    FindNext $R3 $R4
  ${Loop}
  FindClose $R3

  StrCpy $ilkadimSonuc "silindi"
  FindFirst $R3 $R4 "$ilkadimVeriKoku\*"
  ${DoWhile} $R4 != ""
    ${If} $R4 != "."
    ${AndIf} $R4 != ".."
    ${AndIf} $R4 != "${ILKADIM_KORUNAN}"
      StrCpy $ilkadimSonuc "yarim"
    ${EndIf}
    FindNext $R3 $R4
  ${Loop}
  FindClose $R3
  ilkadimSilmeBitti:
!macroend
