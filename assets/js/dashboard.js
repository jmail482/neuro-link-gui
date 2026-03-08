/* Neuro Link GUI — dashboard.js  v1.0.0 */
(function () {
    'use strict';

    const API   = window.NLG.api;
    const NONCE = window.NLG.nonce;
    const root  = document.getElementById('nlg-root');

    // ── State ─────────────────────────────────────────────────────────────────
    let activeTab    = 'tasks';
    let taskFilter   = '';
    let tasks        = [];
    let health       = [];
    let metricsSummary = [];
    let fetchResult  = null;
    let fetchLoading = false;
    let loadingTabs  = new Set();
    let errorMsg     = '';

    // ── API helpers ───────────────────────────────────────────────────────────
    async function apiFetch(path, opts = {}) {
        const res = await fetch(API + path, {
            headers: { 'X-WP-Nonce': NONCE, 'Content-Type': 'application/json', ...( opts.headers || {} ) },
            ...opts,
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
    }

    async function loadTasks() {
        loadingTabs.add('tasks');
        render();
        try {
            const qs = taskFilter ? '?status=' + encodeURIComponent(taskFilter) : '';
            tasks = await apiFetch('/tasks' + qs);
        } catch (e) { errorMsg = 'Could not load tasks: ' + e.message; }
        loadingTabs.delete('tasks');
        render();
    }

    async function loadHealth() {
        loadingTabs.add('health');
        render();
        try { health = await apiFetch('/provider-health'); }
        catch (e) { errorMsg = 'Could not load provider health: ' + e.message; }
        loadingTabs.delete('health');
        render();
    }

    async function loadMetrics() {
        loadingTabs.add('metrics');
        render();
        try { metricsSummary = await apiFetch('/metrics-summary'); }
        catch (e) { errorMsg = 'Could not load metrics: ' + e.message; }
        loadingTabs.delete('metrics');
        render();
    }

    async function retryTask(id) {
        try { await apiFetch('/tasks/' + id + '/retry', { method: 'POST' }); loadTasks(); }
        catch (e) { errorMsg = 'Retry failed: ' + e.message; render(); }
    }

    async function cancelTask(id) {
        try { await apiFetch('/tasks/' + id + '/cancel', { method: 'POST' }); loadTasks(); }
        catch (e) { errorMsg = 'Cancel failed: ' + e.message; render(); }
    }

    async function doWebFetch(url, prompt) {
        fetchLoading = true; fetchResult = null; render();
        try {
            fetchResult = await apiFetch('/web-fetch', {
                method: 'POST',
                body: JSON.stringify({ url, prompt }),
            });
        } catch (e) { fetchResult = { success: false, error: e.message }; }
        fetchLoading = false; render();
    }

    // ── Render ────────────────────────────────────────────────────────────────
    function render() {
        root.innerHTML = buildHTML();
        attachEvents();
    }

    function buildHTML() {
        const pending     = tasks.filter(t => t.status === 'pending').length;
        const failed      = tasks.filter(t => ['failed','dead_letter'].includes(t.status)).length;
        const completed   = tasks.filter(t => t.status === 'completed').length;
        const running     = tasks.filter(t => ['running','leased'].includes(t.status)).length;

        return `
<div class="nlg-header">
    <span class="dashicons dashicons-networking" style="font-size:26px;color:#2271b1"></span>
    <h1>Neuro Link Dashboard</h1>
    <span class="nlg-badge">v${window.NLG && window.NLG.ver ? window.NLG.ver : '1.0'}</span>
</div>

${errorMsg ? `<div class="nlg-error">${esc(errorMsg)} <button id="nlg-clear-err" style="float:right;cursor:pointer;background:none;border:none;color:#cc1818">✕</button></div>` : ''}

<div class="nlg-stats">
    <div class="nlg-stat-card"><div class="nlg-stat-val">${tasks.length}</div><div class="nlg-stat-label">Total Tasks</div></div>
    <div class="nlg-stat-card ok"><div class="nlg-stat-val">${completed}</div><div class="nlg-stat-label">Completed</div></div>
    <div class="nlg-stat-card"><div class="nlg-stat-val" style="color:#2271b1">${pending}</div><div class="nlg-stat-label">Pending</div></div>
    <div class="nlg-stat-card warn"><div class="nlg-stat-val">${running}</div><div class="nlg-stat-label">Running</div></div>
    <div class="nlg-stat-card error"><div class="nlg-stat-val">${failed}</div><div class="nlg-stat-label">Failed</div></div>
</div>

<div class="nlg-tabs">
    ${['tasks','health','metrics','fetch'].map(t => `<button class="nlg-tab ${activeTab===t?'active':''}" data-tab="${t}">${tabLabel(t)}</button>`).join('')}
</div>

${activeTab === 'tasks'   ? renderTasks()   : ''}
${activeTab === 'health'  ? renderHealth()  : ''}
${activeTab === 'metrics' ? renderMetrics() : ''}
${activeTab === 'fetch'   ? renderFetch()   : ''}
        `;
    }

    function tabLabel(t) {
        return { tasks:'📋 Tasks', health:'🔌 Provider Health', metrics:'📊 Metrics', fetch:'🌐 Web Fetch' }[t];
    }

    // ── Tab renderers ─────────────────────────────────────────────────────────

    function renderTasks() {
        if (loadingTabs.has('tasks')) return '<p class="nlg-loading">⏳ Loading tasks…</p>';
        const rows = tasks.length ? tasks.map(t => `
<tr>
    <td title="${esc(t.request_id)}">${esc(t.request_id.substr(0,8))}…</td>
    <td>${esc(t.task_type)}</td>
    <td><span class="nlg-status ${esc(t.status)}">${esc(t.status)}</span></td>
    <td>${esc(t.provider_used||'—')}</td>
    <td>${esc(t.model_used||'—')}</td>
    <td>${t.attempt_count}/${t.max_attempts}</td>
    <td title="${esc(t.error_message||'')}">${esc((t.error_message||'').substr(0,40))}</td>
    <td>${esc(t.created_at||'')}</td>
    <td>
        ${['failed','dead_letter'].includes(t.status) ? `<button class="nlg-action-btn nlg-retry" data-id="${esc(t.request_id)}">↺ Retry</button>` : ''}
        ${['running','leased','pending'].includes(t.status) ? `<button class="nlg-action-btn danger nlg-cancel" data-id="${esc(t.request_id)}">✕ Cancel</button>` : ''}
    </td>
</tr>`).join('') : '<tr><td colspan="9" class="nlg-empty">No tasks found.</td></tr>';

        return `
<div class="nlg-toolbar">
    <select id="nlg-filter">
        <option value="">All statuses</option>
        ${['pending','leased','running','completed','failed','dead_letter','cancelled'].map(s=>`<option value="${s}" ${taskFilter===s?'selected':''}>${s}</option>`).join('')}
    </select>
    <button class="nlg-btn" id="nlg-reload-tasks">⟳ Refresh</button>
</div>
<div class="nlg-table-wrap">
<table class="nlg-table">
<thead><tr><th>ID</th><th>Type</th><th>Status</th><th>Provider</th><th>Model</th><th>Attempts</th><th>Error</th><th>Created</th><th>Actions</th></tr></thead>
<tbody>${rows}</tbody>
</table></div>`;
    }

    function renderHealth() {
        if (loadingTabs.has('health')) return '<p class="nlg-loading">⏳ Loading provider health…</p>';
        if (!health.length) return '<p class="nlg-empty">No provider health data yet. Run some tasks first.</p>';
        const rows = health.map(h => `
<tr>
    <td><strong>${esc(h.provider)}</strong></td>
    <td><span class="nlg-status ${esc(h.state)}">${esc(h.state)}</span></td>
    <td>${esc(h.failure_count)}</td>
    <td>${esc(h.cooldown_until||'—')}</td>
    <td>${esc(h.last_success_at||'—')}</td>
    <td>${esc(h.last_failure_at||'—')}</td>
</tr>`).join('');
        return `
<div class="nlg-toolbar"><button class="nlg-btn" id="nlg-reload-health">⟳ Refresh</button></div>
<div class="nlg-table-wrap">
<table class="nlg-table">
<thead><tr><th>Provider</th><th>State</th><th>Failures</th><th>Cooldown Until</th><th>Last Success</th><th>Last Failure</th></tr></thead>
<tbody>${rows}</tbody>
</table></div>`;
    }

    function renderMetrics() {
        if (loadingTabs.has('metrics')) return '<p class="nlg-loading">⏳ Loading metrics…</p>';
        if (!metricsSummary.length) return '<p class="nlg-empty">No metrics recorded yet.</p>';
        const rows = metricsSummary.map(m => {
            const rate = m.total_requests > 0 ? ((m.successes / m.total_requests) * 100).toFixed(1) : '0.0';
            return `<tr>
    <td><strong>${esc(m.provider)}</strong></td>
    <td>${esc(m.total_requests)}</td>
    <td>${esc(m.successes)}</td>
    <td>${rate}%</td>
    <td>${esc(m.avg_latency_ms)} ms</td>
</tr>`;
        }).join('');
        return `
<div class="nlg-toolbar"><button class="nlg-btn" id="nlg-reload-metrics">⟳ Refresh</button></div>
<div class="nlg-table-wrap">
<table class="nlg-table">
<thead><tr><th>Provider</th><th>Total Requests</th><th>Successes</th><th>Success Rate</th><th>Avg Latency</th></tr></thead>
<tbody>${rows}</tbody>
</table></div>`;
    }

    function renderFetch() {
        const resultHTML = fetchLoading
            ? '<p class="nlg-loading">⏳ Fetching…</p>'
            : fetchResult
                ? fetchResult.success
                    ? `<strong>✅ Fetched ${esc(String(fetchResult.chars))} chars from ${esc(fetchResult.url)}</strong>
${fetchResult.analysis ? `\n\n📝 Analysis:\n${esc(fetchResult.analysis)}\n\n` : ''}
📄 Content:\n${esc(fetchResult.content)}`
                    : `❌ Error: ${esc(fetchResult.error)}`
                : '';
        return `
<div class="nlg-fetch-form">
    <label for="nlg-fetch-url">URL to fetch</label>
    <input type="url" id="nlg-fetch-url" placeholder="https://example.com" />
    <label for="nlg-fetch-prompt">Optional prompt (send content to LLM for analysis)</label>
    <textarea id="nlg-fetch-prompt" placeholder="Summarize the main points of this page…"></textarea>
    <button class="nlg-btn" id="nlg-fetch-go">🌐 Fetch</button>
    ${resultHTML ? `<div class="nlg-fetch-result">${resultHTML}</div>` : ''}
</div>`;
    }

    // ── Helpers ───────────────────────────────────────────────────────────────
    function esc(s) {
        return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    // ── Event attachment ──────────────────────────────────────────────────────
    function attachEvents() {
        // Tab switching
        root.querySelectorAll('.nlg-tab').forEach(btn => {
            btn.addEventListener('click', () => {
                activeTab = btn.dataset.tab;
                errorMsg  = '';
                if (activeTab === 'tasks'   && !tasks.length)         loadTasks();
                if (activeTab === 'health'  && !health.length)        loadHealth();
                if (activeTab === 'metrics' && !metricsSummary.length) loadMetrics();
                render();
            });
        });

        // Clear error
        const clearErr = root.querySelector('#nlg-clear-err');
        if (clearErr) clearErr.addEventListener('click', () => { errorMsg = ''; render(); });

        // Filter
        const filterEl = root.querySelector('#nlg-filter');
        if (filterEl) filterEl.addEventListener('change', () => { taskFilter = filterEl.value; loadTasks(); });

        // Reload buttons
        const reloadTasks = root.querySelector('#nlg-reload-tasks');
        if (reloadTasks) reloadTasks.addEventListener('click', loadTasks);

        const reloadHealth = root.querySelector('#nlg-reload-health');
        if (reloadHealth) reloadHealth.addEventListener('click', loadHealth);

        const reloadMetrics = root.querySelector('#nlg-reload-metrics');
        if (reloadMetrics) reloadMetrics.addEventListener('click', loadMetrics);

        // Task retry / cancel
        root.querySelectorAll('.nlg-retry').forEach(btn => {
            btn.addEventListener('click', () => retryTask(btn.dataset.id));
        });
        root.querySelectorAll('.nlg-cancel').forEach(btn => {
            btn.addEventListener('click', () => {
                if (confirm('Cancel task ' + btn.dataset.id + '?')) cancelTask(btn.dataset.id);
            });
        });

        // Web fetch
        const fetchBtn = root.querySelector('#nlg-fetch-go');
        if (fetchBtn) {
            fetchBtn.addEventListener('click', () => {
                const url    = (root.querySelector('#nlg-fetch-url')?.value || '').trim();
                const prompt = (root.querySelector('#nlg-fetch-prompt')?.value || '').trim();
                if (!url) { errorMsg = 'Please enter a URL.'; render(); return; }
                doWebFetch(url, prompt);
            });
        }
    }

    // ── Auto-refresh active tab every 30 s ───────────────────────────────────
    setInterval(() => {
        if (activeTab === 'tasks')   loadTasks();
        if (activeTab === 'health')  loadHealth();
        if (activeTab === 'metrics') loadMetrics();
    }, 30000);

    // ── Boot ─────────────────────────────────────────────────────────────────
    render();      // Draw skeleton immediately
    loadTasks();   // Then load data

})();
