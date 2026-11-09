param([string]$TitleMatch = "Chronos")
Add-Type @"
using System;
using System.Text;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public class WinScan2 {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  public struct RECT { public int Left, Top, Right, Bottom; }
  public static List<string> Scan(string match) {
    var found = new List<string>();
    EnumWindows((h, l) => {
      var sb = new StringBuilder(512);
      GetWindowText(h, sb, 512);
      string t = sb.ToString();
      var cn = new StringBuilder(256);
      GetClassName(h, cn, 256);
      if (t.Contains(match)) {
        RECT r; GetWindowRect(h, out r);
        int ex = GetWindowLong(h, -20);
        uint pid; GetWindowThreadProcessId(h, out pid);
        found.Add("hwnd=" + h + " class='" + cn + "' pid=" + pid + " title='" + t + "'"
          + " visible=" + IsWindowVisible(h)
          + " rect=" + r.Left + "," + r.Top + "," + r.Right + "," + r.Bottom
          + " size=" + (r.Right - r.Left) + "x" + (r.Bottom - r.Top)
          + " topmost=" + ((ex & 0x8) != 0)
          + " owner=" + GetWindow(h, 4));
      }
      return true;
    }, IntPtr.Zero);
    return found;
  }
}
"@
[void][WinScan2]::SetProcessDPIAware()
$rows = [WinScan2]::Scan($TitleMatch)
if ($rows.Count -eq 0) { Write-Output "no window matching '$TitleMatch'" }
foreach ($r in $rows) { Write-Output $r }
