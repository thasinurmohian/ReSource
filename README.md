# ReSource
Construction Material Exchange Platform
this is ReSource

## Backend Setup

### Prerequisites
- Node.js (v18+ recommended)
- MySQL 8.0

### 1. Configure Environment Variables
Copy the example environment file and fill in your local MySQL credentials:

```powershell
cd backend
Copy-Item .env.example .env
```

Edit `backend/.env` with your local `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME`. Never commit `.env` to Git.

### 2. Install Dependencies
From the `backend` folder:

```powershell
# In PowerShell (use npm.cmd if npm.ps1 script execution is restricted)
npm.cmd install

# Or in Command Prompt (cmd)
npm install
```

### 3. Run the Backend Server
```powershell
# Development mode (auto-restarts on file changes)
npm.cmd run dev

# Or standard start
npm.cmd start
```

### 4. Verify Health Endpoint
Once the server is running (default port `5000`), open or request:
- `GET http://localhost:5000/api/health`