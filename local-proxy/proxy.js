const http = require('http');
const httpProxy = require('http-proxy');

// We configure our blockchain backend URL
const BACKEND_RESOLVER_URL = 'http://localhost:3000/resolve';

// In-memory cache for resolved IPs
const dnsCache = new Map();

// Create a proxy server with custom application logic
const proxy = httpProxy.createProxyServer({});

// Listen on port 8080 as our local DNS Proxy
const server = http.createServer(async (req, res) => {
    // Determine the requested host
    const rawHost = req.headers.host || '';
    const host = rawHost.split(':')[0].trim().toLowerCase().replace(/\.+$/, '');

    // We only intercept specific TLDs for our Blockchain DNS, like .test, .web, .crypto, .chain
    if (host.endsWith('.test') || host.endsWith('.web') || host.endsWith('.crypto') || host.endsWith('.chain')) {
        console.log(`[PROXY] Intercepting request for blockchain domain: ${host}`);

        try {
            let targetIp = null;

            // 1. Check Cache
            if (dnsCache.has(host)) {
                targetIp = dnsCache.get(host);
                console.log(`[PROXY] Cache HIT for ${host} -> Target IP: ${targetIp}`);
            } else {
                // 2. Fetch from backend if not in cache
                console.log(`[PROXY] Cache MISS for ${host}, querying backend...`);
                // Ask our backend to resolve this domain against the smart contract
                const response = await fetch(`${BACKEND_RESOLVER_URL}/${host}`);

                if (!response.ok) {
                    const backendError = await response.json().catch(() => ({}));
                    const errorMessage = backendError.error || `Resolver returned ${response.status}`;
                    console.error(`[PROXY] Resolver failed for ${host}: ${response.status} ${errorMessage}`);
                    res.writeHead(response.status === 404 ? 404 : 502, { 'Content-Type': 'text/plain' });
                    res.end(`Blockchain DNS: ${errorMessage}`);
                    return;
                }

                const data = await response.json();
                targetIp = data.ip;
                console.log(`[PROXY] Resolved ${host} -> Target IP: ${targetIp}`);

                // Save to cache
                dnsCache.set(host, targetIp);
            }

            // Forward the web request to the resolved IP
            // Map 127.0.0.1 to the Official Server on port 8083
            // Map 127.0.0.2 to the Fake Server on port 8082
            // Map 192.168.1.13 to the Dashboard on port 3000
            let targetUrl = `http://${targetIp}:80`;
            if (targetIp === '127.0.0.1') targetUrl = `http://${targetIp}:8083`;
            if (targetIp === '127.0.0.2') targetUrl = `http://${targetIp}:8082`;
            if (targetIp === '192.168.1.13') targetUrl = `http://${targetIp}:3000`;

            // Rewrite the host header if needed, but we keep the original for the target to know
            // proxy options
            proxy.web(req, res, { target: targetUrl }, (e) => {
                console.error(`[PROXY] Failed to reach target IP ${targetUrl}:`, e.message);
                res.writeHead(502);
                res.end('Blockchain DNS: Bad Gateway (Target IP Unreachable)');
            });

        } catch (error) {
            console.error(`[PROXY] Resolver error:`, error.message);
            res.writeHead(500);
            res.end('Blockchain DNS: Resolver Backend Error');
        }
    } else {
        // If it's a normal domain (like google.com) and the user has this proxy set system-wide,
        // we can theoretically forward it normally. For safety, we block non-blockchain domains here.
        console.log(`[PROXY] Ignoring standard domain: ${host}`);
        res.writeHead(403);
        res.end('Blockchain DNS Proxy: Please only use for .test, .web, .crypto, .chain domains.');
    }
});

console.log("Local Blockchain DNS Proxy running on http://localhost:8080");
server.listen(8080);
