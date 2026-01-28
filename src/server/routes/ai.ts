import express from "express";

const router = express.Router();

// Placeholder: Accept call/audio payloads for future AI processing
router.post("/process-call", (_req, res) => {
    res.json({ status: "queued", message: "AI processing placeholder" });
});

// Placeholder: Return AI response for a given call/session
router.post("/ai-response", (_req, res) => {
    res.json({ response: "AI response placeholder", transcript: [] });
});

export default router;
