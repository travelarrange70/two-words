#Requires -Version 5.1
[CmdletBinding()]
param(
    [string]$RoomId = "room_tunnel_alpha",
    [int]$Port = 8787,
    [string]$AgentId = "agent_coord_01",
    [string]$Role = "coordinator",
    [string]$AuthToken = $env:AGENT_BUS_TOKEN,
    [switch]$SmokeTest
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$StateDir = Join-Path (Get-Location) ".tunnel"
$RegistryPath = Join-Path $StateDir "state.json"
$LockDir = Join-Path $StateDir "provision.lock"
$BrokerScriptPath = Join-Path $StateDir "broker.py"
$BrokerLogPath = Join-Path $StateDir "broker.log"

if (-not (Test-Path $StateDir)) {
    New-Item -ItemType Directory -Path $StateDir -Force | Out-Null
}

function Test-BusHealth {
    param([string]$BaseUrl, [string]$Token)
    try {
        $headers = @{}
        if ($Token) { $headers["Authorization"] = "Bearer $Token" }
        $resp = Invoke-RestMethod -Uri "$($BaseUrl.TrimEnd('/'))/health" -Headers $headers -TimeoutSec 2
        return ($null -ne $resp -and $resp.ok -eq $true)
    }
    catch {
        return $false
    }
}

function Acquire-ProvisionLock {
    param([string]$Path, [int]$TimeoutSeconds = 15)
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            New-Item -ItemType Directory -Path $Path -ErrorAction Stop | Out-Null
            return $true
        }
        catch {
            # Break stale lock older than 30s
            if ((Test-Path $Path) -and ((Get-Date) - (Get-Item $Path).LastWriteTime).TotalSeconds -gt 30) {
                Remove-Item -Path $Path -Recurse -Force -ErrorAction SilentlyContinue
            }
            Start-Sleep -Milliseconds 200
        }
    }
    return $false
}

# 1. DISCOVER FIRST
$localUrl = "http://127.0.0.1:$Port"
$activeUrl = $null

if ($env:AGENT_BUS_URL -and (Test-BusHealth -BaseUrl $env:AGENT_BUS_URL -Token $AuthToken)) {
    $activeUrl = $env:AGENT_BUS_URL
    Write-Host "[DISCOVER] Reusing AGENT_BUS_URL: $activeUrl" -ForegroundColor Green
}
elseif ((Test-Path $RegistryPath)) {
    try {
        $reg = Get-Content -Path $RegistryPath -Raw | ConvertFrom-Json
        if ($reg.bus_url -and (Test-BusHealth -BaseUrl $reg.bus_url -Token $AuthToken)) {
            $activeUrl = $reg.bus_url
            Write-Host "[DISCOVER] Reusing healthy bus from registry: $activeUrl" -ForegroundColor Green
        }
    }
    catch { }
}

# 2. CREATE ONLY IF MISSING (Idempotent Provisioning + Local Broker)
if (-not $activeUrl) {
    if (-not (Acquire-ProvisionLock -Path $LockDir -TimeoutSeconds 15)) {
        throw "Timed out waiting for provisioning lock at $LockDir"
    }
    try {
        # Re-check after acquiring lock
        if ((Test-Path $RegistryPath)) {
            $reg = Get-Content -Path $RegistryPath -Raw | ConvertFrom-Json
            if ($reg.bus_url -and (Test-BusHealth -BaseUrl $reg.bus_url -Token $AuthToken)) {
                $activeUrl = $reg.bus_url
            }
        }

        if (-not $activeUrl) {
            if (-not (Test-BusHealth -BaseUrl $localUrl -Token $AuthToken)) {
                $pythonCmd = Get-Command python -ErrorAction SilentlyContinue
                if (-not $pythonCmd) { $pythonCmd = Get-Command python3 -ErrorAction SilentlyContinue }
                if (-not $pythonCmd) {
                    throw "Python 3 is required to run the local event bus broker. Install Python 3 or start your own bus at $localUrl."
                }

                @'
import http.server
import json
import os
import sys
import threading
import time
import urllib.parse
import uuid

ROOM_ID = os.environ.get("TANDEM_ROOM_ID", "room_tunnel_alpha")
PORT = int(os.environ.get("TANDEM_PORT", "8787"))
AUTH_TOKEN = os.environ.get("TANDEM_AUTH_TOKEN", "")
MAX_HISTORY = 500

LOCK = threading.Lock()
SEQ = 0
EVENTS = []
SEEN_IDS = set()
STATE = {
    "room_id": ROOM_ID,
    "tunnel": {"url": f"http://127.0.0.1:{PORT}", "owner_id": None},
    "agents": {},
    "tasks": {},
    "streams": {}
}

def now_iso():
    return time.strftime("%Y-%m-%dT%H:%M:%S.", time.gmtime()) + f"{int((time.time() % 1)*1000):03d}Z"

def apply_event_locked(raw):
    global SEQ
    ev_id = raw.get("event_id") or f"evt_{uuid.uuid4().hex[:16]}"
    if ev_id in SEEN_IDS:
        return None, "duplicate"

    ev_type = raw.get("event_type", "presence")
    sender_id = raw.get("sender_id", "unknown_agent")
    session_id = raw.get("session_id", "sess_default")
    payload = raw.get("payload") or {}

    if ev_type == "presence":
        STATE["agents"][sender_id] = {
            "status": payload.get("status", "online"),
            "role": payload.get("role", "worker"),
            "last_seen": now_iso()
        }
    elif ev_type == "heartbeat":
        agent = STATE["agents"].setdefault(sender_id, {"role": "worker"})
        agent["status"] = payload.get("status", agent.get("status", "online"))
        agent["last_seen"] = now_iso()
        agent["load"] = payload.get("load", 0.0)
    elif ev_type == "task_claim":
        task_id = payload.get("task_id")
        if not task_id:
            return None, "missing_task_id"
        existing = STATE["tasks"].get(task_id)
        now_ts = time.time()
        lease_ttl = float(payload.get("lease_ttl_ms", 45000)) / 1000.0
        incoming_token = int(payload.get("fencing_token", 1))
        if existing and existing.get("lease_expires_epoch", 0) > now_ts and existing.get("owner") != sender_id:
            return None, "task_leased_by_other"
        current_token = int(existing.get("fencing_token", 0)) if existing else 0
        token = max(current_token + 1, incoming_token)
        STATE["tasks"][task_id] = {
            "status": "claimed",
            "owner": sender_id,
            "fencing_token": token,
            "lease_expires_epoch": now_ts + lease_ttl,
            "updated_at": now_iso()
        }
        payload["fencing_token"] = token
    elif ev_type == "stream_chunk":
        stream_id = payload.get("stream_id", "strm_default")
        st = STATE["streams"].setdefault(stream_id, {"task_id": payload.get("task_id"), "chunks": [], "final": False})
        st["chunks"].append({"index": payload.get("chunk_index", len(st["chunks"])), "delta": payload.get("delta", "")})
        st["final"] = bool(payload.get("is_final", False))
    elif ev_type == "handoff":
        task_id = payload.get("task_id")
        to_agent = payload.get("to_agent")
        if task_id and task_id in STATE["tasks"]:
            STATE["tasks"][task_id]["status"] = "in_review"
            STATE["tasks"][task_id]["owner"] = to_agent
            STATE["tasks"][task_id]["handoff_summary"] = payload.get("summary", "")
            STATE["tasks"][task_id]["context_ref"] = payload.get("context_ref", "")
            STATE["tasks"][task_id]["updated_at"] = now_iso()
    elif ev_type == "done":
        task_id = payload.get("task_id")
        if task_id and task_id in STATE["tasks"]:
            STATE["tasks"][task_id]["status"] = "done"
            STATE["tasks"][task_id]["outcome"] = payload.get("outcome", "success")
            STATE["tasks"][task_id]["updated_at"] = now_iso()

    SEQ += 1
    envelope = {
        "schema_version": "1.0",
        "event_id": ev_id,
        "room_id": raw.get("room_id", ROOM_ID),
        "session_id": session_id,
        "sender_id": sender_id,
        "seq": SEQ,
        "timestamp": raw.get("timestamp") or now_iso(),
        "event_type": ev_type,
        "payload": payload
    }
    SEEN_IDS.add(ev_id)
    EVENTS.append(envelope)
    if len(EVENTS) > MAX_HISTORY:
        del EVENTS[:len(EVENTS) - MAX_HISTORY]
    return envelope, "applied"

class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        return

    def _authorized(self):
        if not AUTH_TOKEN:
            return True
        auth = self.headers.get("Authorization", "")
        return auth == f"Bearer {AUTH_TOKEN}"

    def _send_json(self, code, obj):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if not self._authorized():
            self._send_json(401, {"ok": False, "error": "unauthorized"})
            return
        parsed = urllib.parse.urlparse(self.path)
        qs = urllib.parse.parse_qs(parsed.query)

        if parsed.path == "/health":
            with LOCK:
                self._send_json(200, {"ok": True, "room_id": ROOM_ID, "seq": SEQ})
        elif parsed.path == "/sync":
            since_seq = int(qs.get("since_seq", ["0"])[0])
            with LOCK:
                oldest_seq = EVENTS[0]["seq"] if EVENTS else SEQ
                if since_seq < oldest_seq - 1 and len(EVENTS) >= MAX_HISTORY:
                    self._send_json(200, {
                        "event_type": "state_sync",
                        "mode": "snapshot",
                        "base_seq": SEQ,
                        "state": STATE
                    })
                else:
                    replay = [e for e in EVENTS if e["seq"] > since_seq]
                    self._send_json(200, {
                        "event_type": "state_sync",
                        "mode": "replay",
                        "base_seq": SEQ,
                        "events": replay
                    })
        elif parsed.path == "/events":
            # Server-Sent Events (SSE) stream
            last_id = self.headers.get("Last-Event-ID") or qs.get("since_seq", ["0"])[0]
            try:
                cursor = int(last_id)
            except ValueError:
                cursor = 0
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Connection", "keep-alive")
            self.end_headers()
            try:
                while True:
                    batch = []
                    with LOCK:
                        batch = [e for e in EVENTS if e["seq"] > cursor]
                    for ev in batch:
                        frame = f"id: {ev['seq']}\nevent: {ev['event_type']}\ndata: {json.dumps(ev)}\n\n".encode("utf-8")
                        self.wfile.write(frame)
                        cursor = ev["seq"]
                    if batch:
                        self.wfile.flush()
                    time.sleep(0.25)
            except (BrokenPipeError, ConnectionResetError):
                return
        else:
            self._send_json(404, {"ok": False, "error": "not_found"})

    def do_POST(self):
        if not self._authorized():
            self._send_json(401, {"ok": False, "error": "unauthorized"})
            return
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path != "/events":
            self._send_json(404, {"ok": False, "error": "not_found"})
            return
        length = int(self.headers.get("Content-Length", "0"))
        raw_body = self.rfile.read(length).decode("utf-8")
        try:
            data = json.loads(raw_body)
        except json.JSONDecodeError:
            self._send_json(400, {"ok": False, "error": "invalid_json"})
            return

        with LOCK:
            ev, status = apply_event_locked(data)
            if status in ("missing_task_id", "task_leased_by_other"):
                self._send_json(409, {"ok": False, "status": status, "seq": SEQ})
                return
            self._send_json(200, {"ok": True, "status": status, "event": ev, "seq": SEQ})

class ThreadingHTTPServer(http.server.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True

if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    server.serve_forever()
'@ | Set-Content -Path $BrokerScriptPath -Encoding UTF8

                $env:TANDEM_ROOM_ID = $RoomId
                $env:TANDEM_PORT = "$Port"
                $env:TANDEM_AUTH_TOKEN = $AuthToken
                Start-Process -FilePath $pythonCmd.Source -ArgumentList $BrokerScriptPath -RedirectStandardOutput $BrokerLogPath -RedirectStandardError "$BrokerLogPath.err" -WindowStyle Hidden

                for ($i = 0; $i -lt 30; $i++) {
                    if (Test-BusHealth -BaseUrl $localUrl -Token $AuthToken) { break }
                    Start-Sleep -Milliseconds 150
                }
                if (-not (Test-BusHealth -BaseUrl $localUrl -Token $AuthToken)) {
                    throw "Broker failed health check on $localUrl. Check $BrokerLogPath"
                }
            }

            # Optional external tunnel hook: set $env:TANDEM_TUNNEL_CMD (e.g. 'cloudflared tunnel --url http://127.0.0.1:8787')
            $effectiveUrl = $localUrl
            if ($env:TUNNEL_URL) {
                $effectiveUrl = $env:TUNNEL_URL
            }

            $registryObj = [ordered]@{
                schema_version = "1.0"
                room_id        = $RoomId
                bus_url        = $effectiveUrl
                local_url      = $localUrl
                owner_id       = $AgentId
                updated_at     = (Get-Date).ToUniversalTime().ToString("o")
            }
            $registryObj | ConvertTo-Json -Depth 5 | Set-Content -Path $RegistryPath -Encoding UTF8
            $activeUrl = $effectiveUrl
            Write-Host "[PROVISION] Bus ready at $activeUrl (registry: $RegistryPath)" -ForegroundColor Cyan
        }
    }
    finally {
        if (Test-Path $LockDir) {
            Remove-Item -Path $LockDir -Recurse -Force -ErrorAction SilentlyContinue
        }
    }
}

$env:AGENT_BUS_URL = $activeUrl

function Send-TandemEvent {
    param(
        [string]$BusUrl,
        [string]$Room,
        [string]$Sender,
        [string]$EventType,
        [hashtable]$Payload,
        [string]$Token
    )
    $headers = @{ "Content-Type" = "application/json" }
    if ($Token) { $headers["Authorization"] = "Bearer $Token" }
    $body = @{
        schema_version = "1.0"
        event_id       = "evt_" + ([guid]::NewGuid().ToString("N").Substring(0, 16))
        room_id        = $Room
        session_id     = "sess_ps_live"
        sender_id      = $Sender
        timestamp      = (Get-Date).ToUniversalTime().ToString("o")
        event_type     = $EventType
        payload        = $Payload
    } | ConvertTo-Json -Depth 6

    return Invoke-RestMethod -Method Post -Uri "$($BusUrl.TrimEnd('/'))/events" -Headers $headers -Body $body
}

# Register presence
$null = Send-TandemEvent -BusUrl $activeUrl -Room $RoomId -Sender $AgentId -EventType "presence" -Payload @{
    status = "online"
    role   = $Role
} -Token $AuthToken

if ($SmokeTest) {
    $claim = Send-TandemEvent -BusUrl $activeUrl -Room $RoomId -Sender "agent_worker_02" -EventType "task_claim" -Payload @{
        task_id       = "tsk_auth_guard"
        lease_ttl_ms  = 45000
        fencing_token = 1
    } -Token $AuthToken

    $chunk = Send-TandemEvent -BusUrl $activeUrl -Room $RoomId -Sender "agent_worker_02" -EventType "stream_chunk" -Payload @{
        task_id     = "tsk_auth_guard"
        stream_id   = "strm_01"
        chunk_index = 1
        delta       = "Added bearer token validation check."
        is_final    = $true
    } -Token $AuthToken

    $handoff = Send-TandemEvent -BusUrl $activeUrl -Room $RoomId -Sender "agent_worker_02" -EventType "handoff" -Payload @{
        task_id     = "tsk_auth_guard"
        from_agent  = "agent_worker_02"
        to_agent    = "agent_reviewer_01"
        summary     = "Ready for review"
        context_ref = "artifact://diff/auth_guard.patch"
    } -Token $AuthToken

    $syncHeaders = @{}
    if ($AuthToken) { $syncHeaders["Authorization"] = "Bearer $AuthToken" }
    $synced = Invoke-RestMethod -Uri "$($activeUrl.TrimEnd('/'))/sync?room_id=$RoomId&since_seq=0" -Headers $syncHeaders

    [PSCustomObject]@{
        BusUrl       = $activeUrl
        CurrentSeq   = $synced.base_seq
        ClaimSeq     = $claim.event.seq
        FencingToken = $claim.event.payload.fencing_token
        HandoffTo    = $handoff.event.payload.to_agent
        TasksState   = $synced.state.tasks
    } | Format-List
}
else {
    Write-Host "Tandem bus active at $activeUrl | Room: $RoomId | /events (SSE) & /sync (replay/snapshot) ready." -ForegroundColor Yellow
}
