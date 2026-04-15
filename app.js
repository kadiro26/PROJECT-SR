document.addEventListener('DOMContentLoaded', () => {
    // Tab Navigation
    const tabs = document.querySelectorAll('.nav-item');
    const contents = document.querySelectorAll('.tab-content');
    const pageTitle = document.getElementById('page-title');
    const pageSubtitle = document.getElementById('page-subtitle');

    const TITLES = {
        'overview': { title: 'Network Overview', sub: 'Real-time mapping of Web3 Domain Registrations.' },
        'logs': { title: 'Security Logs', sub: 'Immutable audit trail from the blockchain.' },
        'test': { title: 'Network Simulator', sub: 'Test functionality and security boundary constraints.' }
    };

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            contents.forEach(c => c.classList.remove('active'));

            tab.classList.add('active');
            const targetId = tab.getAttribute('data-tab');
            document.getElementById(targetId).classList.add('active');

            pageTitle.textContent = TITLES[targetId].title;
            pageSubtitle.textContent = TITLES[targetId].sub;

            if (targetId === 'overview') fetchDomains();
            if (targetId === 'logs') fetchLogs();
        });
    });

    // Data Loaders
    async function fetchDomains() {
        const loader = document.getElementById('domains-loader');
        const tbody = document.getElementById('domains-body');

        loader.style.display = 'flex';
        tbody.innerHTML = '';

        try {
            const response = await fetch('/api/domains');
            const data = await response.json();

            data.forEach(d => {
                const date = new Date(d.timestamp * 1000).toLocaleString();
                tbody.innerHTML += `
                    <tr>
                        <td style="font-weight:600; color:white;">${d.domain}</td>
                        <td><span class="badge ${d.ip.startsWith('10.') ? 'badge-blue' : 'badge-green'}">${d.ip}</span></td>
                        <td class="mono">${d.owner}</td>
                        <td class="mono">${date}</td>
                    </tr>
                `;
            });
            if (data.length === 0) {
                tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:#94a3b8;">No domains registered yet.</td></tr>`;
            }
        } catch (e) {
            console.error(e);
            tbody.innerHTML = `<tr><td colspan="4" style="color:#ef4444;text-align:center;">Failed to load data.</td></tr>`;
        } finally {
            loader.style.display = 'none';
        }
    }

    async function fetchLogs() {
        const loader = document.getElementById('logs-loader');
        const tbody = document.getElementById('logs-body');

        loader.style.display = 'flex';
        tbody.innerHTML = '';

        try {
            const response = await fetch('/api/logs');
            const data = await response.json();

            data.forEach(log => {
                const badgeClass = log.event === 'DomainRegistered' ? 'badge-green' : 'badge-blue';
                const targetText = log.event === 'DomainRegistered' ? log.owner : log.ip;

                tbody.innerHTML += `
                    <tr>
                        <td><span class="badge ${badgeClass}">${log.event}</span></td>
                        <td style="font-weight:600;">${log.domain}</td>
                        <td class="mono">${targetText}</td>
                        <td class="mono" style="font-size:0.8rem;" title="${log.transactionHash}">${log.transactionHash.substring(0, 16)}...</td>
                    </tr>
                `;
            });
            if (data.length === 0) {
                tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:#94a3b8;">No events detected.</td></tr>`;
            }
        } catch (e) {
            console.error(e);
        } finally {
            loader.style.display = 'none';
        }
    }

    // Export CSV
    document.getElementById('export-btn').addEventListener('click', async () => {
        try {
            const response = await fetch('/api/domains');
            const data = await response.json();
            if (!data || data.length === 0) return alert('No data to export!');

            const headers = ['Domain', 'IP Address', 'Owner Address', 'Timestamp'];
            const rows = data.map(d => [d.domain, d.ip, d.owner, new Date(d.timestamp * 1000).toISOString()]);

            let csvContent = "data:text/csv;charset=utf-8,"
                + headers.join(",") + "\n"
                + rows.map(e => e.join(",")).join("\n");

            const encodedUri = encodeURI(csvContent);
            const link = document.createElement("a");
            link.setAttribute("href", encodedUri);
            link.setAttribute("download", "secure_dns_report.csv");
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (e) {
            alert('Export failed!');
        }
    });

    // Simulator Console output logic
    const consoleOut = document.getElementById('test-output');
    function logToConsole(msg, type = 'info') {
        const span = document.createElement('span');
        const time = new Date().toLocaleTimeString();
        span.innerText = `\n[${time}] ${msg}`;
        if (type === 'error') span.className = 'out-error';
        if (type === 'success') span.className = 'out-success';
        consoleOut.appendChild(span);
        consoleOut.scrollTop = consoleOut.scrollHeight;
    }

    async function apiCall(endpoint, payload) {
        const allowedTlds = ['.chain', '.crypto', '.web', '.test'];
        if (!payload?.domain || !allowedTlds.some(tld => payload.domain.toLowerCase().endsWith(tld))) {
            logToConsole(`Error: Domain must end with one of ${allowedTlds.join(', ')}`, 'error');
            return;
        }

        logToConsole(`Sending POST to ${endpoint} with ${JSON.stringify(payload)}`);
        try {
            const res = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!res.ok) {
                logToConsole(`Error: ${data.error} - ${data.details || ''}`, 'error');
            } else {
                logToConsole(`Success: ${data.message} ${data.transactionHash ? '(Tx: ' + data.transactionHash + ')' : ''}`, 'success');
            }
        } catch (e) {
            logToConsole(`Exception: ${e.message}`, 'error');
        }
    }

    document.getElementById('btn-register').addEventListener('click', () => {
        apiCall('/register', {
            domain: document.getElementById('action-domain').value,
            ip: document.getElementById('action-ip').value
        });
    });

    document.getElementById('btn-update').addEventListener('click', () => {
        apiCall('/update', {
            domain: document.getElementById('action-domain').value,
            ip: document.getElementById('action-ip').value
        });
    });

    document.getElementById('btn-attack').addEventListener('click', () => {
        logToConsole('⚠️ INITIALIZING UNAUTHORIZED OVERRIDE ATTACK...', 'error');
        apiCall('/update-unauthorized', {
            domain: document.getElementById('attacker-domain').value,
            ip: document.getElementById('attacker-ip').value
        });
    });

    // Init
    fetchDomains();
});
