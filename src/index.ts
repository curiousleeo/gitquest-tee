import express from "express"
import cors from "cors"
import { fetchGitHubStats } from "./fetch-stats"
import { signStats, getSignerAddress } from "./sign"

const app = express()
const PORT = Number(process.env.PORT ?? 3001)

app.use(cors({
  origin: process.env.ALLOWED_ORIGIN ?? "http://localhost:3000",
}))
app.use(express.json())

// Health check — also exposes the signer address so clients can pin it
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    signerAddress: getSignerAddress(),
    mode: process.env.MNEMONIC ? "eigencloud-tee" : "local-dev",
  })
})

// Main endpoint: fetch GitHub stats inside the TEE and sign them
app.post("/verify-stats", async (req, res) => {
  const { username, accessToken } = req.body as { username?: string; accessToken?: string }

  if (!username || typeof username !== "string") {
    res.status(400).json({ error: "username required" })
    return
  }
  if (!accessToken || typeof accessToken !== "string") {
    res.status(400).json({ error: "accessToken required" })
    return
  }

  try {
    const stats = await fetchGitHubStats(username, accessToken)
    const timestamp = Date.now()
    const signature = await signStats(stats, timestamp)

    res.json({
      stats,
      signature,
      signerAddress: getSignerAddress(),
      timestamp,
    })
  } catch (err) {
    console.error("[TEE] fetch/sign failed:", err)
    res.status(500).json({ error: "Failed to fetch or sign stats" })
  }
})

app.listen(PORT, () => {
  console.log(`GitQuest TEE service on :${PORT}`)
  console.log(`Signer address: ${getSignerAddress()}`)
})
