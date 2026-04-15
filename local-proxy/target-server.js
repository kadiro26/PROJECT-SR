const http = require('http');

const PORT = 8081;

// This represents the final destination server running at some IP address (e.g. 127.0.0.1)
// The proxy will route traffic here once the blockchain resolves the domain.
const server = http.createServer((req, res) => {
    console.log(`[TARGET_SERVER] Received request for ${req.url} from host header: ${req.headers.host}`);

    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(`
        <html>
            <body style="font-family: sans-serif; text-align: center; margin-top: 50px;">
                <h1 style="color: #10b981;">Successfully Reached Decentralized Server!</h1>
                <p>Host requested: <b>${req.headers.host}</b></p>
                <p>This page is hosted on the target IP and served exclusively through the Secure DNS Proxy mechanism.</p>
            </body>
        </html>
    `);
});

server.listen(PORT, '127.0.0.1', () => {
    console.log(`Dummy target server running on http://127.0.0.1:${PORT}`);
});
