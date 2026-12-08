# Bug Capsule

Privacy-first Chrome/Edge MV3 extension for creating clean, redacted, reproducible bug reports locally — zero screen-recording uploads, zero tracking.

## Install
- Microsoft Edge Add-ons (free): https://microsoftedge.microsoft.com/addons/detail/fldolpllhgbngeckanhdelfbjapabojp
- Chrome / offline (GitHub Releases): https://github.com/XT-CID/bug-capsule/releases/latest

## Structure
- `extension/` — Chrome & Edge Manifest V3 extension (local screenshot capture, redaction/blur canvas, diagnostic metadata, Jira/Linear/GitHub Markdown & JSON export, Pro license gate).
- `website/` — Compliance-ready marketing & demo website for Cloudflare Pages & Paddle merchant review (Home, Pricing, Terms, Privacy, Refund, Support).
- `api/` — Lightweight Cloudflare Workers + D1 Paddle Webhook verification & License/Entitlement verification scaffold.

## Bug Capsule Pro offline activation
Pro is activated with a one-time Ed25519-signed code in the extension Settings page. Validation is performed locally with WebCrypto; no license server, network verification, account, email, or device fingerprint is used. The code is stored in browser-local extension storage and re-verified when Pro is used. You can clear activation from Settings at any time.

Offline issuance CLI (Node.js built-ins only; set the key path environment variables to files outside this repository):

```sh
node scripts/generate-license-codes.mjs --private-key <PRIVATE_KEY_FILE> --count 50 --prefix BC-PRO --plan early-bird --out codes.txt --batch afdian-001
node scripts/generate-license-codes.mjs --verify "BC-PRO-<payload>.<signature>" --public-key <PUBLIC_KEY_FILE>
```

Keep the signing private key and generated code batches outside the repository; never publish either.
