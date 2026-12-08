import { useCallback, useEffect, useState } from "react";
import AuthForm from "./components/AuthForm.jsx";
import UploadPanel from "./components/UploadPanel.jsx";
import FileList from "./components/FileList.jsx";
import SharedFile from "./components/SharedFile.jsx";
import { getToken, setToken, listFiles } from "./api.js";
import { formatBytes } from "./format.js";

export default function App() {
  // Public share pages live at /s/<token> and need no login
  const shareMatch = window.location.pathname.match(/^\/s\/(.+)$/);
  if (shareMatch) return <main className="center"><SharedFile token={shareMatch[1]} /></main>;
  return <Dashboard />;
}

function Dashboard() {
  const [authed, setAuthed] = useState(Boolean(getToken()));
  const [data, setData] = useState({ files: [], usedBytes: 0, quotaBytes: 0 });
  const [error, setError] = useState("");

  const logout = () => { setToken(null); setAuthed(false); };

  const refresh = useCallback(async () => {
    try {
      setError("");
      setData(await listFiles());
    } catch (err) {
      if (/log in/i.test(err.message)) logout();
      else setError(err.message);
    }
  }, []);

  useEffect(() => { if (authed) refresh(); }, [authed, refresh]);

  if (!authed) return <main className="center"><AuthForm onAuthed={() => setAuthed(true)} /></main>;

  const pct = data.quotaBytes ? Math.min(100, (data.usedBytes / data.quotaBytes) * 100) : 0;

  return (
    <main className="page">
      <header>
        <h1>Cloud File Storage</h1>
        <button type="button" className="ghost" onClick={logout}>Log out</button>
      </header>
      <section className="card">
        <p>Storage used: <strong>{formatBytes(data.usedBytes)}</strong> of {formatBytes(data.quotaBytes)}</p>
        <div className="bar" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin="0" aria-valuemax="100"><div style={{ width: `${pct}%` }} /></div>
      </section>
      {error && <p className="error" role="alert">{error}</p>}
      <UploadPanel onUploaded={refresh} />
      <FileList files={data.files} onChanged={refresh} />
    </main>
  );
}
