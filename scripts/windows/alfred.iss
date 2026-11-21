; Inno Setup script for Alfred's Windows installer (Alfred-Setup-<version>.exe).
; Compiled by `npm run package:windows` on Windows, which passes AppVersion, AppFiles and OutDir.
;
; - Installs for the current user only (no administrator prompt) into %LOCALAPPDATA%\Programs\Alfred.
; - Your data lives in %APPDATA%\Alfred and is kept when you update or uninstall.
; - Adds Alfred to the Start menu (and, if ticked, the Desktop).

#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif
#ifndef AppFiles
  #define AppFiles "..\..\dist\windows\app"
#endif
#ifndef OutDir
  #define OutDir "..\..\dist"
#endif

[Setup]
AppId={{204485B7-6D3E-4FFA-86E5-9EEFC4067688}
AppName=Alfred
AppVersion={#AppVersion}
AppVerName=Alfred {#AppVersion}
AppPublisher=Alfred (demo)
VersionInfoVersion={#AppVersion}
VersionInfoDescription=Alfred installer
DefaultDirName={localappdata}\Programs\Alfred
DisableDirPage=yes
DisableProgramGroupPage=yes
DisableReadyPage=yes
PrivilegesRequired=lowest
OutputDir={#OutDir}
OutputBaseFilename=Alfred-Setup-{#AppVersion}
SetupIconFile=alfred.ico
UninstallDisplayIcon={app}\Alfred.exe
UninstallDisplayName=Alfred
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
CloseApplications=yes
RestartApplications=no
SetupLogging=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[InstallDelete]
; Remove the previous version's program files so nothing out of date is left behind (your data is elsewhere).
Type: filesandordirs; Name: "{app}\.next"
Type: filesandordirs; Name: "{app}\node_modules"
Type: filesandordirs; Name: "{app}\docs"

[Files]
Source: "{#AppFiles}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
; The settings file for optional keys (the natural voice). Created once; kept on updates and uninstall.
Source: "{#AppFiles}\alfred.env.example"; DestDir: "{userappdata}\Alfred"; DestName: "alfred.env"; Flags: onlyifdoesntexist uninsneveruninstall

[Icons]
Name: "{autoprograms}\Alfred"; Filename: "{app}\Alfred.exe"; WorkingDir: "{app}"; Comment: "Start Alfred"
Name: "{autodesktop}\Alfred"; Filename: "{app}\Alfred.exe"; WorkingDir: "{app}"; Comment: "Start Alfred"; Tasks: desktopicon
Name: "{autoprograms}\Alfred settings (voice key)"; Filename: "{sys}\notepad.exe"; Parameters: """{userappdata}\Alfred\alfred.env"""; Comment: "Add a key for Alfred's natural voice"

[Run]
Filename: "{app}\Alfred.exe"; Description: "{cm:LaunchProgram,Alfred}"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "{app}\Alfred.exe"; Parameters: "--stop"; Flags: runhidden waituntilterminated; RunOnceId: "StopAlfred"

[UninstallDelete]
Type: filesandordirs; Name: "{app}\.next"
Type: filesandordirs; Name: "{localappdata}\Alfred\App"

[Code]
// Stop a running Alfred before its files are replaced by an update.
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ResultCode: Integer;
begin
  Result := '';
  if FileExists(ExpandConstant('{app}\Alfred.exe')) then
    Exec(ExpandConstant('{app}\Alfred.exe'), '--stop', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
end;
