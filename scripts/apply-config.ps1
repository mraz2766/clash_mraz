[CmdletBinding()]
param(
  [string]$ConfigDir = (Join-Path $env:APPDATA 'io.github.clash-verge-rev.clash-verge-rev'),
  [switch]$NoRestart
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
$repoRoot = Split-Path -Parent $PSScriptRoot
$presetDir = Join-Path $repoRoot 'presets'

$requiredPresets = @('dns_config.yaml', 'Merge.yaml', 'Script.js', 'config.yaml')
foreach ($file in $requiredPresets) {
  $fullPath = Join-Path $presetDir $file
  if (-not (Test-Path -LiteralPath $fullPath -PathType Leaf)) {
    throw "Missing preset file: $fullPath"
  }
}

function Read-Utf8Lines {
  param([string]$Path)
  $text = [System.IO.File]::ReadAllText($Path, $utf8NoBom)
  if ([string]::IsNullOrEmpty($text)) {
    return @()
  }
  $normalized = $text -replace "`r`n", "`n" -replace "`r", "`n"
  $lines = [System.Collections.Generic.List[string]]::new()
  foreach ($line in ($normalized -split "`n")) {
    $lines.Add($line)
  }
  while ($lines.Count -gt 0 -and $lines[$lines.Count - 1] -eq '') {
    $lines.RemoveAt($lines.Count - 1)
  }
  return ,$lines.ToArray()
}

function Write-Utf8File {
  param(
    [string]$Path,
    [string[]]$Lines
  )
  $content = ($Lines -join "`r`n") + "`r`n"
  [System.IO.File]::WriteAllText($Path, $content, $utf8NoBom)
}

function Copy-Utf8File {
  param(
    [string]$Source,
    [string]$Destination
  )
  $content = [System.IO.File]::ReadAllText($Source, $utf8NoBom)
  [System.IO.File]::WriteAllText($Destination, $content, $utf8NoBom)
}

function Get-YamlBlockRange {
  param(
    [string[]]$Lines,
    [string]$Key
  )
  $pattern = "^$([regex]::Escape($Key)):(?:\s|$)"
  for ($i = 0; $i -lt $Lines.Count; $i++) {
    if ($Lines[$i] -match $pattern) {
      $end = $i
      for ($j = $i + 1; $j -lt $Lines.Count; $j++) {
        if ($Lines[$j] -match '^\s+\S') {
          $end = $j
          continue
        }
        if ($Lines[$j] -match '^\s*$') {
          # Include blank lines only if followed by another indented block line.
          $hasMoreIndented = $false
          for ($k = $j + 1; $k -lt $Lines.Count; $k++) {
            if ($Lines[$k] -match '^\s*$') { continue }
            if ($Lines[$k] -match '^\s+\S') { $hasMoreIndented = $true }
            break
          }
          if ($hasMoreIndented) {
            $end = $j
            continue
          }
        }
        break
      }
      return @{ Found = $true; Start = $i; End = $end }
    }
  }
  return @{ Found = $false; Start = -1; End = -1 }
}

function Set-YamlScalar {
  param(
    [System.Collections.Generic.List[string]]$Lines,
    [string]$Key,
    [string]$Value
  )
  $newLine = "${Key}: ${Value}"
  $range = Get-YamlBlockRange -Lines $Lines.ToArray() -Key $Key
  if ($range.Found) {
    $count = $range.End - $range.Start + 1
    $Lines.RemoveRange($range.Start, $count)
    $Lines.Insert($range.Start, $newLine)
  } else {
    $Lines.Add($newLine)
  }
}

function Set-YamlBlock {
  param(
    [System.Collections.Generic.List[string]]$Lines,
    [string]$Key,
    [string[]]$BlockLines
  )
  $range = Get-YamlBlockRange -Lines $Lines.ToArray() -Key $Key
  if ($range.Found) {
    $count = $range.End - $range.Start + 1
    $Lines.RemoveRange($range.Start, $count)
    $Lines.InsertRange($range.Start, [string[]]$BlockLines)
  } else {
    $Lines.AddRange([string[]]$BlockLines)
  }
}

function Get-ExistingTunEnable {
  param([string[]]$Lines)
  $range = Get-YamlBlockRange -Lines $Lines -Key 'tun'
  if (-not $range.Found) {
    return 'false'
  }
  for ($i = $range.Start + 1; $i -le $range.End; $i++) {
    if ($Lines[$i] -match '^\s+enable:\s*(true|false)\s*$') {
      return $Matches[1]
    }
  }
  return 'false'
}

# 1. Prepare target directories and backup existing configuration files
$profilesDir = Join-Path $ConfigDir 'profiles'
New-Item -ItemType Directory -Path $ConfigDir -Force | Out-Null
New-Item -ItemType Directory -Path $profilesDir -Force | Out-Null

$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDir = Join-Path $ConfigDir "preset-backup-$timestamp"
$backedUp = [System.Collections.Generic.List[string]]::new()

$backupTargets = @(
  @{ Src = (Join-Path $ConfigDir 'dns_config.yaml'); Rel = 'dns_config.yaml' },
  @{ Src = (Join-Path $ConfigDir 'config.yaml'); Rel = 'config.yaml' },
  @{ Src = (Join-Path $ConfigDir 'verge.yaml'); Rel = 'verge.yaml' },
  @{ Src = (Join-Path $profilesDir 'Merge.yaml'); Rel = 'profiles\Merge.yaml' },
  @{ Src = (Join-Path $profilesDir 'Script.js'); Rel = 'profiles\Script.js' }
)

foreach ($item in $backupTargets) {
  if (Test-Path -LiteralPath $item.Src -PathType Leaf) {
    $dest = Join-Path $backupDir $item.Rel
    New-Item -ItemType Directory -Path (Split-Path -Parent $dest) -Force | Out-Null
    Copy-Item -LiteralPath $item.Src -Destination $dest -Force
    $backedUp.Add($item.Rel)
  }
}

# 2. Apply DNS, Merge, and Script presets directly
Copy-Utf8File -Source (Join-Path $presetDir 'dns_config.yaml') -Destination (Join-Path $ConfigDir 'dns_config.yaml')
Copy-Utf8File -Source (Join-Path $presetDir 'Merge.yaml') -Destination (Join-Path $profilesDir 'Merge.yaml')
Copy-Utf8File -Source (Join-Path $presetDir 'Script.js') -Destination (Join-Path $profilesDir 'Script.js')

# 3. Create or merge config.yaml while preserving machine-specific keys
$configPath = Join-Path $ConfigDir 'config.yaml'
if (-not (Test-Path -LiteralPath $configPath -PathType Leaf)) {
  Copy-Utf8File -Source (Join-Path $presetDir 'config.yaml') -Destination $configPath
} else {
  $configLines = [System.Collections.Generic.List[string]]::new()
  foreach ($line in (Read-Utf8Lines -Path $configPath)) {
    $configLines.Add($line)
  }

  $tunEnable = Get-ExistingTunEnable -Lines $configLines.ToArray()
  Set-YamlScalar -Lines $configLines -Key 'ipv6' -Value 'false'
  Set-YamlScalar -Lines $configLines -Key 'mode' -Value 'rule'
  Set-YamlScalar -Lines $configLines -Key 'unified-delay' -Value 'true'

  $tunBlock = @(
    'tun:',
    "  enable: $tunEnable",
    '  stack: mixed',
    '  auto-route: true',
    '  strict-route: true',
    '  auto-detect-interface: true',
    '  dns-hijack:',
    '  - any:53',
    '  - tcp://any:53',
    '  route-exclude-address:',
    '  - 192.168.0.0/16',
    '  - 10.0.0.0/8',
    '  - 172.16.0.0/12'
  )
  Set-YamlBlock -Lines $configLines -Key 'tun' -BlockLines $tunBlock

  $tuicBlock = @(
    'x-verge-tuic-resolvers:',
    '  - https://223.5.5.5/resolve',
    '  - https://223.6.6.6/resolve'
  )
  Set-YamlBlock -Lines $configLines -Key 'x-verge-tuic-resolvers' -BlockLines $tuicBlock
  Set-YamlScalar -Lines $configLines -Key 'x-verge-browser-webrtc' -Value 'true'

  Write-Utf8File -Path $configPath -Lines $configLines.ToArray()
}

# 4. Create or merge verge.yaml while preserving user preferences
$vergePath = Join-Path $ConfigDir 'verge.yaml'
$vergeLines = [System.Collections.Generic.List[string]]::new()
if (Test-Path -LiteralPath $vergePath -PathType Leaf) {
  foreach ($line in (Read-Utf8Lines -Path $vergePath)) {
    $vergeLines.Add($line)
  }
} else {
  $vergeLines.Add('# Clash Verge Config')
  $vergeLines.Add('')
}

$vergeSettings = [ordered]@{
  'enable_dns_settings'      = 'true'
  'enable_tun_mode'          = 'true'
  'enable_system_proxy'      = 'false'
  'tun_auto_manage_sysproxy' = 'false'
  'tun_restore_sysproxy'     = 'false'
  'auto_close_connection'    = 'true'
  'enable_builtin_enhanced'  = 'true'
}
foreach ($kv in $vergeSettings.GetEnumerator()) {
  Set-YamlScalar -Lines $vergeLines -Key $kv.Key -Value $kv.Value
}
Write-Utf8File -Path $vergePath -Lines $vergeLines.ToArray()

# 5. Restart Clash Verge if running (unless -NoRestart is passed)
$restarted = $false
$restartNote = 'Skipped (-NoRestart).'
if (-not $NoRestart) {
  $clashExe = 'C:\Program Files\Clash\clash-verge.exe'
  $running = Get-Process -Name 'clash-verge' -ErrorAction SilentlyContinue
  if ($running) {
    $running | Stop-Process -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    if (Test-Path -LiteralPath $clashExe -PathType Leaf) {
      Start-Process -FilePath $clashExe
      $restarted = $true
      $restartNote = "Restarted $clashExe"
    } else {
      $restartNote = 'Stopped running Clash Verge; please relaunch Clash manually.'
    }
  } else {
    $restartNote = 'Clash Verge is not running; launch Clash to apply changes.'
  }
}

Write-Output "Applied Clash presets to: $ConfigDir"
if ($backedUp.Count -gt 0) {
  Write-Output "Backup saved to: $backupDir ($($backedUp -join ', '))"
} else {
  Write-Output 'Backup: no existing config files found (fresh install).'
}
Write-Output 'Updated files: dns_config.yaml, profiles\Merge.yaml, profiles\Script.js, config.yaml, verge.yaml'
Write-Output "Process status: $restartNote"
Write-Output 'Next step: ensure your subscription is imported/active, TUN service is installed, and select a node under the manual selector group.'
