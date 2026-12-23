param(
  [switch]$Restore
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$officialTarget = Join-Path $env:USERPROFILE '.local\share\ego\ego-skills'
$officialSkill = Join-Path $officialTarget 'SKILL.md'
$stateFile = Join-Path $env:USERPROFILE '.config\ego-lite-decision\skill-routing.json'
$overlayMarker = '<!-- EGO-LITE-DECISION ROUTING START -->'
$officialSkillPaths = @('.agents\skills\ego-browser', '.config\opencode\skills\ego-browser', '.claude\skills\ego-browser')

if (-not (Test-Path -LiteralPath $officialSkill)) {
  throw "Official Ego skill not found: $officialSkill"
}

function Get-LinkTarget([System.IO.FileSystemInfo]$Item) {
  if (-not $Item.LinkType) { return $null }
  $target = if ($Item.Target -is [array]) { $Item.Target[0] } else { $Item.Target }
  if (-not $target) { return $null }
  return [System.IO.Path]::GetFullPath($target)
}

function Repair-OfficialBrowserSkillPath([string]$RelativePath) {
  $full = Join-Path $env:USERPROFILE $RelativePath
  $item = Get-Item -LiteralPath $full -Force -ErrorAction SilentlyContinue
  if (-not $item) {
    Write-Output "Official browser skill path not present; skipped: $full"
    return
  }
  $target = Get-LinkTarget $item
  if ($target -and ($target -ieq [System.IO.Path]::GetFullPath($officialTarget))) { return }
  if ($item.LinkType) {
    cmd /c rmdir "$full" | Out-Null
  } elseif ($item.PSIsContainer) {
    $skillFile = Join-Path $full 'SKILL.md'
    $isOverlay = $false
    if (Test-Path -LiteralPath $skillFile) {
      $text = Get-Content -LiteralPath $skillFile -Raw -Encoding UTF8
      $isOverlay = $text.Contains($overlayMarker)
    }
    if ($isOverlay) {
      Remove-Item -LiteralPath $full -Recurse -Force
    } else {
      Write-Output "Leaving existing non-overlay browser skill unchanged: $full"
      return
    }
  } else {
    throw "Unexpected file at browser skill path: $full"
  }
  $parent = Split-Path -Parent $full
  if (-not (Test-Path -LiteralPath $parent)) { return }
  New-Item -ItemType Junction -Path $full -Target $officialTarget | Out-Null
  Write-Output "Restored official ego-browser skill junction: $full"
}

# The official ego-browser skill is maintained by the Ego team. Only repair
# legacy overlay copies back into junctions; never edit the official skill.
foreach ($relative in $officialSkillPaths) {
  Repair-OfficialBrowserSkillPath $relative
}

if (Test-Path -LiteralPath $stateFile) {
  Remove-Item -LiteralPath $stateFile -Force -ErrorAction SilentlyContinue
}

if ($Restore) {
  Remove-Item -LiteralPath $stateFile -Force -ErrorAction SilentlyContinue
  Write-Output 'Restored official ego-browser skill paths; official skill files were not modified.'
  exit 0
}

$sharedSkillDir = Join-Path $env:USERPROFILE '.agents\skills\ego-decision'
New-Item -ItemType Directory -Path $sharedSkillDir -Force | Out-Null
Copy-Item (Join-Path $root 'SKILL.md') (Join-Path $sharedSkillDir 'SKILL.md') -Force
New-Item -ItemType Directory -Path (Join-Path $sharedSkillDir 'references') -Force | Out-Null
Copy-Item (Join-Path $root 'references\*') (Join-Path $sharedSkillDir 'references') -Force
New-Item -ItemType Directory -Path (Join-Path $sharedSkillDir 'agents') -Force | Out-Null
Copy-Item (Join-Path $root 'agents\openai.yaml') (Join-Path $sharedSkillDir 'agents') -Force

foreach ($relative in @('.config\opencode\skills\ego-decision', '.claude\skills\ego-decision', '.codex\skills\ego-decision')) {
  $link = Join-Path $env:USERPROFILE $relative
  $parent = Split-Path -Parent $link
  if (-not (Test-Path -LiteralPath $parent)) { continue }
  $item = Get-Item -LiteralPath $link -Force -ErrorAction SilentlyContinue
  if ($item) {
    $target = Get-LinkTarget $item
    if ($target -and ($target -ieq [System.IO.Path]::GetFullPath($sharedSkillDir))) { continue }
    if ($item.LinkType) {
      cmd /c rmdir "$link" | Out-Null
    } else {
      throw "Existing ego-decision path is not a junction: $link"
    }
  }
  New-Item -ItemType Junction -Path $link -Target $sharedSkillDir | Out-Null
}

$binDir = Join-Path $env:USERPROFILE '.local\bin'
New-Item -ItemType Directory -Path $binDir -Force | Out-Null
$launcher = Join-Path $binDir 'ego-goal.cmd'
$cli = Join-Path $root 'bin\ego-goal.mjs'
$cmd = "@echo off`r`nnode `"$cli`" %*`r`n"
[System.IO.File]::WriteAllText($launcher, $cmd, [System.Text.Encoding]::ASCII)
Write-Output "Installed ego-decision skill. Launcher: $launcher"
