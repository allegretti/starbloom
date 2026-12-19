# Security Policy — StarBloom

## Supported Versions

StarBloom is pre-1.0. Security fixes land on the latest `0.5.x` release; older
`0.x` versions are not patched.

| Version | Supported          |
| ------- | ------------------ |
| 0.5.x   | :white_check_mark: |
| < 0.5   | :x:                |

---

## Architecture & Security Model

StarBloom runs strictly on `127.0.0.1` as a local developer inspection tool.
It is not a hosted service, has no accounts, and sends no telemetry.

- **Local isolation**: the Express server binds only to the IPv4 loopback
  (`127.0.0.1`) and never accepts external network traffic.
- **Cross-site request protection**: mutating endpoints validate
  `Sec-Fetch-Site` / `Origin` via `server/requestGuard.mjs`, and JSON endpoints
  require `Content-Type: application/json` (which a cross-origin form cannot
  send without a preflight).
- **WebSocket origin check**: the live-scan upgrade rejects handshakes whose
  `Origin` is not the served host, so a malicious tab cannot subscribe to the
  stream.
- **Upload & spec guards**: `/api/video/export`, `/api/video/frame`, and
  `/api/video/finalize` check same-origin and upload/JSON content types before
  buffering bounded request bodies (`express.raw` limits). `/api/video/spec`
  requires same-origin + `Content-Type: application/json` for `POST`, validates
  and sanitizes `VideoRenderSpec` payloads (stripping prototype-pollution keys
  and filtering `settings` overrides against a strict `DEFAULT_SETTINGS`
  allowlist), and enforces in-memory TTL cleanup on temporary render specs.
- **Headless Video Renderer (`starbloom render`)**: launches an ephemeral
  `127.0.0.1` server and an isolated temporary Chrome user-data profile
  directory, cleaning up both Chrome, profile artifacts, and server sockets on
  exit.
- **Local MCP Server (`starbloom mcp`)**: communicates strictly over
  `stdin`/`stdout` JSON-RPC 2.0 (no network socket) and validates git refs via
  `assertSafeRef`.
- **Bounded expensive routes**: audit, outdated, toolchain, complexity and scan
  runs are queued per route (two active jobs) instead of spawning unbounded
  child processes.
- **Command injection prevention**: git operations execute via
  `child_process.execFile` with structured argument arrays (not raw shell
  strings), with strict ref/path validation preventing option injection. Script
  execution only runs scripts explicitly defined in the local `package.json`.
- **No token reflection**: remote URLs containing credentials
  (e.g. `https://token@host/...`) are sanitized before being processed or
  displayed.

### Build-time dependencies with accepted pins

The published package ships the static `out/` bundle and the Express server; the
Next.js/React/Three build stack lives in `devDependencies` and never runs on the
user's machine.

| Dependency | Pin | Why the pin is accepted |
| ---------- | --- | ----------------------- |
| `next` | 13.5.11 | Pages Router with `output: 'export'`; the CLI serves static files, so no Next.js server or RSC runtime is exposed. Moving to 14.x is on the roadmap, not a security fix for this architecture. |
| `three` | 0.149.0 | Required by `@react-three/drei` 9.x; newer three needs drei 10 / React 19. |
| `@react-three/fiber` | 8.10.1 | v9 requires React 19. |
| `@react-three/drei` | 9.56.5 | v10 requires React 19 + R3F v9. |
| `three-mesh-bvh` | 0.5.22 | v0.8+ requires three >= 0.159. |

`next build` is a build-time compiler here. StarBloom does not ship a Next.js
server, does not use App Router/React Server Components, and does not process
attacker-controlled RSC payloads. See the Next.js advisory for
[CVE-2025-66478](https://nextjs.org/blog/CVE-2025-66478) for the affected
server-side configuration.

---

## Reporting a Vulnerability

If you discover a security vulnerability within StarBloom, please **do not open a public issue**. Instead, follow responsible disclosure:

1. Open a [Private Security Advisory](https://github.com/allegretti/starbloom/security/advisories/new) directly on GitHub describing the issue, impact, and steps to reproduce.
2. We will acknowledge receipt of your report within 48 hours and work with you to patch and publish an advisory.

Thank you for helping keep StarBloom secure for everyone!

