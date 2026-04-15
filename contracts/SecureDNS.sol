// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract SecureDNS {
    // Struct to store domain information
    struct Domain {
        string ip;          // IP address
        address owner;      // Owner of the domain
        uint timestamp;     // Time of registration or last update
    }

    // Mapping to store each domain
    mapping(string => Domain) public domains;

    // Events
    event DomainRegistered(string domain, address owner, string ip);
    event IPUpdated(string domain, string newIP);

    // Register a new domain
    function registerDomain(string memory _domain, string memory _ip) public {
        require(domains[_domain].owner == address(0), "Domain already registered");
        
        domains[_domain] = Domain({
            ip: _ip,
            owner: msg.sender,
            timestamp: block.timestamp
        });

        emit DomainRegistered(_domain, msg.sender, _ip);
    }

    // Update the IP of an existing domain
    function updateIP(string memory _domain, string memory _newIP) public {
        require(domains[_domain].owner == msg.sender, "Only the owner can update the IP");

        domains[_domain].ip = _newIP;
        domains[_domain].timestamp = block.timestamp;

        emit IPUpdated(_domain, _newIP);
    }

    // Resolve a domain to its IP address
    function resolveDomain(string memory _domain) public view returns (string memory) {
        require(domains[_domain].owner != address(0), "Domain not found");
        return domains[_domain].ip;
    }
}
