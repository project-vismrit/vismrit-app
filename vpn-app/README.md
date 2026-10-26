# Vismrit VPN

A minimal desktop VPN application built strictly with:

1. **React + Vite**: Minimal interface with server selection and Connect/Disconnect.
2. **Electron Main Process**: Securely manages tunnel operations via isolated IPC and sanitization.
3. **Official WireGuard for Windows**: Establishes the encrypted tunnel using `wireguard.exe /installtunnelservice` and `/uninstalltunnelservice`.

## Features

- **Local Server Registry**: Automatically parses and validates `.conf` files located in `configs/`. Only configurations with valid `[Interface]` (PrivateKey) and `[Peer]` (PublicKey, Endpoint) directives are registered.
- **Real Windows Status Checks**: The UI status is strictly authoritative and driven by the actual Windows Service state (`WireGuardTunnel$<name>` queried via `sc.exe`). It does not rely on transient React button clicks.
- **Secure IPC**: Window isolation (`contextIsolation: true`, `nodeIntegration: false`) and non-shell command execution (`child_process.execFile`).

## Project Structure

```
vpn-app/
├── configs/               # WireGuard tunnel configuration files (.conf)
│   ├── ap-tokyo.conf
│   ├── eu-central.conf
│   └── us-east.conf
├── electron/
│   ├── main.js           # Electron main process & IPC handlers
│   ├── preload.js        # Secure contextBridge API
│   └── wireguard.js      # Server validation & real OS tunnel status manager
├── src/
│   ├── App.jsx           # Minimal server selection & Connect/Disconnect UI
│   ├── index.css         # Styling
│   └── main.jsx          # React entry point
├── index.html
├── package.json
└── vite.config.js
```

## Running the App

> **Note:** Windows requires Administrator privileges to install and uninstall WireGuard tunnel services. Launch your terminal as Administrator when running tunnel operations.

```bash
# Start development mode (Vite dev server + Electron)
npm run dev

# Or build production bundle and start
npm run build
npm start
```
