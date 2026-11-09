param([string]$TitleMatch = "Chronos alert")
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class EnumW {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  public struct RECT { public int Left, Top, Right, Bottom; }
}
"@
$cb = [EnumW+EnumProc]{
  param($h, $l)
  $sb = New-Object System.Text.StringBuilder 512
  [void][EnumW]::GetWindowText($h, $sb, 512)
  $t = $sb.ToString()
  if ($t -like "*$TitleMatch*") {
    $r = New-Object EnumW+RECT
    [void][EnumW]::GetWindowRect($h, [ref]$r)
    $ex = [EnumW]::GetWindowLong($h, -20)
    Write-Output ("hwnd=$h title='$t' visible=" + [EnumW]::IsWindowVisible($h) +
      " rect=$($r.Left),$($r.Top),$($r.Right),$($r.Bottom)" +
      " topmost=" + (($ex -band 0x8) -ne 0) +
      " toolwindow=" + (($ex -band 0x80) -ne 0))
  }
  return $true
}
[void][EnumW]::EnumWindows($cb, [IntPtr]::Zero)
