const http = require('http');
const fs = require('fs');
const path = require('path');

// Port 8083 for Official (simulating 127.0.0.1:80)
const OFFICIAL_PORT = 8083;
// Port 8082 for Fake/Hacker (simulating 127.0.0.2:80)
const FAKE_PORT = 8082;

const serveFile = (res, filePath, contentType) => {
    fs.readFile(filePath, (err, content) => {
        if (err) {
            res.writeHead(500);
            res.end(`Error loading ${filePath}: ${err.code}`);
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
        }
    });
};

// --- Official Server ---
const officialServer = http.createServer((req, res) => {
    console.log(`[OFFICIAL SERVER] Request received for: ${req.url}`);

    // Serve the official page for the root path
    if (req.url === '/' || req.url === '/index.html') {
        const filePath = path.join(__dirname, 'official', 'index.html');
        serveFile(res, filePath, 'text/html');
    } else {
        res.writeHead(404);
        res.end('404 Not Found');
    }
});

officialServer.listen(OFFICIAL_PORT, '127.0.0.1', () => {
    console.log(`✅ Official Bank Server running at: http://127.0.0.1:${OFFICIAL_PORT}/`);
    console.log(`   (Register this IP/Port in your Blockchain DNS for the legitimate site)`);
});

// --- Fake (Hacker) Server ---
const fakeServer = http.createServer((req, res) => {
    console.log(`[FAKE SERVER] Request received for: ${req.url}`);

    // Serve the fake phishing page for the root path
    if (req.url === '/' || req.url === '/index.html') {
        const filePath = path.join(__dirname, 'fake', 'index.html');
        serveFile(res, filePath, 'text/html');
    } else {
        res.writeHead(404);
        res.end('404 Not Found');
    }
});

fakeServer.listen(FAKE_PORT, '127.0.0.2', () => {
    console.log(`\n🚨 Fake (Hacker) Server running at: http://127.0.0.2:${FAKE_PORT}/`);
    console.log(`   (Use this IP/Port to simulate a DNS spoofing attack)`);
});
