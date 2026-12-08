import { useState } from "react";
import { getDownloadUrl, createShare, removeShare, deleteFile } from "../api.js";
import { formatBytes, formatDate } from "../format.js";

export default function FileList({ files, onChanged }) {
  const [message, setMessage] = useState("");

  const run = async (fn) => {
    setMessage("");
    try {
      await fn();
    } catch (err) {
      setMessage(err.message);
    }
  };

  const download = (f) =>
    run(async () => {
      const { url } = await getDownloadUrl(f.id);
      window.location.href = url;
    });

  const share = (f) =>
    run(async () => {
      const updated = await createShare(f.id, 24);
      const link = `${window.location.origin}/s/${updated.shareToken}`;
      await navigator.clipboard.writeText(link).catch(() => {});
      setMessage(`Share link (valid 24 hours) copied: ${link}`);
      onChanged();
    });

  const unshare = (f) => run(async () => { await removeShare(f.id); onChanged(); });

  const remove = (f) =>
    run(async () => {
      if (!window.confirm(`Delete ${f.name}?`)) return;
      await deleteFile(f.id);
      onChanged();
    });

  if (!files.length) return <section className="card"><p className="muted">No files yet. Upload your first one above.</p></section>;

  return (
    <section className="card">
      <h2>Your files</h2>
      {message && <p role="status" className="notice">{message}</p>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Name</th><th className="num">Size</th><th>Uploaded</th><th>Sharing</th><th><span className="sr">Actions</span></th></tr>
          </thead>
          <tbody>
            {files.map((f) => (
              <tr key={f.id}>
                <td>{f.name}</td>
                <td className="num">{formatBytes(f.size)}</td>
                <td>{formatDate(f.createdAt)}</td>
                <td>{f.shareExpiresAt ? `Until ${formatDate(f.shareExpiresAt)}` : "Private"}</td>
                <td className="actions">
                  <button type="button" onClick={() => download(f)}>Download</button>
                  <button type="button" onClick={() => share(f)}>Share</button>
                  {f.shareToken && <button type="button" className="ghost" onClick={() => unshare(f)}>Stop sharing</button>}
                  <button type="button" className="danger" onClick={() => remove(f)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
