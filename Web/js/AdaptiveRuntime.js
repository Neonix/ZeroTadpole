/* ZeroTadpole: runtime quality and progressive UI loading. No external dependency. */
(function(root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.ZeroAdaptive = api.create(window.navigator, window.document);
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
    'use strict';
    const profiles = [
        { name: 'eco', particles: 35, renderMs: 66, uiMs: 180 },
        { name: 'balanced', particles: 85, renderMs: 33, uiMs: 100 },
        { name: 'full', particles: 150, renderMs: 33, uiMs: 66 }
    ];
    function create(nav = {}, doc = null) {
        const connection = () => nav.connection || nav.mozConnection || nav.webkitConnection || {};
        const network = () => {
            const c = connection();
            return c.saveData || /^(slow-2g|2g)$/.test(c.effectiveType || '') ? 'eco' :
                c.effectiveType === '3g' || c.rtt >= 500 ? 'balanced' : 'full';
        };
        const ceiling = (nav.deviceMemory && nav.deviceMemory <= 2) || (nav.hardwareConcurrency && nav.hardwareConcurrency <= 2) ? 0 :
            (nav.deviceMemory && nav.deviceMemory <= 4) || (nav.hardwareConcurrency && nav.hardwareConcurrency <= 4) ? 1 : 2;
        let level = Math.min(ceiling, network() === 'eco' ? 0 : network() === 'balanced' ? 1 : 2);
        let high = 0, low = 0, lastDraw = -Infinity, lastUI = -Infinity, qualityChanged = false;
        const snapshots = new Map();
        const types = new Set(['talents_sync','achievements_sync','leaderboard_full','crafting_sync','pets_sync','events_sync']);
        let optional = null, phase = null;
        const set = next => {
            next = Math.max(0, Math.min(ceiling, next));
            if (next !== level) {
                level = next; qualityChanged = true; high = low = 0;
            }
            if (doc) doc.documentElement.dataset.ztQuality = profiles[level].name;
        };
        set(level);
        const api = {
            profile: () => profiles[level],
            network,
            movementInterval: moving => moving ? ({eco:120,balanced:80,full:50})[network()] : 200,
            keepAliveInterval: () => ({eco:300,balanced:200,full:120})[network()],
            sample(cost) {
                if (!Number.isFinite(cost) || cost < 0 || (doc && doc.hidden)) return;
                // Fast downgrade, slow recovery: keep simulation cadence unchanged.
                high = cost > 27 ? high + 1 : 0;
                low = cost < 11 ? low + 1 : 0;
                if (high >= 8 && level > 0) set(level - 1);
                else if (low >= 180 && level < ceiling) set(level + 1);
            },
            consumeChange() { const value = qualityChanged; qualityChanged = false; return value; },
            shouldDraw(now) {
                if ((doc && doc.hidden) || now - lastDraw < profiles[level].renderMs - 2) return false;
                lastDraw = now; return true;
            },
            shouldUpdateUI(now) {
                if ((doc && doc.hidden) || now - lastUI < profiles[level].uiMs - 2) return false;
                lastUI = now; return true;
            },
            worldPhase: () => phase,
            receiveWorldPhase(data) {
                if (!data || typeof data.name !== 'string' || !Number.isFinite(data.hue) || data.hue < 0 || data.hue > 360) return;
                phase = { id: data.id, hue: data.hue, name: data.name.slice(0, 80), activity: String(data.activity || '').slice(0, 60), endsAt: data.endsAt };
                if (typeof window !== 'undefined' && window.ZeroClient) { window.ZeroClient.displayPhase(phase); return; }
                const element = doc && doc.getElementById('world-phase');
                if (element) {
                    element.textContent = phase.name + (phase.activity ? ' · ' + phase.activity : '');
                    element.hidden = false;
                }
            },
            captureUI(data) { if (data && types.has(data.type)) snapshots.set(data.type, data); },
            clearSnapshots() { snapshots.clear(); },
            loadOptionalUI() {
                if (!doc || optional) return optional;
                optional = new Promise((resolve, reject) => {
                    const css = doc.createElement('link');
                    css.rel = 'stylesheet'; css.href = '/css/gameui.css?v=adaptive-2';
                    const script = doc.createElement('script');
                    script.src = '/js/GameUI.js?v=adaptive-2';
                    css.onerror = () => console.warn('[ZeroTadpole] Optional UI CSS unavailable');
                    script.onload = () => {
                        // GameUI is a secondary presentation of systems already handled by AdvancedSystems.
                        const ui = globalThis.GameUI;
                        if (ui && ui.handleServerMessage) for (const data of snapshots.values()) {
                            try { ui.handleServerMessage(data); } catch (error) { console.warn('[ZeroTadpole] Optional snapshot', error); }
                        }
                        snapshots.clear(); resolve();
                    };
                    script.onerror = () => { css.remove(); script.remove(); optional = null; reject(new Error('Optional UI unavailable')); };
                    doc.head.append(css, script);
                });
                return optional;
            }
        };
        return api;
    }
    return { create };
});
