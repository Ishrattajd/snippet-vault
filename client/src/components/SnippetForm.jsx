import { useState } from "react";
import { LANGUAGES } from "../constants";
import { getErrorMessage } from "../services/api";

export default function SnippetForm({ initial, onSave, onCancel }) {
  const [title, setTitle] = useState(initial?.title || "");
  const [language, setLanguage] = useState(initial?.language || "bash");
  const [code, setCode] = useState(initial?.code || "");
  const [tags, setTags] = useState(initial?.tags?.join(", ") || "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await onSave({
        title,
        language,
        code,
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
      });
    } catch (err) {
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="snippet-form">
      <h2>{initial ? "Edit snippet" : "New snippet"}</h2>
      {error && <p className="error">{error}</p>}

      <label>
        Title
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. List running containers"
          maxLength={100}
          required
        />
      </label>

      <label>
        Language
        <select value={language} onChange={(e) => setLanguage(e.target.value)}>
          {LANGUAGES.map((lang) => (
            <option key={lang} value={lang}>
              {lang}
            </option>
          ))}
        </select>
      </label>

      <label>
        Code
        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          rows={8}
          placeholder="docker ps"
          spellCheck={false}
          required
        />
      </label>

      <label>
        Tags (comma separated)
        <input
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          placeholder="docker, containers"
        />
      </label>

      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Saving..." : "Save"}
        </button>
      </div>
    </form>
  );
}