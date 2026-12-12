const mongoose = require("mongoose");

const LANGUAGES = [
  "bash", "javascript", "typescript", "python", "yaml", "json",
  "dockerfile", "sql", "html", "css", "go", "java", "other",
];

// Clean tags: lowercase, trimmed, no empties, no duplicates
const cleanTags = (tags) => [
  ...new Set(
    (Array.isArray(tags) ? tags : [])
      .map((t) => String(t).trim().toLowerCase())
      .filter(Boolean)
  ),
];

const snippetSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      maxlength: [100, "Title cannot exceed 100 characters"],
    },
    code: {
      type: String,
      required: [true, "Code is required"],
      maxlength: [10000, "Code cannot exceed 10000 characters"],
    },
    language: {
      type: String,
      required: [true, "Language is required"],
      lowercase: true,
      enum: {
        values: LANGUAGES,
        message: "Language must be one of: " + LANGUAGES.join(", "),
      },
    },
    tags: {
      type: [String],
      set: cleanTags,
      validate: {
        validator: (arr) => arr.length <= 10,
        message: "A snippet can have at most 10 tags",
      },
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Snippet", snippetSchema);
module.exports.LANGUAGES = LANGUAGES;