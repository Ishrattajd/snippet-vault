const Snippet = require("../models/Snippet");
const asyncHandler = require("../utils/asyncHandler");

// Escape special characters so user input can't break the regex
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /api/snippets?search=docker&language=bash
const getSnippets = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };

  if (typeof req.query.language === "string" && req.query.language) {
    filter.language = req.query.language.toLowerCase();
  }

  if (typeof req.query.search === "string" && req.query.search.trim()) {
    const regex = new RegExp(escapeRegex(req.query.search.trim()), "i");
    filter.$or = [{ title: regex }, { tags: regex }];
  }

  const snippets = await Snippet.find(filter).sort({ createdAt: -1 });
  res.json(snippets);
});

// POST /api/snippets
const createSnippet = asyncHandler(async (req, res) => {
  const { title, code, language, tags } = req.body;
  const snippet = await Snippet.create({
    title,
    code,
    language,
    tags,
    user: req.user._id,
  });
  res.status(201).json(snippet);
});

// PUT /api/snippets/:id
const updateSnippet = asyncHandler(async (req, res) => {
  const snippet = await Snippet.findOne({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!snippet) {
    res.status(404);
    throw new Error("Snippet not found");
  }

  const { title, code, language, tags } = req.body;
  if (title !== undefined) snippet.title = title;
  if (code !== undefined) snippet.code = code;
  if (language !== undefined) snippet.language = language;
  if (tags !== undefined) snippet.tags = tags;

  const updated = await snippet.save(); // runs validation again
  res.json(updated);
});

// DELETE /api/snippets/:id
const deleteSnippet = asyncHandler(async (req, res) => {
  const snippet = await Snippet.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!snippet) {
    res.status(404);
    throw new Error("Snippet not found");
  }

  res.json({ message: "Snippet deleted" });
});

module.exports = {
  getSnippets,
  createSnippet,
  updateSnippet,
  deleteSnippet,
};