# SilentGuard interview demo

Open two PowerShell terminals in `project1`. These commands use the Python environment already installed in the backend.

## Start the API

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Wait for `Application startup complete`. Open http://127.0.0.1:8000/health to check that the API responds. The current local configuration uses PostgreSQL. Its Windows service needs to be running.

## Start the dashboard

In the second terminal, run

```powershell
cd silentguard
npm.cmd run dev
```

Open http://127.0.0.1:3000/login and sign in with an operator account. Viewer registration provides read access. If you need a new operator, run the following once in a separate terminal from `project1`, using the same database configuration as the API. Choose a new email and enter a password of at least eight characters when prompted.

```powershell
cd backend
.\.venv\Scripts\python.exe -m app.seed --email interview@example.com --name "Interview Operator"
```

## Demonstrate the workflow

1. In Sensors, add an interview sensor with a location, coordinates and an 85 dB threshold.
2. In Live Monitoring, select that sensor. Submit manual readings of 65 and 90 dB. The graph receives both readings through the WebSocket connection.
3. Open Alerts and resolve the 90 dB alert. The backend creates an alert when a reading exceeds the sensor's threshold.
4. Return to Live Monitoring and refresh to show the saved history.

During a hardware demonstration, an authenticated device can POST its sensor ID and noise level to `/readings/`. The manual control calls the same endpoint. FastAPI records the timestamp, saves the reading and any alert in one database transaction, then publishes the reading to connected dashboards. Email and SMS delivery require configured Resend and Twilio accounts.

## Run without PostgreSQL

For an offline database demo, run the following in the backend terminal before seeding the operator and starting Uvicorn. The existing local SQLite demo database has its own accounts and readings. Set this variable in each terminal that runs a backend command for this demo.

```powershell
$env:DATABASE_URL = "sqlite:///./demo.db"
```

To return to the configured PostgreSQL database, stop the API with Ctrl+C, run `Remove-Item Env:DATABASE_URL` in that terminal and restart the API. Ctrl+C in the frontend terminal stops Next.js.
