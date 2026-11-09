param(
  [Parameter(Mandatory=$true)][string]$A,
  [Parameter(Mandatory=$true)][string]$B
)
Add-Type -AssemblyName System.Drawing
$ba = New-Object System.Drawing.Bitmap $A
$bb = New-Object System.Drawing.Bitmap $B
if ($ba.Width -ne $bb.Width -or $ba.Height -ne $bb.Height) {
  Write-Output "SIZE MISMATCH $($ba.Width)x$($ba.Height) vs $($bb.Width)x$($bb.Height)"
  exit 1
}
$diff = 0
$firstX = -1; $firstY = -1
$sumA = 0; $sumB = 0
for ($y = 0; $y -lt $ba.Height; $y += 2) {
  for ($x = 0; $x -lt $ba.Width; $x += 2) {
    $pa = $ba.GetPixel($x, $y)
    $pb = $bb.GetPixel($x, $y)
    $d = [math]::Abs($pa.R - $pb.R) + [math]::Abs($pa.G - $pb.G) + [math]::Abs($pa.B - $pb.B)
    $sumA += ($pa.R + $pa.G + $pa.B) / 3
    $sumB += ($pb.R + $pb.G + $pb.B) / 3
    if ($d -gt 24) {
      $diff++
      if ($firstX -lt 0) { $firstX = $x; $firstY = $y }
    }
  }
}
$sampled = [math]::Ceiling($ba.Width / 2) * [math]::Ceiling($ba.Height / 2)
Write-Output ("sampled=$sampled changed=$diff pct=" + [math]::Round(100 * $diff / $sampled, 2) +
  " meanA=" + [math]::Round($sumA / $sampled, 1) + " meanB=" + [math]::Round($sumB / $sampled, 1) +
  " firstDiffAt=$firstX,$firstY")
$ba.Dispose(); $bb.Dispose()
