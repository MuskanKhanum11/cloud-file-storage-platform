# Cloud File Storage and Sharing Platform

A MERN app where files go **directly from the browser to Azure Blob Storage** using short-lived signed links (SAS URLs). The Node server only issues links and keeps metadata in MongoDB, so file traffic never passes through it. This is how production systems are built, and it is the base for later stages (Docker, CI/CD, Terraform, Kubernetes, predictive autoscaling).

## How an upload works
1. Browser asks the server: "I want to upload `report.pdf`, 3 MB."
2. Server checks login, file size and your quota, then returns a 10-minute upload link for that one blob.
3. Browser uploads straight to Azure Blob Storage with that link.
4. Browser tells the server "done". Server checks with Azure that the file really exists, then records it.

Downloads and sharing work the same way: the server hands out a short-lived read link.

## Features (stage 1)
- Register and log in (JWT, bcrypt)
- Direct-to-cloud upload with progress bar
- Per-user storage quota and max file size
- Download via 5-minute links
- Public share links that expire (1 to 168 hours) and can be revoked
- Delete (removes the file from Blob Storage too)

## 1. Create the Azure resources (once)
Install the [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli) and run `az login`. Pick a globally unique storage account name (3-24 lowercase letters/digits).

```bash
az group create --name rg-cloudfiles --location centralindia

az storage account create --name <youraccountname> --resource-group rg-cloudfiles \
  --location centralindia --sku Standard_LRS --allow-blob-public-access false

az storage container create --name files --account-name <youraccountname> --auth-mode login

# Copy this value into server/.env
az storage account show-connection-string --name <youraccountname> --resource-group rg-cloudfiles --query connectionString -o tsv
```

**Allow the browser to upload directly (CORS).** Without this the upload fails:
```bash
az storage cors add --services b --methods GET PUT --origins http://localhost:5173 \
  --allowed-headers "*" --exposed-headers "*" --max-age 3600 \
  --account-name <youraccountname> --account-key <key-from-connection-string>
```

**Cost safety:** create a budget alert in the Azure portal (Cost Management > Budgets) before you upload anything. When you stop working for the day, you can delete everything with `az group delete --name rg-cloudfiles`.

## 2. Run locally
```bash
# API
cd server
npm install
cp .env.example .env   # fill in MONGO_URI, JWT_SECRET, AZURE_STORAGE_CONNECTION_STRING
npm run dev            # http://localhost:5000

# Client (new terminal)
cd client
npm install
npm run dev            # http://localhost:5173
```

## Security notes
- Never commit `.env` or the storage key. Rotate the key if it ever leaks.
- Storage is private; only short-lived links give access.
- Next hardening steps: rate limiting on login, file-type allow-list, malware scan on upload.

## Roadmap
- [ ] Stage 2: Dockerfiles, docker-compose, GitHub Actions CI/CD
- [ ] Stage 3: Terraform in `infra/`
- [ ] Stage 4: Serverless function for thumbnails and file checks on upload
- [ ] Stage 5: Kubernetes, Prometheus and Grafana
- [ ] Stage 6: Load tests and predictive autoscaling experiment vs the standard autoscaler
