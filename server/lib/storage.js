import {
  BlobServiceClient,
  StorageSharedKeyCredential,
  BlobSASPermissions,
  generateBlobSASQueryParameters,
} from "@azure/storage-blob";

let cache;

// Created on first use so the server can start (and give a clear error) even if Azure is not configured yet
function clients() {
  if (cache) return cache;
  const conn = process.env.AZURE_STORAGE_CONNECTION_STRING;
  if (!conn) throw new Error("AZURE_STORAGE_CONNECTION_STRING is not set. See the README, step 2.");

  const parts = Object.fromEntries(
    conn.split(";").filter(Boolean).map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i), p.slice(i + 1)];
    })
  );
  const credential = new StorageSharedKeyCredential(parts.AccountName, parts.AccountKey);
  const service = BlobServiceClient.fromConnectionString(conn);
  const containerName = process.env.AZURE_STORAGE_CONTAINER || "files";
  cache = { credential, containerName, container: service.getContainerClient(containerName) };
  return cache;
}

// A SAS URL is a temporary link that grants one specific permission on one specific blob.
// permissions: "cw" = create + write (upload), "r" = read (download)
export function createSasUrl(blobName, { permissions, minutes, downloadName }) {
  const { credential, containerName, container } = clients();
  const sas = generateBlobSASQueryParameters(
    {
      containerName,
      blobName,
      permissions: BlobSASPermissions.parse(permissions),
      startsOn: new Date(Date.now() - 60 * 1000), // small allowance for clock differences
      expiresOn: new Date(Date.now() + minutes * 60 * 1000),
      contentDisposition: downloadName
        ? `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`
        : undefined,
    },
    credential
  ).toString();
  return `${container.getBlobClient(blobName).url}?${sas}`;
}

// Returns the stored size in bytes, or null if the blob does not exist
export async function getBlobSize(blobName) {
  try {
    const props = await clients().container.getBlobClient(blobName).getProperties();
    return props.contentLength;
  } catch (err) {
    if (err.statusCode === 404) return null;
    throw err;
  }
}

export async function deleteBlob(blobName) {
  await clients().container.getBlobClient(blobName).deleteIfExists();
}
