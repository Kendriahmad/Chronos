Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class EnumP {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  public struct RECT { public int Left, Top, Right, Bottom; }
}
"@
$pids = (Get-Process chronos -ErrorAction SilentlyContinue).Id
Write-Output ("chronos pids: " + ($pids -join ","))
if (-not $pids) { exit 0 }
$cb = [EnumP+EnumProc]{
  param($h, $l)
  $wpid = 0
  [void][EnumP]::GetWindowThreadProcessId($h, [ref]$wpid)
  if ($pids -contains $wpid) {
    $sb = New-Object System.Text.StringBuilder 512
    [void][EnumP]::GetWindowText($h, $sb, 512)
    $r = New-Object EnumP+RECT
    [void][EnumP]::GetWindowRect($h, [ref]$r)
    $w = $r.Right - $r.Left; $ht = $r.Bottom - $r.Top
    Write-Output ("hwnd=$h title='$($sb.ToString())' visible=" + [EnumP]::IsWindowVisible($h) + " size=${w}x${ht} at $($r.Left),$($r.Top)")
  }
  return $true
}
[void][EnumP]::EnumWindows($cb, [IntPtr]::Zero)
