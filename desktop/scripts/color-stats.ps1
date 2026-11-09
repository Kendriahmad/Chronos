param([Parameter(Mandatory=$true)][string]$Path)
Add-Type -AssemblyName System.Drawing
$b = New-Object System.Drawing.Bitmap $Path
$gold = 0; $light = 0; $dark = 0; $other = 0
$minX = 99999; $minY = 99999; $maxX = -1; $maxY = -1
for ($y = 0; $y -lt $b.Height; $y++) {
  for ($x = 0; $x -lt $b.Width; $x++) {
    $p = $b.GetPixel($x, $y)
    # gold-ish: warm, bright, R>G>B
    if ($p.R -gt 120 -and $p.G -gt 80 -and $p.B -lt 140 -and ($p.R - $p.B) -gt 40) {
      $gold++
      if ($x -lt $minX) { $minX = $x }; if ($x -gt $maxX) { $maxX = $x }
      if ($y -lt $minY) { $minY = $y }; if ($y -gt $maxY) { $maxY = $y }
    }
    elseif (($p.R + $p.G + $p.B) / 3 -gt 90) { $light++ }
    elseif (($p.R + $p.G + $p.B) / 3 -gt 6) { $dark++ }
    else { $other++ }
  }
}
Write-Output "size=$($b.Width)x$($b.Height) gold=$gold light=$light dark=$dark black=$other"
if ($gold -gt 0) { Write-Output "goldBBox=$minX,$minY..$maxX,$maxY" }
$b.Dispose()
