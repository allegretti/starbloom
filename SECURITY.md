# Security Policy — Node Grove

## Supported Versions

We provide security updates and patches for the following versions:

| Version | Supported          |
| ------- | ------------------ |
| 1.x     | :white_check_mark: |
| < 1.0   | :x:                |

---

## Architecture & Security Model

Node Grove runs strictly on `127.0.0.1` as a local developer inspection tool.
- **Local Isolation**: The Express server binds only to the IPv4 loopback (`127.0.0.1`) and never accepts external network traffic.
- **Cross-Site Request Protection**: POST endpoints require `Content-Type: application/json` and validate `Sec-Fetch-Site: same-origin` / `Origin` headers via `server/requestGuard.mjs`.
- **Command Injection Prevention**: Git operations execute via `child_process.execFile` with structured argument arrays (not raw shell strings), with strict ref/path validation preventing option injection. Script execution only executes scripts explicitly defined in the local `package.json`.
- **No Token Reflection**: Remote URLs containing credentials (e.g. `https://token@host/...`) are sanitized before being processed or displayed.

---

## Reporting a Vulnerability

If you discover a security vulnerability within Node Grove, please **do not open a public issue**. Instead, follow responsible disclosure:

1. Send an email describing the issue, impact, and steps to reproduce to **allegretti@github.com**.
2. Alternatively, create a [Private Security Advisory](https://github.com/allegretti/node-grove/security/advisories/new) directly on GitHub.
3. We will acknowledge receipt of your report within 48 hours and work with you to patch and publish an advisory.

Thank you for helping keep Node Grove secure for everyone!
