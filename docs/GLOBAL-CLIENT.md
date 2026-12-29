# ZeroTadpole · international, immersive and autonomous

## Build the optional renderer
```sh
npm ci
npm run build:immersion
npm test
composer install
php start.php start
```
The source uses a pinned Three.js WebGL2 renderer. The build output and MIT notice are created locally under Web/vendor; no CDN. The essential Canvas client continues to work without Node or the bundle. Deploy the generated vendor files together with the PHP web root. The version query must be updated on incompatible releases. This version does not implement WebGPU or true 3D combat: the optional procedural 3D environment sits behind the existing interactive 2D world. All players see the same game entities and rules. The existing AdvancedSystems interface is retained; the duplicate GameUI toolbar/minimap is not loaded by default. Hardware, network conditions, reduced-motion preference and measured frame costs determine the budget; a failed renderer returns to Canvas.

The preference panel is localized in English, French, Spanish and Portuguese, and browser language is used as default. This is the initial UI localization, not a translation of all in-game quest/dialogue text. Keyboard, pointer, touch and compatible analog gamepad movement remain on the same client; gamepad combat and full screen reader play have not yet been implemented. Large UI, contrast and reduced motion are local options; they need real-device accessibility tests.

## Audiences, fair monetization, privacy
- Worldwide web-first client, English default where no supported locale matches. Expand locales after feedback, not by guessing age or country.
- A free, complete core experience. A direct-price optional cosmetic collection and supporter subscription for adults, with guardian involvement if appropriate. Never target minors with spend optimization, randomized paid rewards, pressure or pay-to-win. No actual collection or payment code in this branch.
- Chat is hidden by default, local opt-in only; this is not server-side moderation or age assurance. Before a public all-ages launch: reporting, blocking, server-side moderation, privacy controls, appropriate age policies, secure accounts, validated parental controls if needed, and legal review.
- Preferences stay on the device; no user age, demographic or precise-location collection. No analytics on this branch.
- Track aggregate opt-in quality and retention only after privacy review, with no personal or payment data in the client telemetry.

## Yuna — opt-in AI explorer
The first policy contract is in agents/policy.cjs. It validates a tiny allowlist (observe, idle, bounded move) and emits a minimal observation with no chat, player IDs, emails or financial data. It is independently unit-tested, but **not wired to the live game or to any language model**. This is groundwork, not an active bot.
Next, implement server-managed AI identity, authenticated role-separated gateway, server-authoritative physics, rate and budget limits, audit log, operator kill switch, explicit AI label, and no access to purchases, private chat, accounts, moderation or economy. The agent can explore and report bugs without gaining competitive advantages or pretending to be a human. An optional configured model can decide actions from sanitized observations; a deterministic controller covers offline periods. No direct perpetual connection to a ChatGPT conversation is implied.

## Container preview
```sh
docker compose up --build -d
```
Open http://localhost:8080. Both ports default to loopback binding. The container compiles the optional renderer in a Node build stage; PHP/Workerman runs without Node. This is a preview, not a production deployment: persistence, TLS and server-side moderation are not complete. The Docker build has not been executed in the current development environment.
