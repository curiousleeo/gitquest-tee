import { ethers } from "ethers"
import type { GitHubStats } from "./types"

// ethers v6: fromPhrase and createRandom both return HDNodeWallet
let _wallet: ethers.HDNodeWallet | null = null

function getWallet(): ethers.HDNodeWallet {
  if (_wallet) return _wallet

  const mnemonic = process.env.MNEMONIC
  if (mnemonic) {
    // Inside EigenCloud TEE — MNEMONIC is injected by the enclave
    _wallet = ethers.Wallet.fromPhrase(mnemonic)
    console.log(`[TEE] Enclave wallet loaded: ${_wallet.address}`)
  } else {
    // Local dev — generate ephemeral wallet (not persisted across restarts)
    _wallet = ethers.Wallet.createRandom()
    console.warn(`[DEV] No MNEMONIC — using ephemeral wallet: ${_wallet.address}`)
    console.warn(`[DEV] Set TEE_SIGNER_ADDRESS=${_wallet.address} in your .env.local`)
  }

  return _wallet
}

export function getSignerAddress(): string {
  return getWallet().address
}

// Deterministic stringify — key order must match exactly on the verifier side
export function buildPayload(stats: GitHubStats, timestamp: number): string {
  return JSON.stringify(
    { stats, timestamp },
    (_, val) => {
      if (val && typeof val === "object" && !Array.isArray(val)) {
        return Object.keys(val as object).sort().reduce((acc: Record<string, unknown>, k) => {
          acc[k] = (val as Record<string, unknown>)[k]
          return acc
        }, {})
      }
      return val
    }
  )
}

export async function signStats(stats: GitHubStats, timestamp: number): Promise<string> {
  const payload = buildPayload(stats, timestamp)
  return getWallet().signMessage(payload)
}
