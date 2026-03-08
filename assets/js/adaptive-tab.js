
    // ── FreeGPT35 Tab (appended to dashboard.js) ─────────────────────────────

    // Extend tab list
    const TABS = ['tasks','health','metrics','fetch','adaptive'];

    function tabLabelFull(t) {
        return { tasks:'📋 Tasks', health:'🔌 Provider Health', metrics:'📊 Metrics', fetch:'🌐 Web Fetch', adaptive:'🧠 Adaptive (Dev)' }[t];
    }

    // Adaptive state
    let adaptiveStatus   = null;
    let comparisons      = [];
    let syntheticResult  = null;
    let compareResult    = null;
    let adaptiveLoading  = false;

    async function loadAdaptiveStatus() {
        try { adaptiveStatus = await apiFetch('/freegpt35/status'); } catch(e) {}
        try { comparisons = await apiFetch('/freegpt35/comparisons'); } catch(e) {}
        render();
    }

    async function toggleFreeGPT35(val) {
        try {
            adaptiveStatus = await apiFetch('/freegpt35/toggle', {
                method: 'POST', body: JSON.stringify({ enabled: val })
            });
            await loadAdaptiveStatus();
        } catch(e) { errorMsg = 'Toggle failed: ' + e.message; render(); }
    }

    async function runComparison(prompt, provider) {
        adaptiveLoading = true; compareResult = null; render();
        try { compareResult = await apiFetch('/freegpt35/compare', { method:'POST', body: JSON.stringify({ prompt, provider }) }); }
        catch(e) { compareResult = { success: false, error_message: e.message }; }
        adaptiveLoading = false; render();
    }

    async function generateSynthetic(topic, count) {
        adaptiveLoading = true; syntheticResult = null; render();
        try { syntheticResult = await apiFetch('/freegpt35/synthetic', { method:'POST', body: JSON.stringify({ topic, count }) }); }
        catch(e) { syntheticResult = { success: false, error: e.message }; }
        adaptiveLoading = false; render();
    }

    function renderAdaptive() {
        if (!adaptiveStatus) return '<p class="nlg-loading">⏳ Loading adaptive status…</p>';

        const enabled   = adaptiveStatus.enabled;
        const available = adaptiveStatus.available;
        const rel       = adaptiveStatus.reliability;
        const relColor  = rel >= 0.8 ? '#00a32a' : rel >= 0.5 ? '#dba617' : '#cc1818';

        const statusBar = `
<div style="background:#fff;border:1px solid #e0e0e0;border-radius:6px;padding:16px 20px;margin-bottom:20px;display:flex;gap:32px;align-items:center;flex-wrap:wrap">
    <div>
        <div style="font-size:12px;color:#646970;text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px">FreeGPT35 Toggle</div>
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:14px">
            <input type="checkbox" id="nlg-fg35-toggle" ${enabled ? 'checked' : ''} style="width:16px;height:16px">
            <span>${enabled ? '✅ Enabled (Dev Only)' : '⛔ Disabled'}</span>
        </label>
    </div>
    <div>
        <div style="font-size:12px;color:#646970;text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px">Server Status</div>
        <span class="nlg-status ${available ? 'completed' : 'failed'}">${available ? 'Online' : 'Offline'}</span>
    </div>
    <div>
        <div style="font-size:12px;color:#646970;text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px">Reliability (last 20)</div>
        <span style="font-size:20px;font-weight:700;color:${relColor}">${(rel*100).toFixed(0)}%</span>
    </div>
    <div>
        <div style="font-size:12px;color:#646970;text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px">Endpoint</div>
        <code style="font-size:12px">${esc(adaptiveStatus.url)}</code>
    </div>
    <div style="margin-left:auto">
        <button class="nlg-btn secondary" id="nlg-adaptive-reload">⟳ Refresh</button>
    </div>
</div>
<div style="background:#fff8e1;border:1px solid #ffe082;border-radius:4px;padding:10px 14px;margin-bottom:20px;font-size:13px">
    ⚠️ <strong>Dev Only:</strong> FreeGPT35 is for benchmarking and gap analysis only. Never enable in production. PII is automatically blocked.
</div>`;

        const comparePanel = `
<div style="background:#fff;border:1px solid #e0e0e0;border-radius:6px;padding:20px;margin-bottom:20px">
    <h3 style="margin-top:0">🔍 Ground Truth Comparison</h3>
    <p style="color:#646970;font-size:13px">Send the same prompt to your local model + FreeGPT35 and see the divergence score.</p>
    <select id="nlg-cmp-provider" style="padding:6px 10px;border:1px solid #8c8f94;border-radius:4px;margin-bottom:10px;font-size:13px">
        <option value="ollama">Ollama (local)</option>
        <option value="openai">OpenAI</option>
        <option value="anthropic">Anthropic</option>
    </select><br>
    <textarea id="nlg-cmp-prompt" style="width:100%;height:80px;padding:8px;border:1px solid #8c8f94;border-radius:4px;font-size:13px;box-sizing:border-box;margin-bottom:10px" placeholder="Enter prompt to compare…"></textarea><br>
    <button class="nlg-btn" id="nlg-cmp-run" ${!enabled || adaptiveLoading ? 'disabled' : ''}>▶ Run Comparison</button>
    ${adaptiveLoading ? '<span style="margin-left:12px;color:#646970;font-size:13px">⏳ Running…</span>' : ''}
    ${compareResult ? renderCompareResult() : ''}
</div>`;

        const syntheticPanel = `
<div style="background:#fff;border:1px solid #e0e0e0;border-radius:6px;padding:20px;margin-bottom:20px">
    <h3 style="margin-top:0">🧬 Synthetic Data Generator</h3>
    <p style="color:#646970;font-size:13px">Generate Q&A pairs to benchmark or pre-warm your local models.</p>
    <input id="nlg-syn-topic" type="text" style="padding:6px 10px;border:1px solid #8c8f94;border-radius:4px;margin-right:8px;font-size:13px;width:280px" placeholder="Topic, e.g. WordPress security">
    <input id="nlg-syn-count" type="number" min="1" max="10" value="5" style="padding:6px 10px;border:1px solid #8c8f94;border-radius:4px;margin-right:8px;font-size:13px;width:70px">
    <button class="nlg-btn" id="nlg-syn-run" ${!enabled || adaptiveLoading ? 'disabled' : ''}>Generate</button>
    ${syntheticResult ? renderSyntheticResult() : ''}
</div>`;

        const compHistoryPanel = comparisons.length ? `
<div style="background:#fff;border:1px solid #e0e0e0;border-radius:6px;padding:20px">
    <h3 style="margin-top:0">📈 Comparison History (last 50)</h3>
    <div class="nlg-table-wrap">
    <table class="nlg-table">
    <thead><tr><th>Provider</th><th>Divergence</th><th>Primary (ms)</th><th>Ref (ms)</th><th>Ref OK</th><th>Time</th></tr></thead>
    <tbody>${comparisons.map(c=>`<tr>
        <td>${esc(c.primary_provider)}</td>
        <td>${c.divergence_score !== null ? (parseFloat(c.divergence_score)*100).toFixed(1)+'%' : '—'}</td>
        <td>${esc(c.primary_latency||'—')}</td>
        <td>${esc(c.ref_latency||'—')}</td>
        <td>${c.ref_success ? '✅' : '❌'}</td>
        <td>${esc(c.created_at||'')}</td>
    </tr>`).join('')}</tbody>
    </table></div>
</div>` : '';

        return statusBar + comparePanel + syntheticPanel + compHistoryPanel;
    }

    function renderCompareResult() {
        if (!compareResult) return '';
        const c = compareResult.comparison || {};
        const div  = c.divergence !== null && c.divergence !== undefined ? (c.divergence*100).toFixed(1)+'%' : 'N/A';
        const divColor = c.divergence < 0.3 ? '#00a32a' : c.divergence < 0.6 ? '#dba617' : '#cc1818';
        return `<div style="margin-top:14px;padding:14px;background:#f6f7f7;border-radius:4px;font-size:13px">
            <strong>Primary response:</strong><br><pre style="white-space:pre-wrap;margin:4px 0 12px">${esc(compareResult.text||'(no response)')}</pre>
            <strong>Divergence score:</strong> <span style="color:${divColor};font-weight:700">${div}</span>
            ${c.ref_latency_ms ? ` &nbsp;|&nbsp; Ref latency: ${c.ref_latency_ms}ms` : ''}
            ${!c.ref_available ? '<br><em style="color:#646970">FreeGPT35 was not available for comparison.</em>' : ''}
        </div>`;
    }

    function renderSyntheticResult() {
        if (!syntheticResult) return '';
        if (!syntheticResult.success) return `<div class="nlg-error" style="margin-top:10px">${esc(syntheticResult.error)}</div>`;
        return `<div style="margin-top:14px">
            <strong>Generated ${syntheticResult.count} pairs for "${esc(syntheticResult.topic)}":</strong>
            <ol style="font-size:13px;margin-top:8px">${(syntheticResult.pairs||[]).map(p=>`
            <li style="margin-bottom:10px"><strong>Q:</strong> ${esc(p.question)}<br><strong>A:</strong> ${esc(p.answer)}</li>`).join('')}</ol>
        </div>`;
    }
