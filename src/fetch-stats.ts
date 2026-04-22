import { Octokit } from "@octokit/rest"
import type { GitHubStats } from "./types"

const CONTRIBUTIONS_QUERY = `
  query($login: String!) {
    user(login: $login) {
      avatarUrl
      createdAt
      followers { totalCount }
      contributionsCollection {
        totalCommitContributions
        contributionCalendar {
          weeks {
            contributionDays {
              contributionCount
              date
            }
          }
        }
      }
      repositories(
        first: 100
        ownerAffiliations: OWNER
        orderBy: { field: STARGAZERS, direction: DESC }
      ) {
        totalCount
        nodes {
          stargazerCount
          primaryLanguage { name }
        }
      }
    }
  }
`

export async function fetchGitHubStats(username: string, accessToken: string): Promise<GitHubStats> {
  const octokit = new Octokit({ auth: accessToken || undefined })

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = await octokit.graphql<any>(CONTRIBUTIONS_QUERY, { login: username })
    return parseGraphQLStats(username, data.user)
  } catch {
    return fetchREST(username, octokit)
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseGraphQLStats(username: string, user: any): GitHubStats {
  const repos = user.repositories.nodes
  const totalRepos: number = user.repositories.totalCount
  const totalStars: number = repos.reduce(
    (s: number, r: { stargazerCount: number }) => s + r.stargazerCount, 0
  )

  const langCounts: Record<string, number> = {}
  for (const repo of repos) {
    const lang: string | undefined = repo.primaryLanguage?.name
    if (lang) langCounts[lang] = (langCounts[lang] ?? 0) + 1
  }
  const topLanguages = Object.entries(langCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([lang]) => lang)

  const allDays: Array<{ contributionCount: number; date: string }> =
    user.contributionsCollection.contributionCalendar.weeks
      .flatMap((w: { contributionDays: Array<{ contributionCount: number; date: string }> }) => w.contributionDays)
      .reverse()

  // Longest streak (chronological scan)
  let longestStreak = 0, tempStreak = 0
  for (const day of [...allDays].reverse()) {
    if (day.contributionCount > 0) { tempStreak++; longestStreak = Math.max(longestStreak, tempStreak) }
    else tempStreak = 0
  }

  // Current streak (newest first, skip today if 0)
  let currentStreak = 0
  const startIdx = allDays[0]?.contributionCount === 0 ? 1 : 0
  for (let i = startIdx; i < allDays.length; i++) {
    if (allDays[i].contributionCount > 0) currentStreak++
    else break
  }

  return {
    username,
    avatarUrl: user.avatarUrl,
    totalCommits: user.contributionsCollection.totalCommitContributions,
    currentStreak,
    longestStreak,
    totalRepos,
    totalStars,
    topLanguages,
    accountAgeDays: Math.floor((Date.now() - new Date(user.createdAt).getTime()) / 86400000),
    followers: user.followers.totalCount,
  }
}

async function fetchREST(username: string, octokit: Octokit): Promise<GitHubStats> {
  const { data: user } = await octokit.users.getByUsername({ username })
  const repos = await octokit.paginate(octokit.repos.listForUser, { username, per_page: 100, type: "owner" })
  const totalStars = repos.reduce((s, r) => s + (r.stargazers_count ?? 0), 0)
  const langCounts: Record<string, number> = {}
  for (const r of repos) if (r.language) langCounts[r.language] = (langCounts[r.language] ?? 0) + 1
  const topLanguages = Object.entries(langCounts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([l]) => l)

  return {
    username,
    avatarUrl: user.avatar_url,
    totalCommits: 0,
    currentStreak: 0,
    longestStreak: 0,
    totalRepos: repos.length,
    totalStars,
    topLanguages,
    accountAgeDays: Math.floor((Date.now() - new Date(user.created_at).getTime()) / 86400000),
    followers: user.followers,
  }
}
