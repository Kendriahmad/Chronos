# Chronos local launcher - serves the app over http://localhost so Windows
# Action Center notifications are allowed (file:// is a null origin and Edge
# blocks notifications there). Pure PowerShell / .NET: no Python required.
#
# Usage:  powershell -NoProfile -ExecutionPolicy Bypass -File run-chronos.ps1
#         powershell ... -File run-chronos.ps1 -Port 54322 -NoBrowser

param(
    [int]$Port = 54321,
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$host.UI.RawUI.WindowTitle = "Chronos Server - http://localhost:$Port"

$mime = @{
    ".html" = "text/html; charset=utf-8"
    ".htm"  = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".png"  = "image/png"
    ".jpg"  = "image/jpeg"
    ".jpeg" = "image/jpeg"
    ".gif"  = "image/gif"
    ".svg"  = "image/svg+xml"
    ".ico"  = "image/x-icon"
    ".mp3"  = "audio/mpeg"
    ".wav"  = "audio/wav"
    ".ogg"  = "audio/ogg"
    ".txt"  = "text/plain; charset=utf-8"
}

function Find-FreePort([int]$start) {
    for ($p = $start; $p -lt ($start + 25); $p++) {
        $ok = $true
        try {
            $probe = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $p)
            $probe.Start()
            $probe.Stop()
        } catch { $ok = $false }
        if ($ok) { return $p }
    }
    throw "No free port found near $start"
}

$Port = Find-FreePort $Port
$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
$listener.Start()

Write-Host "=========================================================" -ForegroundColor DarkYellow
Write-Host "  CHRONOS  -  local server" -ForegroundColor Yellow
Write-Host "=========================================================" -ForegroundColor DarkYellow
Write-Host ("  Serving   : " + $root)
Write-Host ("  URL       : http://localhost:" + $Port + "/Chronos.html")
Write-Host "  Notifications: Windows Action Center enabled (http origin)"
Write-Host "  Stop      : close this window or press Ctrl+C"
Write-Host ""

if (-not $NoBrowser) {
    $url = "http://localhost:$Port/Chronos.html"
    $browsers = @(
        "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
        "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
        "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
        "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe"
    )
    $launched = $false
    foreach ($b in $browsers) {
        if (Test-Path $b) {
            Start-Process -FilePath $b -ArgumentList "--app=$url"
            Write-Host "  Launched  : app window via $b" -ForegroundColor Green
            $launched = $true
            break
        }
    }
    if (-not $launched) {
        Write-Host "  Edge/Chrome not found - opening the default browser instead." -ForegroundColor Yellow
        Start-Process $url
    }
}

function Send-Response($stream, [int]$code, [string]$type, [byte[]]$body, [bool]$headOnly) {
    $reason = if ($code -eq 200) { "OK" } elseif ($code -eq 404) { "Not Found" } else { "Error" }
    $header = "HTTP/1.1 $code $reason`r`n" +
              "Content-Type: $type`r`n" +
              "Content-Length: " + $body.Length + "`r`n" +
              "Cache-Control: no-cache, no-store, must-revalidate`r`n" +
              "Connection: close`r`n`r`n"
    $hb = [System.Text.Encoding]::ASCII.GetBytes($header)
    $stream.Write($hb, 0, $hb.Length)
    if (-not $headOnly -and $body.Length -gt 0) { $stream.Write($body, 0, $body.Length) }
    $stream.Flush()
}

while ($listener.Server.IsBound) {
    $client = $null
    try {
        $client = $listener.AcceptTcpClient()
        $client.ReceiveTimeout = 5000
        $stream = $client.GetStream()
        $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII)

        $requestLine = $reader.ReadLine()
        if ([string]::IsNullOrWhiteSpace($requestLine)) { $client.Close(); continue }
        while ($true) {
            $line = $reader.ReadLine()
            if ([string]::IsNullOrEmpty($line)) { break }
        }

        $parts = $requestLine -split ' '
        $method = $parts[0]
        $rawPath = if ($parts.Length -gt 1) { $parts[1] } else { "/" }
        $headOnly = ($method -eq "HEAD")

        $path = $rawPath.Split('?')[0]
        $path = [System.Uri]::UnescapeDataString($path)
        if ($path -eq "/" -or $path -eq "") { $path = "/Chronos.html" }

        $rel = $path.TrimStart('/').Replace('/', '\')
        $full = [System.IO.Path]::GetFullPath((Join-Path $root $rel))
        $rootFull = [System.IO.Path]::GetFullPath($root)

        if (-not $full.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $full -PathType Leaf)) {
            $body = [System.Text.Encoding]::UTF8.GetBytes("404 - not found: $path")
            Send-Response $stream 404 "text/plain; charset=utf-8" $body $headOnly
        } else {
            $ext = [System.IO.Path]::GetExtension($full).ToLower()
            $type = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { "application/octet-stream" }
            $body = [System.IO.File]::ReadAllBytes($full)
            Send-Response $stream 200 $type $body $headOnly
        }
        $stream.Close()
    } catch {
        Write-Host ("  [warn] " + $_.Exception.Message) -ForegroundColor DarkYellow
    } finally {
        if ($client) { try { $client.Close() } catch {} }
    }
}
