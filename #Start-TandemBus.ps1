# Start-TandemBus.ps1
# Simple multi-agent coordination bus (TCP) for local / tunnel use

param(
    [Parameter(Mandatory = $true)]
    [string]$RoomId,

    [Parameter(Mandatory = $true)]
    [string]$AgentId,

    [Parameter(Mandatory = $true)]
    [int]$Port
)

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  TandemBus starting..." -ForegroundColor Cyan
Write-Host "  RoomId   : $RoomId" -ForegroundColor Green
Write-Host "  AgentId  : $AgentId" -ForegroundColor Green
Write-Host "  Port     : $Port" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Store connected clients
$clients = [System.Collections.ArrayList]::new()
$clientLock = [System.Threading.Mutex]::new($false)

function Broadcast-Message {
    param([string]$Message, [System.Net.Sockets.TcpClient]$Exclude = $null)

    $bytes = [System.Text.Encoding]::UTF8.GetBytes($Message + "`n")

    $clientLock.WaitOne() | Out-Null
    try {
        $toRemove = @()
        foreach ($c in $clients) {
            if ($c -eq $Exclude) { continue }
            try {
                if ($c.Connected) {
                    $stream = $c.GetStream()
                    $stream.Write($bytes, 0, $bytes.Length)
                    $stream.Flush()
                } else {
                    $toRemove += $c
                }
            } catch {
                $toRemove += $c
            }
        }
        foreach ($dead in $toRemove) {
            [void]$clients.Remove($dead)
            try { $dead.Close() } catch {}
        }
    } finally {
        $clientLock.ReleaseMutex()
    }
}

try {
    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, $Port)
    $listener.Start()
    Write-Host "[+] Listening on 0.0.0.0:$Port  (Room: $RoomId | Agent: $AgentId)" -ForegroundColor Yellow
    Write-Host "[+] Waiting for connections... (Ctrl+C to stop)" -ForegroundColor Yellow
    Write-Host ""

    # Announce our presence
    $announce = "[BUS] Agent $AgentId joined room $RoomId on port $Port"
    Write-Host $announce -ForegroundColor Magenta

    while ($true) {
        $client = $listener.AcceptTcpClient()
        $remote = $client.Client.RemoteEndPoint.ToString()
        Write-Host "[+] Client connected from $remote" -ForegroundColor Green

        $clientLock.WaitOne() | Out-Null
        [void]$clients.Add($client)
        $clientLock.ReleaseMutex()

        # Handle this client in a background job-like fashion (simple loop)
        $null = [System.Threading.Thread]::new({
            param($cli, $room, $agent)

            $stream = $cli.GetStream()
            $reader = [System.IO.StreamReader]::new($stream)
            $buffer = New-Object System.Text.StringBuilder

            try {
                # Send welcome
                $welcome = "[BUS] Welcome. You are connected to Room '$room' via Agent '$agent'`n"
                $welcomeBytes = [System.Text.Encoding]::UTF8.GetBytes($welcome)
                $stream.Write($welcomeBytes, 0, $welcomeBytes.Length)

                while ($cli.Connected) {
                    if ($stream.DataAvailable) {
                        $char = $reader.Read()
                        if ($char -eq -1) { break }

                        if ($char -eq 10) {  # newline
                            $msg = $buffer.ToString().Trim()
                            $buffer.Clear() | Out-Null

                            if ($msg) {
                                $fullMsg = "[$agent|$room] $msg"
                                Write-Host $fullMsg -ForegroundColor White
                                Broadcast-Message -Message $fullMsg -Exclude $cli
                            }
                        } else {
                            [void]$buffer.Append([char]$char)
                        }
                    } else {
                        Start-Sleep -Milliseconds 50
                    }
                }
            } catch {
                # Client disconnected
            } finally {
                Write-Host "[-] Client disconnected" -ForegroundColor DarkYellow
                $clientLock.WaitOne() | Out-Null
                [void]$clients.Remove($cli)
                $clientLock.ReleaseMutex()
                try { $cli.Close() } catch {}
            }
        }.GetNewClosure()).Start($client, $RoomId, $AgentId)
    }
}
catch {
    Write-Host "[!] Error: $_" -ForegroundColor Red
}
finally {
    if ($listener) {
        $listener.Stop()
        Write-Host "[*] Listener stopped." -ForegroundColor Cyan
    }
}