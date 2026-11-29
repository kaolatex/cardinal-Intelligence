---
name: raphael-auditor
description: Project-specific audit standard and verification checklist for Raphael Intelligence (RC-1). Use whenever reviewing, debugging, refactoring, or shipping changes in interface/ (Next.js App Router, Supabase Service-Role API routes, PIN HttpOnly Session Auth, EN/TH Localization, and Three.js WebGL /cortex scenes).
---

# Raphael Intelligence — Standard Audit & Verification Skill (`raphael-auditor`)

Use this skill alongside `systematic-debugging`, `requesting-code-review`, and `verification-before-completion` before declaring any `interface/` feature ready for production.

---

## 1. Security & Authentication Checklist (`/workspace` & `/api/workspace/*`)

- [ ] **Server-Only Secret Isolation**:
  - `SUPABASE_SERVICE_ROLE_KEY` and `WORKSPACE_PIN` MUST NEVER use the `NEXT_PUBLIC_` prefix and MUST NEVER be imported into `"use client"` modules.
  - Server-only helper modules (`src/lib/workspaceAuth.ts`, `src/lib/supabaseAdmin.ts`) should enforce server boundary (`import "server-only"` or strict API-route-only imports) so accidental client imports fail at build time.
- [ ] **HttpOnly Session Enforcement Across Every Method**:
  - Every mutating or data-returning handler in `/api/workspace/datasets` (`GET`, `POST`, `PATCH`, `DELETE`) MUST call `await verifyWorkspaceSession()` as its first guard and return `401 Unauthorized` before instantiating or querying Supabase.
- [ ] **Constant-Time Comparison & Signed Cookie Integrity**:
  - PIN comparison and HMAC session signature verification MUST use `crypto.timingSafeEqual`.
  - Session cookies MUST set `httpOnly: true`, `sameSite: "strict"` or `"lax"`, `secure: process.env.NODE_ENV === "production"`, and finite `maxAge`.
- [ ] **Brute-Force & Origin/CSRF Defense**:
  - `/api/workspace/auth` (`POST`) should throttle repeated failed PIN attempts per IP/window and reject cross-origin `Origin` headers on state-changing requests (`POST`, `PATCH`, `DELETE`).
- [ ] **Strict Input & UUID Validation**:
  - Validate `id` parameters (`PATCH`, `DELETE`) against UUID format before querying Postgres so malformed IDs return `400` cleanly rather than leaking DB error internals.
  - Enforce reasonable payload size/character limits on `input_text`, `reasoning_or_tone`, and `target_output`.
- [ ] **Public Stats Zero-Leak Guarantee**:
  - `/api/workspace/stats` MUST use `head: true, count: "exact"` (or aggregate counts) and return ONLY numeric counts per module — never row IDs, timestamps, or text fields.

---

## 2. Logic, Edge Cases & Localization Checklist

- [ ] **`.jsonl` Export Resilience**:
  - Handle `0` rows gracefully with a clear user notification and no broken empty file download.
  - Serialize every record strictly via `JSON.stringify(...)` per line so embedded quotes (`"`), backslashes (`\`), newlines (`\n`, `\r\n`), and Thai/Unicode characters produce 100% valid JSON Lines parseable by Python's `json.loads()`.
- [ ] **Double-Submit & Concurrent Mutation Guards**:
  - Protect form submission, status toggling (`RAW ↔ VERIFIED`), delete actions, and `.jsonl` export with synchronous `useRef` locks (or per-row pending IDs) in addition to React state, preventing duplicate rows on rapid double-tap on iPad/Desktop.
- [ ] **Network Timeout & Error Handling**:
  - Wrap `fetch` calls with `AbortController` timeouts and safe JSON parsing (`res.json().catch(...)`) so slow/failing network or HTML 502 responses never cause unhandled promise rejections.
  - Clear active `setTimeout` toast timers on component unmount.
- [ ] **EN / TH Language State & Hydration Safety**:
  - Default initial SSR render to a deterministic locale (`"en"`) before reading `localStorage` inside `useEffect` so Server HTML and Client initial hydration match 100% with zero React hydration mismatch across `/`, `/cortex`, and `/workspace`.

---

## 3. Three.js / WebGL Memory & iPad Safari Stability Checklist (`/cortex`)

- [ ] **Animation & Timer Cleanup**:
  - Cancel `requestAnimationFrame(animId)`, `clearInterval`, and all pending `clearTimeout` handles inside `useEffect` cleanup.
- [ ] **DOM & Controls Listener Cleanup**:
  - Remove `window` `resize` listeners, canvas `pointermove`/`pointerdown`/`pointerup` listeners, and call `controls.dispose()`.
- [ ] **Complete GPU Resource Disposal**:
  - Call `.dispose()` on EVERY `BufferGeometry`, `Material` (`ShaderMaterial`, `PointsMaterial`, `MeshBasicMaterial`, `LineBasicMaterial`), `InstancedMesh`, and `Texture` (`CanvasTexture`), including dynamically created helper meshes/groups.
- [ ] **Post-Processing & WebGL Context Reclamation (Critical for iPad Safari)**:
  - Dispose `UnrealBloomPass` (`bloomPass.dispose()`), `EffectComposer` (`composer.renderTarget1.dispose()`, `composer.renderTarget2.dispose()`, `composer.dispose()`), call `renderer.renderLists.dispose()`, `renderer.dispose()`, AND call `renderer.forceContextLoss()` before removing `renderer.domElement` so Mobile Safari immediately frees the hardware WebGL context when navigating repeatedly between `/cortex` and `/workspace`.

---

## 4. Pre-Completion Verification Gate

1. `npx tsc --noEmit` in `interface/` → **0 errors**.
2. `npm run build` in `interface/` (with dev server paused if on Windows to prevent `.next` EPERM locks) → **0 errors**.
3. Verify no secrets or build artifacts appear in `git status`.
