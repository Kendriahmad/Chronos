param(
  [string]$TitleMatch = "Chronos alert",
  [string]$Out = "C:\Users\lenovo\AppData\Local\hermes\cache\scratch\overlay.png"
)
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class WinEnum {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint flags);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  public struct RECT { public int Left, Top, Right, Bottom; }
}
"@
$target = $null
$found = @()
$cb = [WinEnum+EnumProc]{
  param($h, $l)
  $sb = New-Object System.Text.StringBuilder 512
  [void][WinEnum]::GetWindowText($h, $sb, 512)
  $t = $sb.ToString()
  if ($t -like "*$TitleMatch*") {
    $script:found += [pscustomobject]@{ Handle = $h; Title = $t; Visible = [WinEnum]::IsWindowVisible($h) }
  }
  return $true
}
[void][WinEnum]::EnumWindows($cb, [IntPtr]::Zero)
if (-not $found.Count) { Write-Output "NOT_FOUND"; exit 1 }
foreach ($f in $found) { Write-Output ("WINDOW title='" + $f.Title + "' visible=" + $f.Visible) }
$target = ($found | Where-Object { $_.Visible } | Select-Object -First 1)
if (-not $target) { $target = $found[0] }
$r = New-Object WinEnum+RECT
[void][WinEnum]::GetWindowRect($target.Handle, [ref]$r)
$w = $r.Right - $r.Left; $h2 = $r.Bottom - $r.Top
if ($w -le 0 -or $h2 -le 0) { Write-Output "BAD_RECT"; exit 1 }
$bmp = New-Object System.Drawing.Bitmap $w, $h2
$g = [System.Drawing.Graphics]::FromImage($bmp)
$hdc = $g.GetHdc()
[void][WinEnum]::PrintWindow($target.Handle, $hdc, 2)
$g.ReleaseHdc($hdc)
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Write-Output ("CAPTURED {0}x{1} at {2},{3} -> {4}" -f $w, $h2, $r.Left, $r.Top, $Out)
