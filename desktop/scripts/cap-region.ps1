param(
  [int]$X = 1100,
  [int]$Y = 630,
  [int]$W = 436,
  [int]$H = 200,
  [string]$Out = "C:\Users\lenovo\AppData\Local\hermes\cache\scratch\region.png"
)
Add-Type -AssemblyName System.Drawing
$bmp = New-Object System.Drawing.Bitmap $W, $H
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.CopyFromScreen($X, $Y, 0, 0, (New-Object System.Drawing.Size $W, $H))
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Write-Output "saved $Out ($W x $H at $X,$Y)"
