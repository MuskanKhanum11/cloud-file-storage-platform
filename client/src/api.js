// All calls to the API live here. The login token is kept in localStorage.
const TOKEN_KEY = "cfs_token";
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

async function request(path, { method = "GET", body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

export const register = (email, password) => request("/auth/register", { method: "POST", body: { email, password } });
export const login = (email, password) => request("/auth/login", { method: "POST", body: { email, password } });
export const listFiles = () => request("/files");
export const requestUploadUrl = (file) =>
  request("/files/upload-url", {
    method: "POST",
    body: { fileName: file.name, size: file.size, contentType: file.type },
  });
export const completeUpload = (id) => request(`/files/${id}/complete`, { method: "POST" });
export const getDownloadUrl = (id) => request(`/files/${id}/download-url`);
export const createShare = (id, hours) => request(`/files/${id}/share`, { method: "POST", body: { hours } });
export const removeShare = (id) => request(`/files/${id}/share`, { method: "DELETE" });
export const deleteFile = (id) => request(`/files/${id}`, { method: "DELETE" });
export const getSharedFile = (token) => request(`/share/${token}`);

// Uploads straight from the browser to Azure Blob Storage using the temporary link.
// XMLHttpRequest is used because fetch cannot report upload progress.
export function uploadToBlob(uploadUrl, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("x-ms-blob-type", "BlockBlob"); // required by Azure
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Storage rejected the upload (${xhr.status}). Check the CORS rule in the README.`)));
    xhr.onerror = () => reject(new Error("Upload failed. If this is the first run, add the CORS rule from the README."));
    xhr.send(file);
  });
}
