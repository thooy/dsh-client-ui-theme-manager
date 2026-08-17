# ============================================================================
#  build-release.ps1 - build a release zip for dsh-client-ui-theme-manager
#
#  Usage:
#    powershell -ExecutionPolicy RemoteSigned -File .\scripts\build-release.ps1
#
#  Outputs:
#    release\dsh-client-ui-theme-manager-<version>.zip
#    release\SHA256SUMS.txt
#
#  Notes:
#    - This script must stay 100% ASCII (Windows PowerShell 5.1 reads
#      BOM-less UTF-8 as ANSI, which garbles non-ASCII and can break parsing).
#    - Run from the repository root.
# ============================================================================
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

# ---- version -----------------------------------------------------------------
$pkg = Get-Content -Raw -Encoding UTF8 (Join-Path $root "package.json") | ConvertFrom-Json
$version = $pkg.version
if (-not $version) { throw "package.json has no version" }
Write-Host "[info] building release for version $version"

# ---- sanity checks ------------------------------------------------------------
if (-not (Test-Path (Join-Path $root "lib\client.js"))) { throw "lib/client.js missing" }
node --check (Join-Path $root "lib\client.js")
if ($LASTEXITCODE -ne 0) { throw "node --check failed" }
Write-Host "[ok] lib/client.js syntax OK"

# ---- staging ------------------------------------------------------------------
$stage = Join-Path $env:TEMP ("dsh-theme-release-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force -Path $stage | Out-Null
try {
  foreach ($item in @("lib", "package.json", "cordis.patch.yml", "install.ps1", "README.md", "LICENSE", "CHANGELOG.md")) {
    $src = Join-Path $root $item
    if (-not (Test-Path $src)) { throw "missing release file: $item" }
    Copy-Item -Recurse -Force $src (Join-Path $stage $item)
  }

  # ---- zip ----------------------------------------------------------------------
  $releaseDir = Join-Path $root "release"
  New-Item -ItemType Directory -Force -Path $releaseDir | Out-Null
  $zipName = "dsh-client-ui-theme-manager-$version.zip"
  $zipPath = Join-Path $releaseDir $zipName
  if (Test-Path $zipPath) { Remove-Item -Force $zipPath }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [System.IO.Compression.ZipFile]::CreateFromDirectory($stage, $zipPath)
  Write-Host "[ok] created $zipPath"

  # ---- checksum -----------------------------------------------------------------
  $hash = (Get-FileHash -Algorithm SHA256 $zipPath).Hash
  $sumsPath = Join-Path $releaseDir "SHA256SUMS.txt"
  "$hash  $zipName" | Set-Content -Encoding ASCII -NoNewline -LiteralPath $sumsPath
  Write-Host "[ok] sha256 = $hash"
  Write-Host ""
  Write-Host "Release artifacts:"
  Write-Host "  $zipPath"
  Write-Host "  $sumsPath"
  Write-Host ""
  Write-Host "Next: upload these to the GitHub Release page (see docs/PUBLISH-GUIDE.md)."
} finally {
  if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
}
