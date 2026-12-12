import { useState } from "react";

export default function SnippetCard({ snippet, onEdit, onDelete }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippet.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      alert("Could not copy. Please copy manually.");
    }
  };

  return (
    <article className="card">
      <div className="card-head">
        <h3>{snippet.title}</h3>
        <span className="badge">{snippet.language}</span>
      </div>

      <pre className="code">
        <code>{snippet.code}</code>
      </pre>

      {snippet.tags.length > 0 && (
        <div className="tags">
          {snippet.tags.map((tag) => (
            <span key={tag} className="tag">
              #{tag}
            </span>
          ))}
        </div>
      )}

      <div className="card-actions">
        <button className="btn btn-primary" onClick={handleCopy}>
          {copied ? "Copied!" : "Copy"}
        </button>
        <button className="btn btn-ghost" onClick={() => onEdit(snippet)}>
          Edit
        </button>
        <button className="btn btn-danger" onClick={() => onDelete(snippet)}>
          Delete
        </button>
      </div>
    </article>
  );
}