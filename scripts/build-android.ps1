# builds the same signed aarch64 APK as CI, using the SDK installed by Android Studio
$ErrorActionPreference = 'Stop'

$sdkPath = "$env:LOCALAPPDATA\Android\Sdk"
# keep in sync with the NDK version in .github/workflows/build.yml
$ndkPath = "$sdkPath\ndk\29.0.13846066"

if (-not (Test-Path $ndkPath)) {
  throw "NDK not found at $ndkPath, install it from the SDK Manager in Android Studio"
}

$env:ANDROID_HOME = $sdkPath
$env:NDK_HOME = $ndkPath
# tauri android build compiles its first target (aarch64) before invoking Gradle; skip Gradle's duplicate Rust pass
$env:TAURI_SKIP_GRADLE_RUST = 'aarch64'

Push-Location (Join-Path $PSScriptRoot '..')
try {
  pnpm tauri android build --apk --target aarch64 --features llama
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
  Pop-Location
}

$apkPath = Join-Path $PSScriptRoot '..\src-tauri\gen\android\app\build\outputs\apk\universal\release\app-universal-release.apk'
Write-Host "APK: $apkPath"

# install onto a connected phone when there is one
$adbPath = "$sdkPath\platform-tools\adb.exe"
if (-not (Test-Path $adbPath)) {
  Write-Host 'adb not found, skipping install'
  exit 0
}
# adb's server keeps running after the build, and when adb devices starts it, it holds this script's output open,
# so whatever is reading it never sees the build end. started here, it gets no handles from this script
(Start-Process -FilePath $adbPath -ArgumentList 'start-server' -WindowStyle Hidden -PassThru).WaitForExit()
$connectedDevices = & $adbPath devices | Select-String "`tdevice$"
if (-not $connectedDevices) {
  Write-Host 'no device connected, skipping install'
  exit 0
}
& $adbPath install -r $apkPath
exit $LASTEXITCODE
