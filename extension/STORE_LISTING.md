# Bug Capsule — Store Listing Pack

## Chrome Web Store
**Title:** Bug Capsule — Private Bug Reports  
**Short description:** Capture, redact, and export reproducible bug reports. Your screenshots stay on your device.  
**Long description:** Bug Capsule helps QA teams and developers turn a visible browser issue into a clear, reproducible report. Capture the current tab, redact sensitive regions with pixelation or permanent blackouts, annotate important UI, add reproduction details, and export a redacted PNG plus GitHub Issue Markdown or a portable JSON capsule. URL query strings and fragments are removed by default. All capture, editing, and export work locally in your browser. Bug Capsule does not collect cookies, local storage, passwords, form values, authorization headers, or keystrokes. Optional license requests are used only to activate or verify a Pro key; screenshots and reports are not sent. Free includes user-invoked visible-tab capture, local pixelate/blackout redaction and highlight annotations, report fields, GitHub Markdown, redacted PNG, and JSON capsule exports. Pro adds Jira and Linear exports, user-managed custom project templates (format, title prefix, severity, custom section, and optional step scaffold), hostname-scoped normalized-coordinate redaction presets (auto-applied on same-host captures), and on-device history (up to 50 capsules).

## Microsoft Edge Add-ons
**Store listing:** https://microsoftedge.microsoft.com/addons/detail/fldolpllhgbngeckanhdelfbjapabojp  
**Title:** Bug Capsule — Private Bug Reports  
**Short description:** Make reproducible bug reports with locally redacted screenshots.  
**Long description:** Capture the visible tab, permanently redact sensitive screenshot areas, annotate UI, record reproduction steps and environment details, then export a PNG and ready-to-paste Markdown or JSON capsule. By default, query parameters and URL fragments are omitted. Processing stays on your device; no screenshot or report upload is performed. The extension never reads cookies, local storage, password or form fields, authorization headers, or keystrokes. Free includes user-invoked visible-tab capture, local pixelate/blackout redaction and highlight annotations, report fields, GitHub Markdown, redacted PNG, and JSON capsule exports. Pro unlocks Jira and Linear exports, user-managed custom project templates, hostname-scoped normalized-coordinate redaction presets (auto-applied on same-host captures), and on-device history (up to 50 capsules). License activation communicates with the configured license endpoint only.

## Single Purpose Statement
Bug Capsule has one purpose: help users create reproducible browser bug reports by capturing the visible tab, locally redacting/annotating its screenshot, attaching user-selected diagnostic metadata, and exporting a portable report.

## Permission justifications
- **activeTab:** allows capture of the user-invoked active tab's visible viewport after they click the extension action. It does not grant persistent access to browsing history or other sites.
- **storage:** saves the current draft, preferences, and (when enabled) local license/history state on this device.
- **scripting:** used only after the user explicitly starts capture, to read viewport dimensions, device pixel ratio, language, timezone, and browser user-agent needed for report metadata. It does not scan page content or read DOM fields.
- **Optional host permission `https://api.bugcapsule.example/*`:** reserved for explicit Pro license activation, verification, and deactivation. Replace this example host together with `src/config.ts` before release. No page content is transmitted. Users must grant the optional host permission before license requests can work.

## Privacy Practices disclosure checklist
- [x] Product purpose and data handling disclosed in listing text.
- [x] Screenshot and report processing is local; no capture upload.
- [x] URL query/hash removal is enabled by default and user-adjustable.
- [x] No cookies, local storage, passwords, form inputs, auth headers, or keystrokes collected.
- [x] Pro license requests are limited to key activation/verification/deactivation against the configured service.
- [ ] Before submission, publish a privacy policy at the production website and ensure it matches the final license service implementation.
- [ ] Replace example API/website domains and verify permission declarations match the deployed service.
- [ ] Confirm actual store dashboard data-use answers against final implementation and jurisdictional requirements.

## Packaging
From the `extension/` directory, run `npm install && npm test && npm run build`. Upload the generated bundle with `cd dist && zip -r ../bug-capsule-chrome.zip .` (or create the ZIP from the contents of `dist`, not the parent folder). Load unpacked by selecting `extension/dist` in Chrome or Edge during local QA.
