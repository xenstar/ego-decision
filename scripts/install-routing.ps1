param(
  [switch]$Restore
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$officialTarget = Join-Path $env:USERPROFILE '.local\share\ego\ego-skills'
$officialSkill = Join-Path $officialTarget 'SKILL.md'
$stateDir = Join-Path $env:USERPROFILE '.config\ego-lite-decision'
$stateFile = Join-Path $stateDir 'skill-routing.json'
$startMarker = '<!-- EGO-LITE-DECISION ROUTING START -->'
$endMarker = '<!-- EGO-LITE-DECISION ROUTING END -->'
$block = $startMarker + "`n" + @'
## Decision-model routing (Ego Lite + Jev)

For multi-step browser goals where the outcome can be checked from the final URL or page state (search, click chains, pagination, navigation, simple form flows), use the `ego-goal` command instead of hand-writing a per-step `ego-browser nodejs` loop:

```powershell
ego-goal --goal "<goal>" --url "<start-url>" --until "<success-url-substring>" --steps 10
```

`ego-goal` runs the Jev 1.16 decision loop inside one Ego Lite process using the forked runtime. The agent sees only the final structured result. Use native `ego-browser` APIs for a single action, precise selectors, screenshots, files, downloads, network inspection, or bulk extraction. Read the `ego-decision` skill for details.
'@ + "`n" + $endMarker

function Get-RoutingText([string]$text) {
  if ($text -match [regex]::Escape($startMarker)) {
    $pattern = '(?s)' + [regex]::Escape($startMarker) + '.*?' + [regex]::Escape($endMarker)
    return [regex]::Replace($text, $pattern, $block)
  }
  $frontmatterEnd = $text.IndexOf("`n---", 4)
  if ($frontmatterEnd -lt 0) { throw 'Could not find YAML frontmatter end in ego-browser SKILL.md' }
  $insertAt = $text.IndexOf("`n", $frontmatterEnd + 4) + 1
  return $text.Substring(0, $insertAt) + "`n" + $block + "`n" + $text.Substring($insertAt)
}

$relPaths = @('.agents\skills\ego-browser', '.config\opencode\skills\ego-browser', '.claude\skills\ego-browser')
$state = @{ overlays = @() }
if (Test-Path $stateFile) {
  try { $state = Get-Content $stateFile -Raw | ConvertFrom-Json } catch {}
}

if ($Restore) {
  foreach ($rel in $relPaths) {
    $full = Join-Path $env:USERPROFILE $rel
    if (Test-Path $full) {
      $item = Get-Item $full
      if ($item.LinkType) { cmd /c rmdir "$full" | Out-Null }
      else { Remove-Item $full -Recurse -Force }
    }
    New-Item -ItemType Junction -Path $full -Target $officialTarget | Out-Null
  }
  Remove-Item $stateFile -Force -ErrorAction SilentlyContinue
  Write-Output 'Restored official ego-browser skill junctions; ego-decision left in place.'
  exit 0
}

if (-not (Test-Path $officialSkill)) { throw "Official Ego skill not found: $officialSkill" }
$officialText = Get-Content $officialSkill -Raw -Encoding UTF8
$routingText = Get-RoutingText $officialText

$overlays = @()
foreach ($rel in $relPaths) {
  $full = Join-Path $env:USERPROFILE $rel
  if (Test-Path $full) {
    $item = Get-Item $full
    if ($item.LinkType) {
      $target = if ($item.Target -is [array]) { $item.Target[0] } else { $item.Target }
      $overlays += @{ path = $full; target = $target }
      cmd /c rmdir "$full" | Out-Null
    } elseif (-not (Test-Path (Join-Path $full 'SKILL.md'))) {
      throw "Existing skill directory is not recognized: $full"
    }
  }
  New-Item -ItemType Directory -Path $full -Force | Out-Null
  Copy-Item (Join-Path $officialTarget '*') $full -Recurse -Force
  [System.IO.File]::WriteAllText((Join-Path $full 'SKILL.md'), $routingText, [System.Text.UTF8Encoding]::new($false))
}

New-Item -ItemType Directory -Path $stateDir -Force | Out-Null
@{ overlays = $overlays } | ConvertTo-Json -Depth 5 | Set-Content $stateFile -Encoding UTF8

$sharedSkillDir = Join-Path $env:USERPROFILE '.agents\skills\ego-decision'
New-Item -ItemType Directory -Path $sharedSkillDir -Force | Out-Null
Copy-Item (Join-Path $root 'SKILL.md') (Join-Path $sharedSkillDir 'SKILL.md') -Force
New-Item -ItemType Directory -Path (Join-Path $sharedSkillDir 'references') -Force | Out-Null
Copy-Item (Join-Path $root 'references\*') (Join-Path $sharedSkillDir 'references') -Force
foreach ($extra in @('.config\opencode\skills\ego-decision', '.claude\skills\ego-decision')) {
  $link = Join-Path $env:USERPROFILE $extra
  $parent = Split-Path -Parent $link
  if ((Test-Path $parent) -and -not (Test-Path $link)) {
    New-Item -ItemType Junction -Path $link -Target $sharedSkillDir | Out-Null
  }
}

$binDir = Join-Path $env:USERPROFILE '.local\bin'
New-Item -ItemType Directory -Path $binDir -Force | Out-Null
$launcher = Join-Path $binDir 'ego-goal.cmd'
$cli = Join-Path $root 'bin\ego-goal.mjs'
$cmd = "@echo off`r`nnode `"$cli`" %*`r`n"
[System.IO.File]::WriteAllText($launcher, $cmd, [System.Text.Encoding]::ASCII)
Write-Output "Routing installed. Launcher: $launcher"
