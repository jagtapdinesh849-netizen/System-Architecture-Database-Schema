const express = require('express');
const axios = require('axios');
const db = require('./db');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

const githubApi = axios.create({
    baseURL: 'https://api.github.com',
    headers: {
        ...(process.env.GITHUB_TOKEN && { Authorization: `token ${process.env.GITHUB_TOKEN}` }),
        'User-Agent': 'GitHub-Profile-Analyzer-ProductionEngine'
    },
    timeout: 10000
});

/**
 * FEATURE 1: Ingest, Process & Overwrite GitHub Profile Statistics
 * POST /api/profiles/:username
 */
app.post('/api/profiles/:username', async (req, res) => {
    const { username } = req.params;

    try {
        const [profileRes, reposRes] = await Promise.all([
            githubApi.get(`/users/${username}`),
            githubApi.get(`/users/${username}/repos?per_page=100&sort=updated`)
        ]);

        const profile = profileRes.data;
        const repos = reposRes.data;

        // CALCULATED INSIGHTS GENERATION ENGINE
        const languagesMap = {};
        repos.forEach(repo => {
            if (repo.language) {
                languagesMap[repo.language] = (languagesMap[repo.language] || 0) + 1;
            }
        });
        const topLanguages = Object.keys(languagesMap)
            .sort((a, b) => languagesMap[b] - languagesMap[a])
            .slice(0, 3)
            .join(', ');

        const createdDate = new Date(profile.created_at);
        const currentDate = new Date();
        const accountAgeYears = ((currentDate - createdDate) / (1000 * 60 * 60 * 24 * 365.25)).toFixed(2);

        // Weighted Engagement Formula = (Followers * 2.5) + (Public Repositories * 1.2)
        const engagementScore = ((profile.followers * 2.5) + (profile.public_repos * 1.2)).toFixed(2);

        const upsertQuery = `
            INSERT INTO github_profiles 
            (username, name, bio, location, public_repos, followers, following, engagement_score, top_languages, account_age_years)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
            name = VALUES(name),
            bio = VALUES(bio),
            location = VALUES(location),
            public_repos = VALUES(public_repos),
            followers = VALUES(followers),
            following = VALUES(following),
            engagement_score = VALUES(engagement_score),
            top_languages = VALUES(top_languages),
            account_age_years = VALUES(account_age_years);
        `;

        const queryValues = [
            profile.login,
            profile.name || null,
            profile.bio || null,
            profile.location || null,
            profile.public_repos,
            profile.followers,
            profile.following,
            engagementScore,
            topLanguages || 'None detected',
            accountAgeYears
        ];

        await db.execute(upsertQuery, queryValues);

        res.status(201).json({
            status: "success",
            message: `Profile statistics compiled and stored successfully for target ${username}`,
            data: {
                username: profile.login,
                name: profile.name,
                metrics: {
                    repositories: profile.public_repos,
                    followers: profile.followers
                },
                insights: {
                    computed_engagement_score: parseFloat(engagementScore),
                    detected_top_languages: topLanguages || 'None detected',
                    profile_lifespan_years: parseFloat(accountAgeYears)
                }
            }
        });

    } catch (error) {
        console.error('Pipeline Processing Exception:', error.message);
        if (error.response && error.response.status === 404) {
            return res.status(404).json({ status: "error", error: 'Target profile user requested does not exist on GitHub.' });
        }
        res.status(500).json({ status: "error", error: 'Internal server orchestration boundary failure.' });
    }
});

/**
 * FEATURE 2: Fetch Local Registry Matrix Sorted by Metric Dominance
 * GET /api/profiles
 */
app.get('/api/profiles', async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT id, username, name, public_repos, followers, engagement_score, updated_at FROM github_profiles ORDER BY engagement_score DESC');
        res.status(200).json({ status: "success", count: rows.length, data: rows });
    } catch (error) {
        res.status(500).json({ status: "error", error: 'Database pipeline failure tracing broad analytics logs.' });
    }
});

/**
 * FEATURE 3: Fetch Deep Isolated Analytics of a Single Saved Profile
 * GET /api/profiles/:username
 */
app.get('/api/profiles/:username', async (req, res) => {
    const { username } = req.params;
    try {
        const [rows] = await db.execute('SELECT * FROM github_profiles WHERE username = ?', [username]);
        if (rows.length === 0) {
            return res.status(404).json({ status: "error", error: 'Profile not tracked in database history yet. Execute a POST request first.' });
        }
        res.status(200).json({ status: "success", data: rows[0] });
    } catch (error) {
        res.status(500).json({ status: "error", error: 'Database failure tracing saved target history registry entity.' });
    }
});

app.listen(PORT, () => {
    console.log(`Server online executing on socket port interface: ${PORT}`);
});