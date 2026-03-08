/* Neuro Link GUI — Zapier Tab (assets/js/zapier-tab.js) v1.0 */
(function () {

    let zapierStatus = null;
    let zapierSaving = false;

    async function loadZapierStatus() {
        try { zapierStatus = await apiFetch('/zapier/status'); }
        catch(e) { zapierStatus = { connected: false, error: e.message }; }
        render();
    }

    async function saveZapierConfig(webhookUrl, secret) {
        zapierSaving = true; render();
        try {
            const res = await apiFetch('/zapier/register', {
                method: 'POST',
                body: JSON.stringify({ webhook_url: webhookUrl, secret: secret || undefined })
            });
            zapierStatus = await apiFetch('/zapier/status');
        } catch(e) { errorMsg = 'Save failed: ' + e.message; }
        zapierSaving = false; render();
    }

    async function testZapierInbound() {
        try {
            const res = await apiFetch('/zapier/inbound', {
                method: 'POST',
                body: JSON.stringify({
                    task_type: 'zapier_task',
                    prompt: 'Zapier test ping from Neuro Link GUI — ' + new Date().toISOString()
                })
            });
            alert('✅ Test task queued!\nRequest ID: ' + res.request_id);
        } catch(e) { alert('❌ Test failed: ' + e.message); }
    }

    function renderZapier() {
        if (!zapierStatus) return '<p class="nlg-loading">⏳ Loading Zapier status…</p>';

        const connected  = zapierStatus.connected;
        const inboundUrl = zapierStatus.inbound_url || '';
        const log        = zapierStatus.recent_events || [];

        const statusBadge = connected
            ? '<span class="nlg-status completed">✅ Connected</span>'
            : '<span class="nlg-status failed">⛔ Not Connected</span>';

        return `
<div style="background:#fff;border:1px solid #e0e0e0;border-radius:6px;padding:20px;margin-bottom:20px;display:flex;gap:32px;align-items:center;flex-wrap:wrap">
    <div>
        <div style="font-size:12px;color:#646970;text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px">Zapier Connection</div>
        ${statusBadge}
    </div>
    <div>
        <div style="font-size:12px;color:#646970;text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px">Your Inbound URL (paste into Zapier)</div>
        <div style="display:flex;align-items:center;gap:8px">
            <code style="background:#f6f7f7;padding:6px 10px;border-radius:4px;font-size:12px;border:1px solid #e0e0e0">${esc(inboundUrl)}</code>
            <button class="nlg-btn secondary" onclick="navigator.clipboard.writeText('${esc(inboundUrl)}');this.textContent='✅ Copied!';setTimeout(()=>this.textContent='Copy',1500)">Copy</button>
        </div>
    </div>
    <div style="margin-left:auto;display:flex;gap:8px">
        <button class="nlg-btn secondary" id="nlg-zap-reload">⟳ Refresh</button>
        <button class="nlg-btn secondary" id="nlg-zap-test">🧪 Send Test Task</button>
    </div>
</div>

<div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:20px">
    <div style="background:#fff;border:1px solid #e0e0e0;border-radius:6px;padding:20px">
        <h3 style="margin-top:0">⚡ Step 1 — Set Up in Zapier</h3>
        <ol style="font-size:13px;color:#2c3338;line-height:1.8">
            <li>Go to <strong>zapier.com</strong> → Create Zap</li>
            <li>Choose any trigger app (Gmail, Google Sheets, etc.)</li>
            <li>Add action: <strong>Webhooks by Zapier → POST</strong></li>
            <li>Paste your Inbound URL above into the URL field</li>
            <li>Set Payload Type: <strong>JSON</strong></li>
            <li>Add fields: <code>prompt</code>, <code>task_type</code> (optional)</li>
            <li>Add header: <code>X-NeuroLink-Secret: your-secret</code></li>
            <li>Test &amp; publish</li>
        </ol>
    </div>
    <div style="background:#fff;border:1px solid #e0e0e0;border-radius:6px;padding:20px">
        <h3 style="margin-top:0">📤 Step 2 — Get Results Back (optional)</h3>
        <ol style="font-size:13px;color:#2c3338;line-height:1.8">
            <li>In Zapier, create a second Zap</li>
            <li>Trigger: <strong>Webhooks by Zapier → Catch Hook</strong></li>
            <li>Copy the webhook URL Zapier gives you</li>
            <li>Paste it into the Outbound URL field below</li>
            <li>Neuro Link will POST results there when tasks complete</li>
            <li>Use the result in Zapier → Google Sheets, Slack, etc.</li>
        </ol>
    </div>
</div>

<div style="background:#fff;border:1px solid #e0e0e0;border-radius:6px;padding:20px;margin-bottom:20px">
    <h3 style="margin-top:0">⚙️ Configuration</h3>
    <label style="display:block;font-size:13px;font-weight:600;margin-bottom:4px">Outbound Webhook URL (Zapier sends results here)</label>
    <div style="display:flex;gap:8px;margin-bottom:14px">
        <input id="nlg-zap-outbound" type="url" style="flex:1;padding:7px 10px;border:1px solid #8c8f94;border-radius:4px;font-size:13px"
            placeholder="https://hooks.zapier.com/hooks/catch/..." value="${esc(zapierStatus.outbound_url||'')}">
    </div>
    <label style="display:block;font-size:13px;font-weight:600;margin-bottom:4px">Shared Secret (added to X-NeuroLink-Secret header)</label>
    <div style="display:flex;gap:8px;margin-bottom:14px">
        <input id="nlg-zap-secret" type="text" style="flex:1;padding:7px 10px;border:1px solid #8c8f94;border-radius:4px;font-size:13px"
            placeholder="Leave blank to auto-generate" value="${zapierStatus.secret_set ? '••••••••••••••••' : ''}">
    </div>
    <button class="nlg-btn" id="nlg-zap-save" ${zapierSaving ? 'disabled' : ''}>${zapierSaving ? '⏳ Saving…' : '💾 Save Configuration'}</button>
</div>

<div style="background:#fff;border:1px solid #e0e0e0;border-radius:6px;padding:20px;margin-bottom:20px">
    <h3 style="margin-top:0">📋 Supported Payload Fields</h3>
    <table class="nlg-table">
    <thead><tr><th>Field</th><th>Type</th><th>Required</th><th>Description</th></tr></thead>
    <tbody>
        <tr><td><code>prompt</code></td><td>string</td><td>Yes*</td><td>Text to send to LLM</td></tr>
        <tr><td><code>url</code></td><td>string</td><td>Yes*</td><td>URL to fetch (for web_fetch tasks)</td></tr>
        <tr><td><code>task_type</code></td><td>string</td><td>No</td><td>zapier_task / chat / web_fetch / seo</td></tr>
        <tr><td><code>data</code></td><td>object</td><td>No</td><td>Arbitrary extra data passed through</td></tr>
        <tr><td><code>callback_url</code></td><td>string</td><td>No</td><td>Per-zap outbound override URL</td></tr>
    </tbody>
    </table>
    <p style="font-size:12px;color:#646970;margin-top:8px">* prompt or url required (or both)</p>
</div>

${log.length ? `
<div style="background:#fff;border:1px solid #e0e0e0;border-radius:6px;padding:20px">
    <h3 style="margin-top:0">📈 Recent Events (last ${log.length})</h3>
    <div class="nlg-table-wrap">
    <table class="nlg-table">
    <thead><tr><th>Direction</th><th>Task / Request ID</th><th>Type</th><th>Status</th><th>Time</th></tr></thead>
    <tbody>${log.map(e=>`<tr>
        <td>${e.direction==='inbound'?'⬇️ Inbound':'⬆️ Outbound'}</td>
        <td><code style="font-size:11px">${esc(e.request_id||'—')}</code></td>
        <td>${esc(e.task_type||'—')}</td>
        <td>${e.success!==undefined ? (e.success?'✅':'❌') : '⏳'}</td>
        <td>${esc(e.time||'')}</td>
    </tr>`).join('')}</tbody>
    </table></div>
</div>` : ''}`;
    }

    // Attach Zapier tab events (called from main attachEvents)
    function attachZapierEvents() {
        const reload = document.getElementById('nlg-zap-reload');
        if (reload) reload.addEventListener('click', loadZapierStatus);

        const test = document.getElementById('nlg-zap-test');
        if (test) test.addEventListener('click', testZapierInbound);

        const save = document.getElementById('nlg-zap-save');
        if (save) save.addEventListener('click', () => {
            const url    = document.getElementById('nlg-zap-outbound')?.value.trim();
            const secret = document.getElementById('nlg-zap-secret')?.value.trim();
            if (secret === '••••••••••••••••') { saveZapierConfig(url, ''); return; }
            saveZapierConfig(url, secret);
        });
    }

    // Expose to main dashboard
    window.NLG_Zapier = { render: renderZapier, attach: attachZapierEvents, load: loadZapierStatus };

})();
