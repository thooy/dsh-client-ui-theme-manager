# ============================================================================
#  DSH-Dream-Skin Web Plugin installer (dsh-client-ui-theme-manager)
#
#  Installs the theme-manager client plugin into a dsh web profile and
#  registers its loader entry in <profile>/cordis.patch.yml.
#
#  Idempotent: safe to re-run. Use -Uninstall to remove the feature.
#  All written files are UTF-8 WITHOUT BOM (a BOM in a profile JSON/YAML
#  file breaks dsh boot with "Unexpected token '\uFEFF' ... not valid JSON").
#
#  Usage:
#    powershell -ExecutionPolicy RemoteSigned -File .\install.ps1
#    powershell -ExecutionPolicy RemoteSigned -File .\install.ps1 -Uninstall
#    powershell -ExecutionPolicy RemoteSigned -File .\install.ps1 -Profile web
# ============================================================================
param(
    [string]$Source = (Split-Path -Parent $MyInvocation.MyCommand.Path),
    [string]$Profile = "web",
    [string]$DshHome = (Join-Path $env:USERPROFILE ".dsh"),
    [switch]$Uninstall
)

$ErrorActionPreference = "Stop"

$pkgName   = "dsh-client-ui-theme-manager"
$profileDir = Join-Path $DshHome (Join-Path "profiles" $Profile)
$pkgDir     = Join-Path $profileDir (Join-Path "node_modules" $pkgName)
$patchPath  = Join-Path $profileDir "cordis.patch.yml"

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Write-Utf8NoBom {
    param([string]$Path, [string]$Content)
    [System.IO.File]::WriteAllText($Path, $Content, $utf8NoBom)
}

# The loader entry block (ASCII comments so this script survives Windows
# PowerShell 5.1, which misreads BOM-less UTF-8 scripts as ANSI).
$entryBlock = @"
# Dream Skin theme manager: Settings -> Dream Skin (client plugin entry row).
# Maintained by dsh-client-ui-theme-manager/install.ps1; remove this block to uninstall.
- insert:
    - id: ui-theme-manager
      name: '$pkgName'
"@

if (-not (Test-Path $patchPath)) {
    Write-Error "Profile patch not found: $patchPath (is profile '$Profile' initialized?)"
}
$lines  = [System.IO.File]::ReadAllLines($patchPath)
$joined = [string]::Join("`n", $lines)

# ---- uninstall -------------------------------------------------------------
if ($Uninstall) {
    # Locate the "- insert:" block whose following lines name our package.
    $idx = -1
    for ($i = 0; $i -lt $lines.Length; $i++) {
        if ($lines[$i].Trim() -eq "- insert:") {
            for ($j = $i + 1; $j -lt $lines.Length -and $j -le $i + 3; $j++) {
                if ($lines[$j] -like "*$pkgName*") { $idx = $i; break }
            }
        }
        if ($idx -ge 0) { break }
    }
    if ($idx -ge 0) {
        # Walk back over the blank/comment header lines that belong to the block.
        $start = $idx
        while ($start -gt 0 -and ($lines[$start - 1].Trim() -eq "" -or $lines[$start - 1].TrimStart().StartsWith("#"))) { $start-- }
        $end = $idx + 3
        if ($end -gt $lines.Length) { $end = $lines.Length }
        $keep = for ($i = 0; $i -lt $lines.Length; $i++) {
            if ($i -ge $start -and $i -lt $end) { continue }
            $lines[$i]
        }
        $text = ([string]::Join("`n", $keep)).TrimEnd() + "`n"
        Write-Utf8NoBom $patchPath $text
        Write-Host "[ok] removed plugin entry from $patchPath"
    } else {
        Write-Host "[skip] plugin entry not present in $patchPath"
    }
    if (Test-Path $pkgDir) {
        Remove-Item -Recurse -Force $pkgDir
        Write-Host "[ok] removed $pkgDir"
    } else {
        Write-Host "[skip] package dir not present"
    }
    # 移除首帧引导样式（如已注入）
    $foundDist = Find-DshDistIndex
    if ($foundDist) {
        $html = [System.IO.File]::ReadAllText($foundDist)
        if ($html -match 'ds-dream-skin-boot') {
            $html = [regex]::Replace($html, '(?s)\s*<style id="ds-dream-skin-boot">.*?</style>', '')
            Write-Utf8NoBom $foundDist $html
            Write-Host "[ok] removed first-frame bootstrap style from $foundDist"
        } else {
            Write-Host "[skip] first-frame bootstrap style not present in $foundDist"
        }
    }
    Write-Host "Done. Restart dsh web, then hard-refresh the browser (Ctrl+F5)."
    exit 0
}

# Locate the dsh frontend dist/index.html (for the first-frame bootstrap)
function Find-DshDistIndex {
    $roots = @()
    if ($env:LOCALAPPDATA) { $roots += (Join-Path $env:LOCALAPPDATA 'npm-cache\_npx') }
    if ($env:APPDATA)     { $roots += (Join-Path $env:APPDATA 'npm-cache\_npx') }
    foreach ($r in $roots) {
        if (Test-Path $r) {
            $cand = Get-ChildItem $r -Recurse -Filter 'index.html' -ErrorAction SilentlyContinue |
                Where-Object { $_.FullName -match 'dsh-web-frontend[\\/]dist[\\/]index\.html$' } |
                Select-Object -First 1
            if ($cand) { return $cand.FullName }
        }
    }
    return ''
}

# First-frame bootstrap: inject a minimal DARK fallback style into dist/index.html
# so the page never shows the official light palette before the plugin JS runs
# (0-8ms). No !important, token-compatible: html background falls back dark, the
# boot card reads --dsw-alias-bg-base (dark fallback). The plugin takes over with
# inline styles at +8ms. Re-run install.ps1 after a dsh upgrade.
function Invoke-BootstrapInject {
    $distIndex = Find-DshDistIndex
    if (-not $distIndex) {
        Write-Host "[warn] dsh frontend dist/index.html not found; skipped first-frame bootstrap (plugin still works)"
        return
    }
    $html = [System.IO.File]::ReadAllText($distIndex)
    if ($html -match 'ds-dream-skin-boot') {
        Write-Host "[skip] first-frame bootstrap style already present in $distIndex"
        return
    }
    $boot = '<style id="ds-dream-skin-boot">' + "`n" + 'html{background-color:#0d1420}._boot_9gj4p_6{background:var(--dsw-alias-bg-base,#0d1420)}' + "`n" + '</style>' + "`n"
    if ($html -match '</head>') {
        $html = $html -replace '</head>', ($boot + '</head>')
        Write-Utf8NoBom $distIndex $html
        Write-Host "[ok] injected first-frame bootstrap style into $distIndex"
    } else {
        Write-Host "[warn] index.html has no </head>; skipped injection"
    }
}

# ---- install ---------------------------------------------------------------
if (-not (Test-Path $profileDir)) { Write-Error "Profile dir not found: $profileDir" }

New-Item -ItemType Directory -Force -Path (Split-Path -Parent $pkgDir) | Out-Null
if (Test-Path $pkgDir) { Remove-Item -Recurse -Force $pkgDir }
# Explicit file copies: Copy-Item's directory-copy semantics would flatten or
# nest 'lib' depending on whether the destination exists, so copy files one by one.
$libDest = Join-Path $pkgDir "lib"
New-Item -ItemType Directory -Force -Path $libDest | Out-Null
Copy-Item -Force (Join-Path $Source "lib\client.js") (Join-Path $libDest "client.js")
Copy-Item -Force (Join-Path $Source "lib\index.js")  (Join-Path $libDest "index.js")
Copy-Item -Force (Join-Path $Source "package.json")  (Join-Path $pkgDir "package.json")
Write-Host "[ok] copied plugin to $pkgDir"

if ($joined.Contains("name: '$pkgName'")) {
    Write-Host "[skip] plugin entry already registered in $patchPath"
} else {
    $content = ([string]::Join("`n", $lines)).TrimEnd() + "`n`n" + $entryBlock + "`n"
    Write-Utf8NoBom $patchPath $content
    Write-Host "[ok] registered plugin entry in $patchPath"
}

# First-frame bootstrap injection (kills the pre-JS official-light frame)
Write-Host "[info] bootstrap step..."
Invoke-BootstrapInject

Write-Host ""
Write-Host "Next steps:"
Write-Host "  1. Restart dsh web (stop and start the dsh process serving the GUI)."
Write-Host "  2. Hard-refresh the browser (Ctrl+F5)."
Write-Host "  3. Open Settings -> Dream Skin and pick a theme."
