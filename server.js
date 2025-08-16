const express = require("express");
const cors = require("cors");
const { spawn } = require("child_process");
const axios = require("axios");

const app = express();
app.use(cors());

// API keys rotation (for search)
const API_KEYS = [
    "AIzaSyCKalRjdai_kTTy9EDJXUMcxTZWgTAtJ4Y",
    "AIzaSyCeidOGnq2B7YqYqOcTnyppzdsup8ExYA",
    "AIzaSyA8u1ouSeByriv4gQMaPDqcD-I3qYfkKkU",
    "AIzaSyBWNZ8AH57qIpzLx0-2vLPQJJ3c-Y553og",
    "AIzaSyBuydWvV3vKXAP23b71-Lyu0wj2q7U48oc"
];
let keyIndex = 0;
function getNextKey() {
    const key = API_KEYS[keyIndex];
    keyIndex = (keyIndex + 1) % API_KEYS.length;
    return key;
}

// Search endpoint
app.get("/search", async (req, res) => {
    const query = req.query.q;
    if (!query) return res.status(400).json({ error: "Missing query" });

    try {
        const apiKey = getNextKey();
        const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=20&q=${encodeURIComponent(query)}&key=${apiKey}`;
        const { data } = await axios.get(url);
        res.json(data.items);
    } catch (err) {
        res.status(500).json({ error: "Search failed", details: err.message });
    }
});

// Helper to get direct streaming URL
function getDirectUrl(videoId, type) {
    return new Promise((resolve, reject) => {
        const args = [];
        if (type === "mp4") args.push("-f", "best[ext=mp4]");
        else if (type === "mp3") args.push("-f", "bestaudio");

        args.push("-g"); // get direct URL
        args.push(`https://www.youtube.com/watch?v=${videoId}`);

        const proc = spawn("yt-dlp", args);

        let url = "";
        proc.stdout.on("data", (data) => url += data.toString());
        proc.stderr.on("data", () => {}); // ignore errors

        proc.on("close", (code) => {
            if (code !== 0 || !url) reject("Failed to get direct URL");
            else resolve(url.trim());
        });
    });
}

// Fast MP4 download/stream
app.get("/download/mp4", async (req, res) => {
    const videoId = req.query.id;
    if (!videoId) return res.status(400).send("Missing video ID");

    try {
        const videoUrl = await getDirectUrl(videoId, "mp4");
        res.redirect(videoUrl);
    } catch {
        res.status(500).send("Failed to fetch video URL");
    }
});

// Fast MP3 download/stream
app.get("/download/mp3", async (req, res) => {
    const videoId = req.query.id;
    if (!videoId) return res.status(400).send("Missing video ID");

    try {
        const audioUrl = await getDirectUrl(videoId, "mp3");
        res.redirect(audioUrl);
    } catch {
        res.status(500).send("Failed to fetch audio URL");
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ YouTube Fast Downloader running on port ${PORT}`));
