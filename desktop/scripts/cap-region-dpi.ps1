param(
  [int]$X = 0,
  [int]$Y = 0,
  [int]$W = 600,
  [int]$H = 300,
  [string]$Out = "C:\Users\lenovo\AppData\Local\hermes\cache\scratch\region-dpi.png"
)
# DPI-aware: without this the process is virtualized at 125% and every
# coordinate we pass gets scaled, so captures land on the wrong part of the
# screen (this is what made the overlay look "invisible").
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class DpiHelper {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
"@
[void][DpiHelper]::SetProcessDPIAware()

Add-Type -AssemblyName System.Drawing
$bmp = New-Object System.Drawing.Bitmap $W, $H
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.CopyFromScreen($X, $Y, 0, 0, (New-Object System.Drawing.Size $W, $H))
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Write-Output "saved $Out ($W x $H at physical $X,$Y)"
