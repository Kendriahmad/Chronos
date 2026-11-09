param([string]$Title = "Chronos")
# Hide the main window the same way the X button does (WM_CLOSE), which is the
# path users actually take. Prints the hwnd it posted to.
Add-Type @"
using System;
using System.Text;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public class WinHide {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);
  public static List<IntPtr> Find(string title) {
    var found = new List<IntPtr>();
    EnumWindows((h, l) => {
      var sb = new StringBuilder(512); GetWindowText(h, sb, 512);
      var cn = new StringBuilder(128); GetClassName(h, cn, 128);
      if (sb.ToString() == title && cn.ToString() == "Tauri Window" && IsWindowVisible(h)) found.Add(h);
      return true;
    }, IntPtr.Zero);
    return found;
  }
}
"@
[void][WinHide]::SetProcessDPIAware()
$hs = [WinHide]::Find($Title)
if ($hs.Count -eq 0) { Write-Output "no visible '$Title' Tauri window"; exit 1 }
foreach ($h in $hs) {
  [void][WinHide]::PostMessage($h, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero)  # WM_CLOSE
  Write-Output "WM_CLOSE -> hwnd=$h"
}
Start-Sleep -Milliseconds 400
foreach ($h in $hs) { Write-Output "hwnd=$h visibleAfter=" + [WinHide]::IsWindowVisible($h) }
