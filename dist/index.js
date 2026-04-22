"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const fetch_stats_1 = require("./fetch-stats");
const sign_1 = require("./sign");
const app = (0, express_1.default)();
const PORT = Number(process.env.PORT ?? 3001);
app.use((0, cors_1.default)({
    origin: process.env.ALLOWED_ORIGIN ?? "http://localhost:3000",
}));
app.use(express_1.default.json());
// Health check — also exposes the signer address so clients can pin it
app.get("/health", (_req, res) => {
    res.json({
        status: "ok",
        signerAddress: (0, sign_1.getSignerAddress)(),
        mode: process.env.MNEMONIC ? "eigencloud-tee" : "local-dev",
    });
});
// Main endpoint: fetch GitHub stats inside the TEE and sign them
app.post("/verify-stats", async (req, res) => {
    const { username, accessToken } = req.body;
    if (!username || typeof username !== "string") {
        res.status(400).json({ error: "username required" });
        return;
    }
    if (!accessToken || typeof accessToken !== "string") {
        res.status(400).json({ error: "accessToken required" });
        return;
    }
    try {
        const stats = await (0, fetch_stats_1.fetchGitHubStats)(username, accessToken);
        const timestamp = Date.now();
        const signature = await (0, sign_1.signStats)(stats, timestamp);
        res.json({
            stats,
            signature,
            signerAddress: (0, sign_1.getSignerAddress)(),
            timestamp,
        });
    }
    catch (err) {
        console.error("[TEE] fetch/sign failed:", err);
        res.status(500).json({ error: "Failed to fetch or sign stats" });
    }
});
app.listen(PORT, () => {
    console.log(`GitQuest TEE service on :${PORT}`);
    console.log(`Signer address: ${(0, sign_1.getSignerAddress)()}`);
});
