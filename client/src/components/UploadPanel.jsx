import { useRef, useState } from "react";
import { requestUploadUrl, uploadToBlob, completeUpload } from "../api.js";

export default function UploadPanel({ onUploaded }) {
  const input = useRef(null);
  const [progress, setProgress] = useState(null);
  const [status, setStatus] = useState("");

  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setStatus("");
    setProgress(0);
    try {
      const { fileId, uploadUrl } = await requestUploadUrl(file); // 1. ask the server for permission
      await uploadToBlob(uploadUrl, file, setProgress);            // 2. upload directly to Azure
      await completeUpload(fileId);                                // 3. server verifies it arrived
      setStatus(`Uploaded ${file.name}`);
      onUploaded();
    } catch (err) {
      setStatus(err.message);
    } finally {
      setProgress(null);
      e.target.value = "";
    }
  };

  return (
    <section className="card">
      <h2>Upload a file</h2>
      <input ref={input} type="file" onChange={handleFile} disabled={progress !== null} />
      {progress !== null && (
        <div className="bar" role="progressbar" aria-valuenow={progress} aria-valuemin="0" aria-valuemax="100">
          <div style={{ width: `${progress}%` }} />
        </div>
      )}
      {status && <p role="status">{status}</p>}
    </section>
  );
}
