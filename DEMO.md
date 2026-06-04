# SecureChat — demo script

## Before you start

1. Start **MongoDB** (`localhost:27017`) and **Redis** (`localhost:6379`).
2. Terminal 1: `cd backend && npm run dev`
3. Terminal 2: `cd frontend && npm run dev`
4. Use **two browsers** (or normal + incognito).

| Role  | Login |
|-------|--------|
| Admin | `admin@securechat.local` / `Admin@1234` — OTP prints in **backend terminal** |
| User  | Register a second account in the other browser |

Allow **browser location** when asked (map pins on localhost).

---

## Demo flow

### 1. Encrypted chat (1 min)

- **User browser** → Chat → select contact → send a message with a classification level.
- Show **Verify keys** (QR = fingerprint, not login).
- **Admin browser** → SOC → **Traffic** → send another chat message → packet tracer + packet log update.

### 2. Live attacks from chat (2 min)

- **User browser** → Chat → right panel **Live attack lab**:
  1. Send a normal message first.
  2. **Replay** → blocked toast; admin feed shows replay.
  3. **Tamper (signature)** → recipient sees verify failure; SOC gets message-tamper.
  4. **Brute force** / **Session hijack** → no contact needed; check admin **Threats** tab.

### 3. SOC dashboard (2 min)

- **Admin** → SOC → **Overview** → session map (Refresh if needed).
- **Threats** → scroll alert feed (green scrollbar) → charts update.
- **Security lab** → **Run full crypto demo (all 6 attacks)** OR header **Run full security demo**.
- **Refresh** reloads stats, map, feed, and charts.

---

## If something fails

| Issue | Fix |
|-------|-----|
| SOC empty / 403 | Log in as **admin** |
| Map wrong | Allow location; click **Update my location on map** |
| Replay greyed out | Send a normal message first |
| OTP | Read backend console for `.local` admin |

---

## Module map (for examiners)

| Module | Where to show |
|--------|----------------|
| Auth + MFA | Login, OTP step |
| E2E encryption | Chat, raw payload modal |
| Signatures | Trust %, tamper demo |
| Threat engine | Live attack lab + SOC feed |
| SOC dashboard | Overview / Threats / Traffic / Lab tabs |
| Attack simulation | Chat live lab + SOC full demo |
