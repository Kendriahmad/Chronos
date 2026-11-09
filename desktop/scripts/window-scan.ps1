param([string]$TitleMatch = "Chronos")
# Output written from inside the EnumWindows delegate is discarded by PowerShell,
# so collect into a managed list and print after enumeration returns.
Add-Type @"
using System;
using System.Text;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public class WinScan {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  public struct RECT { public int Left, Top, Right, Bottom; }
  public static List<string> Scan(string match) {
    var found = new List<string>();
    EnumWindows((h, l) => {
      var sb = new StringBuilder(512);
      GetWindowText(h, sb, 512);
      string t = sb.ToString();
      if (t.Contains(match)) {
        RECT r; GetWindowRect(h, out r);
        int ex = GetWindowLong(h, -20);
        found.Add("hwnd=" + h + " title='" + t + "' visible=" + IsWindowVisible(h)
          + " physicalRect=" + r.Left + "," + r.Top + "," + r.Right + "," + r.Bottom
          + " size=" + (r.Right - r.Left) + "x" + (r.Bottom - r.Top)
          + " topmost=" + ((ex & 0x8) != 0)
          + " layered=" + ((ex & 0x80000) != 0)
          + " toolwindow=" + ((ex & 0x80) != 0));
      }
      return true;
    }, IntPtr.Zero);
    return found;
  }
}
"@
[void][WinScan]::SetProcessDPIAware()
$rows = [WinScan]::Scan($TitleMatch)
if ($rows.Count -eq 0) { Write-Output "no window matching '$TitleMatch'" }
foreach ($r in $rows) { Write-Output $r }
