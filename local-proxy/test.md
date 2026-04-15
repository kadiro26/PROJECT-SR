Ah! Using Kali Linux makes this a much more powerful academic demonstration!

Since your Blockchain DNS system uses a completely different resolution mechanism (the smart contract and the proxy) than traditional DNS (port 53 UDP), you can set up a brilliant comparative demonstration.

Here is exactly how you can set up the lab to use Kali Linux to show the attack succeeding on a traditional system, but failing on your Blockchain DNS.

The Lab Setup (Requires 2 or 3 Machines/VMs)
The Victim (Windows/Linux/Mac): The machine that browses the web.
The Attacker (Kali Linux): The machine that will perform the ARP Spoofing / DNS Spoofing.
The Servers (The code we just wrote): You can run the 

bank-simulation/server.js
 on either the Victim or a separate Web Server machine. Be sure you bind the server to 0.0.0.0 (not 127.0.0.1) so it's accessible on the network.
Phase 1: The Traditional DNS Vulnerability (The Attack)
First, you demonstrate how traditional DNS is fundamentally flawed.

On the Victim Machine:

Do not use your local proxy for this phase.
Add a static entry in your local hosts file (or a local DNS server) point bank.com to the Official Green Server IP (e.g., 192.168.1.50).
The Victim opens http://bank.com and sees the green site.
On the Kali Linux Machine:

Open a terminal and use ettercap or bettercap.
Create a spoofing file (e.g., spoof.txt for ettercap) with the rule: * A 192.168.1.66 (Assuming 192.168.1.66 is the IP of your Fake Red Server).
Run the MITM attack:
bash
ettercap -T -q -i eth0 -P dns_spoof -M arp:remote /Victim_IP// /Gateway_IP//
The Result (The Audience sees the flaw): The Victim Refreshes http://bank.com. Kali intercepts the UDP port 53 DNS request, replies with the Fake Red Server IP, and the Victim sees the red phishing site.

Phase 2: The Blockchain DNS Solution (The Defense)
Now, you introduce your project!

On the Victim Machine:

You turn on your 

proxy.js
 script.
You configure the Victim's browser to use the proxy (localhost:8080).
The victim types http://bank.chain.
What Happens Behind the Scenes (Why Kali fails):

Because the Victim is using a proxy, the browser does not send a traditional DNS request (UDP 53) over the network.
Instead, the browser sends an HTTP request (GET http://bank.chain) directly to the proxy.
The 

proxy.js
 script intercepts it, and queries the Backend (localhost:3000/resolve).
The Backend queries the Ethereum Smart Contract (which is encrypted and authenticated).
The Result (The Audience sees the security): Even though Kali Linux is still actively running ettercap and aggressively spoofing DNS packets on the network, it has absolutely no effect. Because your system bypassed traditional UDP DNS and used mathematical verification on the blockchain, the Victim sees the Green Official Site safely.

To prove the only way to change the IP is via cryptography, you then use your Dashboard to "Initialize Attack" (which fails the smart contract msg.sender check), proving that without the private key, the domain is impenetrable.

Does this flow make sense for your presentation?

If you want to do this, we need to modify the 

bank-simulation/server.js
 to bind to 0.0.0.0 instead of 127.0.x.x so Kali and the Victim can see the web pages across the network. Should I make that change?

