import { FormEvent, useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  createThreat,
  fetchThreats,
  ingestStatus,
  me,
  setToken,
  triggerIngest,
} from "../api";
import type { Threat, UserPublic } from "../types";
import styles from "./dashboard.module.css";

function severityClass(s: string): string {
  switch (s) {
    case "critical":
      return styles.critical;
    case "high":
      return styles.high;
    case "medium":
      return styles.medium;
    case "low":
      return styles.low;
    default:
      return styles.info;
  }
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function Dashboard() {
  const nav = useNavigate();
  const [user, setUser] = useState<UserPublic | null>(null);
  const [items, setItems] = useState<Threat[]>([]);
  const [total, setTotal] = useState(0);
  const [draftQ, setDraftQ] = useState("");
  const [severity, setSeverity] = useState("");
  const [threatType, setThreatType] = useState("");
  const [filters, setFilters] = useState({ q: "", severity: "", threat_type: "" });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [ingestMsg, setIngestMsg] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const load = useCallback(async () => {
    setErr(null);
    setLoading(true);
    try {
      const [u, data] = await Promise.all([
        me(),
        fetchThreats({
          q: filters.q.trim() || undefined,
          severity: filters.severity || undefined,
          threat_type: filters.threat_type || undefined,
          limit: 50,
        }),
      ]);
      setUser(u);
      setItems(data.items);
      setTotal(data.total);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void load();
  }, [load]);

  function applyFilters() {
    setFilters({ q: draftQ, severity, threat_type: threatType });
  }

  function logout() {
    setToken(null);
    nav("/login", { replace: true });
  }

  async function onIngest() {
    setIngestMsg(null);
    try {
      const job = await triggerIngest();
      let state = "PENDING";
      let tries = 0;
      while (state === "PENDING" || state === "STARTED" || state === "RETRY") {
        await new Promise((r) => setTimeout(r, 400));
        const st = await ingestStatus(job.task_id);
        state = st.state;
        tries += 1;
        if (tries > 25) break;
      }
      const st = await ingestStatus(job.task_id);
      setIngestMsg(
        st.state === "SUCCESS"
          ? `Ingest complete: ${JSON.stringify(st.result)}`
          : `Ingest state: ${st.state}`,
      );
      await load();
    } catch (e) {
      setIngestMsg(e instanceof Error ? e.message : "Ingest failed");
    }
  }

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.mark}>◆</span>
          <div>
            <p className={styles.heading}>ThreatPulse</p>
            <p className={styles.tagline}>CVE feeds · actors · dark-web style OSINT (demo)</p>
          </div>
        </div>
        <div className={styles.actions}>
          {user && (
            <span className={styles.user}>
              {user.name} · {user.email}
            </span>
          )}
          <button type="button" className={styles.btnPrimary} onClick={() => void onIngest()}>
            Run Celery ingest
          </button>
          <button type="button" className={styles.btn} onClick={() => setShowAdd(true)}>
            Add threat
          </button>
          <button type="button" className={styles.btnGhost} onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      <main className={styles.main}>
        {ingestMsg && <p className={styles.toast}>{ingestMsg}</p>}
        <div className={styles.toolbar}>
          <label className={styles.field}>
            Search
            <input
              className={`${styles.input} ${styles.search}`}
              placeholder="Full-text search (title + description)"
              value={draftQ}
              onChange={(e) => setDraftQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyFilters()}
            />
          </label>
          <label className={styles.field}>
            Severity
            <select
              className={styles.select}
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
            >
              <option value="">All</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
              <option value="info">Info</option>
            </select>
          </label>
          <label className={styles.field}>
            Type
            <select
              className={styles.select}
              value={threatType}
              onChange={(e) => setThreatType(e.target.value)}
            >
              <option value="">All</option>
              <option value="cve">CVE</option>
              <option value="threat_actor">Threat actor</option>
              <option value="dark_web">Dark web</option>
              <option value="other">Other</option>
            </select>
          </label>
          <button
            type="button"
            className={styles.btnPrimary}
            onClick={() => applyFilters()}
          >
            Apply filters
          </button>
        </div>

        {err && <p className={styles.toast}>{err}</p>}
        {loading ? (
          <p className={styles.empty}>Loading…</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Severity</th>
                  <th>Type</th>
                  <th>Source</th>
                  <th>Published</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={5} className={styles.empty}>
                      No threats match your filters.
                    </td>
                  </tr>
                ) : (
                  items.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <strong>{t.title}</strong>
                        <div className={styles.meta}>
                          {t.description.slice(0, 160)}
                          {t.description.length > 160 ? "…" : ""}
                        </div>
                        {t.tags?.length > 0 && (
                          <div className={styles.meta}>{t.tags.join(" · ")}</div>
                        )}
                      </td>
                      <td>
                        <span className={`${styles.badge} ${severityClass(t.severity)}`}>
                          {t.severity}
                        </span>
                      </td>
                      <td className={styles.mono}>{t.threat_type}</td>
                      <td>{t.source}</td>
                      <td className={styles.mono}>{formatDate(t.published_at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
        <p className={styles.meta} style={{ marginTop: "1rem" }}>
          Showing {items.length} of {total} (Redis-cached list responses for 60s on the API).
        </p>
      </main>

      {showAdd && (
        <AddThreatDrawer
          onClose={() => setShowAdd(false)}
          onSaved={async () => {
            setShowAdd(false);
            await load();
          }}
        />
      )}
    </div>
  );
}

function AddThreatDrawer({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [source, setSource] = useState("manual");
  const [severity, setSeverity] = useState("medium");
  const [threatType, setThreatType] = useState("other");
  const [tags, setTags] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await createThreat({
        title,
        description,
        source,
        severity,
        threat_type: threatType,
        tags: tags
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.drawerBackdrop} role="presentation" onClick={onClose}>
      <div
        className={styles.drawer}
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <h2>Add threat</h2>
        <form className={styles.formGrid} onSubmit={(e) => void submit(e)}>
          <label className={styles.field}>
            Title
            <input
              className={styles.input}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </label>
          <label className={styles.field}>
            Description
            <textarea
              className={styles.input}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <label className={styles.field}>
            Source
            <input
              className={styles.input}
              value={source}
              onChange={(e) => setSource(e.target.value)}
            />
          </label>
          <label className={styles.field}>
            Severity
            <select
              className={styles.select}
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
            >
              <option value="critical">critical</option>
              <option value="high">high</option>
              <option value="medium">medium</option>
              <option value="low">low</option>
              <option value="info">info</option>
            </select>
          </label>
          <label className={styles.field}>
            Type
            <select
              className={styles.select}
              value={threatType}
              onChange={(e) => setThreatType(e.target.value)}
            >
              <option value="cve">cve</option>
              <option value="threat_actor">threat_actor</option>
              <option value="dark_web">dark_web</option>
              <option value="other">other</option>
            </select>
          </label>
          <label className={styles.field}>
            Tags (comma-separated)
            <input
              className={styles.input}
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="ransomware, apt"
            />
          </label>
          {error && <p className={styles.error}>{error}</p>}
          <div className={styles.actions}>
            <button type="button" className={styles.btnGhost} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={styles.btnPrimary} disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
