const express = require('express');
const { ethers } = require('ethers');
const fs = require('fs');
const path = require('path');
const rateLimit = require('express-rate-limit');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// Basic Rate Limiting
const limiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 10, // Limit each IP to 10 requests per `window` (here, per 1 minute)
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later.' }
});
app.use((req, res, next) => {
    // Resolver calls can spike due to browser retries/proxy flow.
    // Keep rate limiting for write and dashboard APIs.
    if (req.path.startsWith('/resolve/')) return next();
    return limiter(req, res, next);
});

// Configuration
const RPC_URL = "http://127.0.0.1:7545"; // Ganache default port
const DEFAULT_CONTRACT_ADDRESS = "0xe78A0F7E598Cc8b0Bb87894B0F60dD2a88d6a8Ab";
const DEPLOYED_ADDRESSES_PATH = path.join(__dirname, '../ignition/deployments/chain-1337/deployed_addresses.json');
// Ganache deterministic key for account 0
const PRIVATE_KEY = "0x4f3edf983ac636a65a842ce7c78d9aa706d3b113bce9c46f30d7d21715b23b1d";

const getContractAddress = () => {
    if (process.env.CONTRACT_ADDRESS) return process.env.CONTRACT_ADDRESS;
    try {
        const deployedAddresses = JSON.parse(fs.readFileSync(DEPLOYED_ADDRESSES_PATH, 'utf8'));
        return deployedAddresses["SecureDNSModule#SecureDNS"] || DEFAULT_CONTRACT_ADDRESS;
    } catch {
        return DEFAULT_CONTRACT_ADDRESS;
    }
};

const CONTRACT_ADDRESS = getContractAddress();

// Setup Ethers connection
const provider = new ethers.JsonRpcProvider(RPC_URL);
const baseWallet = new ethers.Wallet(PRIVATE_KEY, provider);
const wallet = new ethers.NonceManager(baseWallet);

// Load Contract ABI
const contractJson = JSON.parse(fs.readFileSync('./backend/SecureDNS.json', 'utf8'));
const contract = new ethers.Contract(CONTRACT_ADDRESS, contractJson.abi, wallet);

const ensureContractDeployed = async () => {
    const code = await provider.getCode(CONTRACT_ADDRESS);
    if (!code || code === '0x') {
        throw new Error(`No contract code found at ${CONTRACT_ADDRESS}. Redeploy with Hardhat Ignition and restart backend.`);
    }
};

// Middleware for basic logging
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

// Helper for basic validation
const isValidDomain = (domain) => {
    return typeof domain === 'string' && domain.length > 0 && domain.includes('.');
};

const normalizeDomain = (domain) => {
    if (typeof domain !== 'string') return '';
    return domain.trim().toLowerCase().replace(/\.+$/, '');
};

const isValidIP = (ip) => {
    // Basic IP validation regex for testing
    const ipRegex = /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/;
    return ipRegex.test(ip);
};

// 1. Register a new domain
app.post('/register', async (req, res) => {
    try {
        await ensureContractDeployed();
        const domain = normalizeDomain(req.body.domain);
        const { ip } = req.body;

        if (!isValidDomain(domain) || !isValidIP(ip)) {
            return res.status(400).json({ error: "Invalid domain or IP format" });
        }

        // Check if domain is already registered
        const currentIp = await contract.resolveDomain(domain).catch(() => null);
        if (currentIp && currentIp !== "") {
            return res.status(400).json({ error: "Domain already registered" });
        }

        const tx = await contract.registerDomain(domain, ip);
        const receipt = await tx.wait();

        res.json({ message: "Domain registered successfully", transactionHash: receipt.hash });
    } catch (error) {
        console.error("Registration error:", error.message);
        res.status(500).json({ error: "Failed to register domain", details: error.shortMessage || error.message });
    }
});

// 2. Update domain IP
app.post('/update', async (req, res) => {
    try {
        await ensureContractDeployed();
        const domain = normalizeDomain(req.body.domain);
        const { ip } = req.body;

        if (!isValidDomain(domain) || !isValidIP(ip)) {
            return res.status(400).json({ error: "Invalid domain or IP format" });
        }

        const tx = await contract.updateIP(domain, ip);
        const receipt = await tx.wait();

        res.json({ message: "Domain IP updated successfully", transactionHash: receipt.hash });
    } catch (error) {
        console.error("Update error:", error.message);
        res.status(500).json({ error: "Failed to update IP", details: error.shortMessage || error.message });
    }
});

// 2b. Attempt to Update domain IP (Unauthorized - for testing)
app.post('/update-unauthorized', async (req, res) => {
    try {
        await ensureContractDeployed();
        const domain = normalizeDomain(req.body.domain);
        const { ip } = req.body;

        if (!isValidDomain(domain) || !isValidIP(ip)) {
            return res.status(400).json({ error: "Invalid domain or IP format" });
        }

        // Create a random wallet to simulate an attacker
        const randomWallet = ethers.Wallet.createRandom().connect(provider);
        const unauthorizedContract = new ethers.Contract(CONTRACT_ADDRESS, contractJson.abi, randomWallet);

        // This should fail because the random wallet does not own the domain and has no ether for gas
        const tx = await unauthorizedContract.updateIP(domain, ip);
        const receipt = await tx.wait();

        res.json({ message: "Domain IP updated successfully", transactionHash: receipt.hash });
    } catch (error) {
        // We expect this to fail smoothly
        res.status(403).json({ error: "Unauthorized update blocked", details: error.shortMessage || error.message });
    }
});

// 3. Resolve a domain
app.get('/resolve/:domain', async (req, res) => {
    try {
        await ensureContractDeployed();
        const domain = normalizeDomain(req.params.domain);

        if (!isValidDomain(domain)) {
            return res.status(400).json({ error: "Invalid domain format" });
        }

        const ip = await contract.resolveDomain(domain);
        if (!ip || !ip.trim()) {
            return res.status(404).json({ error: "Domain not found" });
        }
        res.json({ domain, ip });
    } catch (error) {
        // Known revert message from contract when domain is not found
        if (error.message.includes("Domain not found")) {
            return res.status(404).json({ error: "Domain not found" });
        }
        console.error("Resolve error:", error.message);
        res.status(500).json({ error: "Failed to resolve domain" });
    }
});

// 4. API to Get All Domains
app.get('/api/domains', async (req, res) => {
    try {
        await ensureContractDeployed();
        const registeredFilter = contract.filters.DomainRegistered();
        const registeredLogs = await contract.queryFilter(registeredFilter);

        const domainsMap = new Map();

        for (let log of registeredLogs) {
            const domainName = log.args[0];
            if (!domainsMap.has(domainName)) {
                // Fetch latest state from contract once per domain
                const domainInfo = await contract.domains(domainName);
                domainsMap.set(domainName, {
                    domain: domainName,
                    ip: domainInfo.ip,
                    owner: domainInfo.owner,
                    timestamp: Number(domainInfo.timestamp)
                });
            }
        }
        res.json(Array.from(domainsMap.values()));
    } catch (error) {
        console.error("Domains fetch error:", error.message);
        res.status(500).json({ error: "Failed to fetch domains" });
    }
});

// 5. API to Get Action Logs
app.get('/api/logs', async (req, res) => {
    try {
        await ensureContractDeployed();
        const registeredFilter = contract.filters.DomainRegistered();
        const updatedFilter = contract.filters.IPUpdated();

        const registeredLogs = await contract.queryFilter(registeredFilter);
        const updatedLogs = await contract.queryFilter(updatedFilter);

        const logs = [
            ...registeredLogs.map(log => ({
                event: 'DomainRegistered',
                domain: log.args[0],
                owner: log.args[1],
                ip: log.args[2],
                blockNumber: log.blockNumber,
                transactionHash: log.transactionHash
            })),
            ...updatedLogs.map(log => ({
                event: 'IPUpdated',
                domain: log.args[0],
                ip: log.args[1],
                blockNumber: log.blockNumber,
                transactionHash: log.transactionHash
            }))
        ];

        // Sort by blockNumber descending
        logs.sort((a, b) => b.blockNumber - a.blockNumber);
        res.json(logs);
    } catch (error) {
        console.error("Logs fetch error:", error.message);
        res.status(500).json({ error: "Failed to fetch logs" });
    }
});

const PORT = 3000;
app.listen(PORT, async () => {
    console.log(`Backend Resolver running on port ${PORT}`);
    try {
        await ensureContractDeployed();
        console.log(`Using SecureDNS contract at ${CONTRACT_ADDRESS}`);
    } catch (error) {
        console.error(`Contract check failed: ${error.message}`);
    }
});
