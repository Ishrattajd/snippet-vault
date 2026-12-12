import { useEffect, useState } from "react";
import Navbar from "../components/Navbar";
import SnippetCard from "../components/SnippetCard";
import SnippetForm from "../components/SnippetForm";
import { LANGUAGES } from "../constants";
import api, { getErrorMessage } from "../services/api";

export default function Dashboard() {
  const [snippets, setSnippets] = useState([]);
  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null); // null = creating a new one
  const [refresh, setRefresh] = useState(0); // bump to reload the list

  // Load snippets. Waits 300ms after typing stops so we don't call the API on every key.
  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        setError("");
        const { data } = await api.get("/snippets", {
          params: { search, language },
        });
        setSnippets(data);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer); // cancel the old timer if the user keeps typing
  }, [search, language, refresh]);

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (snippet) => {
    setEditing(snippet);
    setFormOpen(true);
  };

  const closeForm = () => setFormOpen(false);

  const handleSave = async (data) => {
    if (editing) {
      await api.put(`/snippets/${editing._id}`, data);
    } else {
      await api.post("/snippets", data);
    }
    closeForm();
    setRefresh((n) => n + 1);
  };

  const handleDelete = async (snippet) => {
    if (!window.confirm(`Delete "${snippet.title}"?`)) return;
    try {
      await api.delete(`/snippets/${snippet._id}`);
      setRefresh((n) => n + 1);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const isFiltering = search || language;

  return (
    <>
      <Navbar />
      <main className="container">
        <div className="toolbar">
          <input
            className="search"
            type="search"
            placeholder="Search by title or tag..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="">All languages</option>
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
          <button className="btn btn-primary" onClick={openNew}>
            + New snippet
          </button>
        </div>

        {error && <p className="error">{error}</p>}

        {loading ? (
          <p className="muted center">Loading your snippets...</p>
        ) : snippets.length === 0 ? (
          <div className="empty">
            <h3>{isFiltering ? "No matching snippets" : "No snippets yet"}</h3>
            <p className="muted">
              {isFiltering
                ? "Try a different search or language."
                : "Save your first command or code snippet to get started."}
            </p>
          </div>
        ) : (
          <div className="grid">
            {snippets.map((s) => (
              <SnippetCard
                key={s._id}
                snippet={s}
                onEdit={openEdit}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </main>

      {formOpen && (
        <div className="modal-backdrop" onClick={closeForm}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <SnippetForm initial={editing} onSave={handleSave} onCancel={closeForm} />
          </div>
        </div>
      )}
    </>
  );
}