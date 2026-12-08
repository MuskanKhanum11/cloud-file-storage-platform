import { useEffect, useState } from "react";
import { getSharedFile } from "../api.js";
import { formatBytes, formatDate } from "../format.js";

export default function SharedFile({ token }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getSharedFile(token).then(setFile).catch((e) => setError(e.message));
  }, [token]);

  return (
    <div className="card auth">
      <h1>Shared file</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!file && !error && <p>Loading…</p>}
      {file && (
        <>
          <p><strong>{file.name}</strong> ({formatBytes(file.size)})</p>
          <p className="muted">Link expires {formatDate(file.expiresAt)}</p>
          <a className="button" href={file.url}>Download</a>
        </>
      )}
    </div>
  );
}
