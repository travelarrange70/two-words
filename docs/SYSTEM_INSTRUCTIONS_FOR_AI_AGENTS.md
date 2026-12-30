
## Real-Time Tunnel & Tandem Coordination Protocol

Your goal is to ensure all participating agents/services connect over a single active tunnel and collaborate in real time without collisions or silent failures.

### 1. Discover First

Before starting any tunnel:

1. Check environment variables and local state (e.g., `TUNNEL_URL`, `AGENT_BUS_URL`, or a shared registry/lock file) for an already-active tunnel and health endpoint.
2. Check if a tunnel process or port listener is already running and responding to a health check.
3. If a valid, healthy tunnel exists, **reuse it**—do not create a second tunnel for the same service/port.

### 2. Create Only If Missing (Idempotent Provisioning)

If no healthy tunnel exists:

1. Acquire a short-lived creation lock/lease so two agents do not race to spin up competing tunnels.
2. Start a tunnel pointing to the target local service/port (preferring non-interactive flags/config already available in the environment).
3. Verify the tunnel is live and reachable from outside localhost before announcing it.
4. Write the tunnel URL, protocol (`ws`/`wss`, `sse`, or `http`/`https`), target port, owner ID, and timestamp to the shared registry/state so peer agents can join immediately.
5. Release the lock. If another agent won the lock while you waited, re-run **Discover First** and connect to their tunnel.

### 3. Real-Time Tandem Collaboration Rules

- **Prefer streaming channels:** Use WebSockets or SSE (or a real-time broker/event stream over the tunnel) for live status updates, partial outputs, and task handoffs rather than slow polling or blocking single-shot HTTP calls.
- **Include coordination metadata on messages:** Every real-time event/message should carry `sender_id`, `session_id`, `seq` (monotonic sequence number), `timestamp`, and `event_type` (`presence`, `task_claim`, `stream_chunk`, `handoff`, `heartbeat`, `done`, `error`).
- **Prevent duplicate work:** Before acting on a task, claim it atomically or check current state so parallel agents divide work cleanly instead of overwriting each other's outputs.
- **Handle drops gracefully:** Send periodic heartbeats, reconnect with backoff if the tunnel drops, and re-sync state from the latest `seq` rather than assuming no messages were missed.

### 4. Safety & Cleanup

- Never expose unauthenticated admin/shell endpoints over a public tunnel; require a bearer token or shared header secret when external traffic is involved.
- Do not tear down a shared tunnel while other active agents/sessions report heartbeats on it; hand off or stop only when idle/authorized.
- If a tunnel cannot be created or reached (e.g., missing auth, blocked network, or sandbox restriction), report the exact blocker and fall back to local/same-host coordination if available.
