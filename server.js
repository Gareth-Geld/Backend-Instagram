require("dotenv").config();
const express = require("express");
const fetch = require("node-fetch");
const cors = require("cors");
const connectDB = require("./db/connection");
const Token = require("./db/token");
const Config = require("./models/config");

const app = express();
const PORT = process.env.PORT || 8000;

app.use(cors({ origin: "*" }));
app.use(express.static("public"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const FB_APP_ID = process.env.FB_APP_ID;
const FB_APP_SECRET = process.env.FB_APP_SECRET;
const API_BASE_URL = process.env.API_BASE_URL;
const SYSTEM_USER_TOKEN = process.env.SYSTEM_USER_TOKEN;

connectDB();

// ------------------ Helpers ------------------
async function fetchAccount(instagramId) {
  const accountDoc = await Token.findOne({ instagramId });
  if (!accountDoc) throw new Error("Account not found");
  const pageToken = accountDoc.getToken();
  const url = `https://graph.facebook.com/v21.0/${instagramId}?fields=id,username,profile_picture_url,followers_count,media_count&access_token=${pageToken}`;
  return await fbGet(url);
}

async function fetchPosts(instagramId) {
  const accountDoc = await Token.findOne({ instagramId });
  if (!accountDoc) throw new Error("Account not found");
  const pageToken = accountDoc.getToken();
  const url = `https://graph.facebook.com/v21.0/${instagramId}/media?fields=id,caption,media_url,thumbnail_url,permalink,media_type,timestamp&limit=50&access_token=${pageToken}`;
  const data = await fbGet(url);
  return (data.data || []).map(p => ({
    id: p.id,
    caption: p.caption || "",
    media_url: p.media_url || p.thumbnail_url || "",
    permalink: p.permalink,
    media_type: p.media_type,
    timestamp: p.timestamp
  }));
}


async function fbGet(url) {
  const res = await fetch(url);
  const json = await res.json();
  if (!res.ok || json.error) {
    const err = json.error || {};
    throw new Error(err.message || `FB API error for ${url}`);
  }
  return json;
}

async function getInstagramData(code) {
  const redirectUri = `${API_BASE_URL}/instagram-callback`;

  // Short-lived token
  const tokenUrl = `https://graph.facebook.com/v21.0/oauth/access_token?client_id=${FB_APP_ID}&redirect_uri=${encodeURIComponent(
    redirectUri
  )}&client_secret=${FB_APP_SECRET}&code=${code}`;
  const tokenRes = await fbGet(tokenUrl);
  const shortLivedToken = tokenRes.access_token;

  // Long-lived user token
  const longTokenUrl = `https://graph.facebook.com/v21.0/oauth/access_token?grant_type=fb_exchange_token&client_id=${FB_APP_ID}&client_secret=${FB_APP_SECRET}&fb_exchange_token=${shortLivedToken}`;
  const longTokenRes = await fbGet(longTokenUrl);
  const longLivedUserToken = longTokenRes.access_token;

  // Get pages with page access tokens
  const pagesRes = await fbGet(
    `https://graph.facebook.com/v21.0/me/accounts?access_token=${longLivedUserToken}`
  );
  const pages = pagesRes.data || [];

  let accounts = [];
  for (let page of pages) {
    const pageInfo = await fbGet(
      `https://graph.facebook.com/v21.0/${page.id}?fields=instagram_business_account,name&access_token=${page.access_token}`
    );

    if (pageInfo.instagram_business_account?.id) {
      accounts.push({
        pageId: page.id,
        pageName: pageInfo.name,
        instagramId: pageInfo.instagram_business_account.id,
        pageToken: page.access_token,
      });
    }
  }

  if (accounts.length === 0)
    throw new Error("No Instagram Business account found");

  return accounts;
}

// ------------------ Routes ------------------

// Instagram OAuth callback
app.get("/instagram-callback", async (req, res) => {
  const { code } = req.query;
  if (!code) return res.status(400).send("Missing code from Instagram login");

  try {
    const accounts = await getInstagramData(code);

    // Save or update in MongoDB
    for (const acc of accounts) {
      const existing = await Token.findOne({ instagramId: acc.instagramId });

      if (!existing) {
        const tokenDoc = new Token({
          instagramId: acc.instagramId,
          pageId: acc.pageId,
          pageName: acc.pageName,
        });
        tokenDoc.setToken(acc.pageToken);
        await tokenDoc.save();
      } else {
        existing.pageName = acc.pageName;
        existing.setToken(acc.pageToken);
        await existing.save();
      }
    }

    return res.send(`
      <html>
        <body>
          <script>
            window.opener.postMessage(
              { instagramAccounts: ${JSON.stringify(accounts)} },
              '*'
            );
            window.close();
          </script>
          <p>Instagram login successful! You can close this window.</p>
        </body>
      </html>
    `);
  } catch (err) {
    console.error("Instagram callback error", err);
    return res.status(500).send("Instagram login failed");
  }
});

// Fetch Instagram posts (limited)
app.get("/api/instagram-posts/:instagramId", async (req, res) => {
  const { instagramId } = req.params;
  try {
    const account = await Token.findOne({ instagramId });
    if (!account) return res.status(404).json({ error: "Account not found" });

    const pageToken = account.getToken();
    const url = `https://graph.facebook.com/v21.0/${instagramId}/media?fields=id,caption,media_url,thumbnail_url,permalink,media_type,timestamp&limit=12&access_token=${pageToken}`;
    const data = await fbGet(url);

    const posts = (data.data || []).map((p) => ({
      id: p.id,
      caption: p.caption || "",
      media_url: p.media_url || p.thumbnail_url || "",
      permalink: p.permalink,
      media_type: p.media_type,
      timestamp: p.timestamp,
    }));

    res.json({ data: posts });
  } catch (err) {
    console.error("Fetch posts error", err);
    res.status(500).json({ error: "Failed to fetch Instagram posts" });
  }
});

// Fetch Instagram posts + header (embed, full)
app.get("/api/embed-posts/:instagramId", async (req, res) => {
  const { instagramId } = req.params;
  try {
    const accountDoc = await Token.findOne({ instagramId });
    if (!accountDoc)
      return res.status(404).json({ error: "Account not found" });

    const pageToken = accountDoc.getToken();

    // Fetch posts
    const postsUrl = `https://graph.facebook.com/v21.0/${instagramId}/media?fields=id,caption,media_url,thumbnail_url,permalink,media_type,timestamp&limit=50&access_token=${pageToken}`;
    const postsData = await fbGet(postsUrl);
    const posts = (postsData.data || []).map((p) => ({
      id: p.id,
      caption: p.caption || "",
      media_url: p.media_url || p.thumbnail_url || "",
      permalink: p.permalink,
      media_type: p.media_type,
      timestamp: p.timestamp,
    }));

    // Fetch account info
    const accountUrl = `https://graph.facebook.com/v21.0/${instagramId}?fields=id,username,profile_picture_url,followers_count,media_count&access_token=${pageToken}`;
    const accountData = await fbGet(accountUrl);

    res.json({
      account: {
        username: accountData.username,
        profile_picture_url: accountData.profile_picture_url,
        followers_count: accountData.followers_count,
        media_count: accountData.media_count,
      },
      posts,
    });
  } catch (err) {
    console.error("Fetch embed posts error", err);
    res.status(500).json({ error: "Failed to fetch Instagram posts" });
  }
});

// Preview public account by username
app.get("/api/preview/:username", async (req, res) => {
  const { username } = req.params;
  try {
    const userRes = await fbGet(
      `https://graph.facebook.com/v21.0/ig_username?username=${username}&fields=id&access_token=${SYSTEM_USER_TOKEN}`
    );

    const igUserId = userRes.id;
    if (!igUserId) return res.status(404).json({ error: "User not found" });

    const postsRes = await fbGet(
      `https://graph.facebook.com/v21.0/${igUserId}/media?fields=id,caption,media_url,thumbnail_url,permalink,media_type,timestamp&access_token=${SYSTEM_USER_TOKEN}`
    );

    const posts = (postsRes.data || []).map((p) => ({
      id: p.id,
      caption: p.caption || "",
      media_url: p.media_url || p.thumbnail_url || "",
      permalink: p.permalink,
      media_type: p.media_type,
      timestamp: p.timestamp,
    }));

    res.json({ data: posts });
  } catch (err) {
    console.error("Preview fetch error", err);
    res.status(500).json({ error: "Failed to fetch preview posts" });
  }
});

// Fetch Instagram account info (for header)
app.get("/api/instagram-account/:instagramId", async (req, res) => {
  const { instagramId } = req.params;
  try {
    const account = await Token.findOne({ instagramId });
    if (!account) return res.status(404).json({ error: "Account not found" });

    const pageToken = account.getToken();
    const url = `https://graph.facebook.com/v21.0/${instagramId}?fields=id,username,profile_picture_url,followers_count,media_count&access_token=${pageToken}`;
    const data = await fbGet(url);

    res.json({
      id: data.id,
      username: data.username,
      profile_picture_url: data.profile_picture_url,
      followers_count: data.followers_count,
      media_count: data.media_count,
    });
  } catch (err) {
    console.error("Fetch account info error", err);
    res.status(500).json({ error: "Failed to fetch Instagram account info" });
  }
});

//Saving configurations to db
app.post("/api/save-config", async (req, res) => {
  const { configId, instagramId, settings } = req.body;
  try {
    const updated = await Config.findOneAndUpdate(
      { configId },
      { instagramId, settings },
      { new: true, upsert: true } // create if not exists
    );
    res.json(updated);
  } catch (err) {
    console.error("Save config error", err);
    res.status(500).json({ error: "Failed to save config" });
  }
});

//Fetching configID
app.get("/api/embed-config/:configId", async (req, res) => {
  const { configId } = req.params;
  try {
    const config = await Config.findOne({ configId });
    if (!config) return res.status(404).json({ error: "Config not found" });

    const account = await fetchAccount(config.instagramId);
    const posts = await fetchPosts(config.instagramId);

    res.json({
      account,
      posts,
      settings: config.settings
    });
  } catch (err) {
    console.error("Fetch config error", err);
    res.status(500).json({ error: "Failed to fetch config" });
  }
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
