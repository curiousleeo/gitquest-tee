"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSignerAddress = getSignerAddress;
exports.buildPayload = buildPayload;
exports.signStats = signStats;
const ethers_1 = require("ethers");
// ethers v6: fromPhrase and createRandom both return HDNodeWallet
let _wallet = null;
function getWallet() {
    if (_wallet)
        return _wallet;
    const mnemonic = process.env.MNEMONIC;
    if (mnemonic) {
        // Inside EigenCloud TEE — MNEMONIC is injected by the enclave
        _wallet = ethers_1.ethers.Wallet.fromPhrase(mnemonic);
        console.log(`[TEE] Enclave wallet loaded: ${_wallet.address}`);
    }
    else {
        // Local dev — generate ephemeral wallet (not persisted across restarts)
        _wallet = ethers_1.ethers.Wallet.createRandom();
        console.warn(`[DEV] No MNEMONIC — using ephemeral wallet: ${_wallet.address}`);
        console.warn(`[DEV] Set TEE_SIGNER_ADDRESS=${_wallet.address} in your .env.local`);
    }
    return _wallet;
}
function getSignerAddress() {
    return getWallet().address;
}
// Deterministic stringify — key order must match exactly on the verifier side
function buildPayload(stats, timestamp) {
    return JSON.stringify({ stats, timestamp }, (_, val) => {
        if (val && typeof val === "object" && !Array.isArray(val)) {
            return Object.keys(val).sort().reduce((acc, k) => {
                acc[k] = val[k];
                return acc;
            }, {});
        }
        return val;
    });
}
async function signStats(stats, timestamp) {
    const payload = buildPayload(stats, timestamp);
    return getWallet().signMessage(payload);
}
