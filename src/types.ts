export interface GitHubStats {
  username: string
  avatarUrl: string
  totalCommits: number
  currentStreak: number
  longestStreak: number
  totalRepos: number
  totalStars: number
  topLanguages: string[]
  accountAgeDays: number
  followers: number
}

export interface SignedStats {
  stats: GitHubStats
  signature: string
  signerAddress: string
  timestamp: number
}
