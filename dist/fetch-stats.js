"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fetchGitHubStats = fetchGitHubStats;
const rest_1 = require("@octokit/rest");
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
`;
async function fetchGitHubStats(username, accessToken) {
    const octokit = new rest_1.Octokit({ auth: accessToken || undefined });
    try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const data = await octokit.graphql(CONTRIBUTIONS_QUERY, { login: username });
        return parseGraphQLStats(username, data.user);
    }
    catch {
        return fetchREST(username, octokit);
    }
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseGraphQLStats(username, user) {
    const repos = user.repositories.nodes;
    const totalRepos = user.repositories.totalCount;
    const totalStars = repos.reduce((s, r) => s + r.stargazerCount, 0);
    const langCounts = {};
    for (const repo of repos) {
        const lang = repo.primaryLanguage?.name;
        if (lang)
            langCounts[lang] = (langCounts[lang] ?? 0) + 1;
    }
    const topLanguages = Object.entries(langCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([lang]) => lang);
    const allDays = user.contributionsCollection.contributionCalendar.weeks
        .flatMap((w) => w.contributionDays)
        .reverse();
    // Longest streak (chronological scan)
    let longestStreak = 0, tempStreak = 0;
    for (const day of [...allDays].reverse()) {
        if (day.contributionCount > 0) {
            tempStreak++;
            longestStreak = Math.max(longestStreak, tempStreak);
        }
        else
            tempStreak = 0;
    }
    // Current streak (newest first, skip today if 0)
    let currentStreak = 0;
    const startIdx = allDays[0]?.contributionCount === 0 ? 1 : 0;
    for (let i = startIdx; i < allDays.length; i++) {
        if (allDays[i].contributionCount > 0)
            currentStreak++;
        else
            break;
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
    };
}
async function fetchREST(username, octokit) {
    const { data: user } = await octokit.users.getByUsername({ username });
    const repos = await octokit.paginate(octokit.repos.listForUser, { username, per_page: 100, type: "owner" });
    const totalStars = repos.reduce((s, r) => s + (r.stargazers_count ?? 0), 0);
    const langCounts = {};
    for (const r of repos)
        if (r.language)
            langCounts[r.language] = (langCounts[r.language] ?? 0) + 1;
    const topLanguages = Object.entries(langCounts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([l]) => l);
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
    };
}
