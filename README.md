# Bug Capsule

Privacy-first Chrome/Edge MV3 extension for creating clean, redacted, reproducible bug reports locally — zero screen-recording uploads, zero tracking.

## Install
- Microsoft Edge Add-ons (free): https://microsoftedge.microsoft.com/addons/detail/fldolpllhgbngeckanhdelfbjapabojp
- Chrome / offline (GitHub Releases): https://github.com/XT-CID/bug-capsule/releases/latest

## Structure
- `extension/` — Chrome & Edge Manifest V3 extension (local screenshot capture, redaction/blur canvas, diagnostic metadata, Jira/Linear/GitHub Markdown & JSON export, Pro license gate).
- `website/` — Compliance-ready marketing & demo website for Cloudflare Pages & Paddle merchant review (Home, Pricing, Terms, Privacy, Refund, Support).
- `api/` — Lightweight Cloudflare Workers + D1 Paddle Webhook verification & License/Entitlement verification scaffold.
