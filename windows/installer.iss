#ifndef MyAppVersion
  #define MyAppVersion "0.0.30"
#endif

[Setup]
AppId={{7D8E5A21-2C6B-4C4F-9A41-2F9E3E9E7741}
AppName=Bocchi Tagger
AppVersion={#MyAppVersion}
AppPublisher=com.j
DefaultDirName={autopf}\Bocchi Tagger
DefaultGroupName=Bocchi Tagger
AllowNoIcons=yes
OutputBaseFilename=bocchi-tagger-{#MyAppTag}-windows-setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest
SetupIconFile=runner\resources\app_icon.ico
UninstallDisplayIcon={app}\bocchi_tagger.exe

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "..\build\windows\x64\runner\Release\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\Bocchi Tagger"; Filename: "{app}\bocchi_tagger.exe"
Name: "{autodesktop}\Bocchi Tagger"; Filename: "{app}\bocchi_tagger.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\bocchi_tagger.exe"; Description: "{cm:LaunchProgram,Bocchi Tagger}"; Flags: nowait postinstall skipifsilent
