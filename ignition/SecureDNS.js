const { buildModule } = require("@nomicfoundation/hardhat-ignition/modules");

module.exports = buildModule("SecureDNSModule", (m) => {
    const secureDNS = m.contract("SecureDNS");

    return { secureDNS };
});
