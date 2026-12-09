# VisMrit — Next-Generation Digital Privacy & Statutory Rights Platform

[![React](https://img.shields.io/badge/React-19.0.0-blue.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.2-purple.svg)](https://vitejs.dev/)
[![Convex](https://img.shields.io/badge/Backend-Convex-orange.svg)](https://convex.dev/)
[![Security](https://img.shields.io/badge/Encryption-AES--256--GCM-green.svg)]()
[![WireGuard](https://img.shields.io/badge/VPN-WireGuard-red.svg)](https://www.wireguard.com/)

**VisMrit** is an all-in-one digital privacy, identity security, and personal data protection platform. It empowers individuals to regain total control over their personal identifiable information (PII) through automated statutory data erasure, exposure surveillance, telecom flood protection, zero-knowledge encrypted identity storage, and high-speed WireGuard VPN tunnels.

---

## 📑 Table of Contents

- [Core Capabilities](#-core-capabilities)
- [System Architecture](#-system-architecture)
  - [High-Level Architecture](#high-level-architecture)
  - [Zero-Trust Identity Encryption Flow](#zero-trust-identity-encryption-flow)
  - [Statutory Data Erasure Flow](#statutory-data-erasure-flow)
  - [WireGuard Tunnel \& Desktop Deep-Link Flow](#wireguard-tunnel--desktop-deep-link-flow)
- [Module Breakdown](#-module-breakdown)
  - [1. Zero-Knowledge Identity Vault (VisMrit-ME)](#1-zero-knowledge-identity-vault-vismrit-me)
  - [2. Darknet \& Breach Intelligence Surveillance](#2-darknet--breach-intelligence-surveillance)
  - [3. Data Broker Scanner \& Statutory Erasure Center (Erase Me)](#3-data-broker-scanner--statutory-erasure-center-erase-me)
  - [4. Anti-SMS Bombing \& Telecom Defense](#4-anti-sms-bombing--telecom-defense)
  - [5. Privacy Health Dashboard](#5-privacy-health-dashboard)
  - [6. High-Speed WireGuard VPN Infrastructure](#6-high-speed-wireguard-vpn-infrastructure)
  - [7. Electron Desktop Companion](#7-electron-desktop-companion)
- [API Specification \& Data Flows](#-api-specification--data-flows)
  - [Express Backend Endpoints](#express-backend-endpoints)
  - [Convex Reactive Serverless Functions](#convex-reactive-serverless-functions)
  - [External Intelligence \& Gateway Integrations](#external-intelligence--gateway-integrations)
- [Project Directory Structure](#-project-directory-structure)
- [Environment Variables \& Setup](#-environment-variables--setup)
- [Getting Started](#-getting-started)
- [Legal \& Regulatory Framework](#-legal--regulatory-framework)

---

## 🛡️ Core Capabilities

1. **Statutory Data Erasure (Right to be Forgotten)**: Automated scanning of phone numbers across reverse caller-ID apps, directory services, and data aggregators. Generates cryptographically verifiable, legally enforceable erasure notices compliant with Section 12 of India's **DPDP Act 2023**, Article 17 of **GDPR**, and **CCPA/CPRA**, dispatched straight to enterprise Data Protection Officers (DPOs).
2. **Breach Intelligence Surveillance**: Real-time surveillance tracking leaked credentials, exposed hashed passwords, personal emails, physical addresses, and security risks across historical darknet dumps and data breaches.
3. **Anti-SMS Bombing Defense**: Safeguards personal phone numbers against automated OTP bombardment, SMS flooding, and cyber-harassment through carrier-level protection registries.
4. **Zero-Knowledge Encrypted Identity Vault**: User data (name, email, phone, location) is encrypted on the server before storage using **AES-256-GCM** with unique initialization vectors (IV) and authentication tags. Database engines never hold plaintext PII.
5. **Cryptographic Identity Verification**: Two-factor OTP challenge meeting **NIST SP 800-63B Level 2** guidelines with constant-time verification (`timingSafeEqual`) to validate ownership of identifiers prior to generating legal demands.
6. **Multi-Region WireGuard VPN**: Secure, private, peer-to-peer encrypted internet tunnels with automated keypair generation (Curve25519), seamless desktop client deep linking (`vismrit://connect`), and downloadable client configs.

---

## 🏛️ System Architecture

### High-Level Architecture

```mermaid
flowchart TB
    subgraph ClientLayer["Client Applications"]
        WebClient["React 19 Web App (Vite + Tailwind/CSS)"]
        DesktopApp["Electron Desktop App (WireGuard Manager)"]
    end

    subgraph AuthLayer["Authentication & Verification"]
        ClerkAuth["Clerk Identity Provider (OAuth / Session Tokens)"]
        OTPService["NIST SP 800-63B OTP Engine (Nodemailer SMTP)"]
    end

    subgraph BackendLayer["Application & API Layer"]
        ExpressServer["Express.js API Gateway (:3001)"]
        ConvexBackend["Convex Serverless Backend (Reactive DB)"]
    end

    subgraph SecurityEngine["Security & Encryption"]
        AESVault["AES-256-GCM Crypto Engine (Zero-Knowledge Storage)"]
        LegalEngine["Cryptographic Legal Notice Generator"]
    end

    subgraph ExternalServices["External Intelligence & Infrastructure"]
        BreachIntel["Global Breach Intelligence Feed"]
        BrokerScanner["Data Broker Scraping & Evidence API"]
        SMSProtection["Telecom Defense & Carrier Gateway"]
        WireGuardServers["WireGuard VPN Nodes (IN / SG / DE)"]
        DPOMail["Enterprise Privacy Offices (SMTP Notice Delivery)"]
    end

    WebClient -->|"Session Auth"| ClerkAuth
    WebClient -->|"Reactive Queries & Mutations"| ConvexBackend
    WebClient -->|"REST APIs"| ExpressServer
    WebClient -->|"Deep-Link Protocol (vismrit://)"| DesktopApp

    ExpressServer -->|"Verify Session"| ClerkAuth
    ExpressServer -->|"Dispatch OTP / Legal Notices"| OTPService
    OTPService -->|"SMTP Dispatch"| DPOMail
    ExpressServer -->|"Configure Peers"| WireGuardServers

    ConvexBackend -->|"AES Encryption / Decryption"| AESVault

    WebClient -->|"Breach Intelligence Queries"| BreachIntel
    WebClient -->|"Scan Phone Identifiers"| BrokerScanner
    WebClient -->|"Register Anti-Bombing Defense"| SMSProtection
    ExpressServer -->|"Cryptographic Seal & Dispatch"| LegalEngine
```

---

### Zero-Trust Identity Encryption Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as User (Browser)
    participant Clerk as Clerk Auth
    participant React as React Frontend
    participant ConvexAction as Convex Action (Node Runtime)
    participant Crypto as AES-256-GCM Engine
    participant ConvexDB as Convex Reactive DB

    User->>React: Fill Identity Profile (Name, Email, Phone, Address)
    React->>Clerk: Validate active session token
    React->>ConvexAction: invoke api.encryption.createUser(userData)
    ConvexAction->>Crypto: Generate 12-byte random IV
    ConvexAction->>Crypto: Encrypt payload with 32-byte Master Key (AES-256-GCM)
    Crypto-->>ConvexAction: Ciphertext + Auth Tag + IV
    ConvexAction->>ConvexDB: internalMutation: storeEncryptedUser(ciphertext)
    ConvexDB-->>React: Success (Plaintext never stored at rest)
```

---

### Statutory Data Erasure Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as User
    participant Frontend as VisMrit Erase-Me Center
    participant Scanner as Data Broker Scanner API
    participant Backend as Express Server (/api/removal/send-request)
    participant SMTP as Nodemailer SMTP
    participant DPO as Data Broker / DPO Privacy Desk

    User->>Frontend: Enter Phone Number & Authorize Scan
    Frontend->>Scanner: POST /lookup/all (Phone, Consent)
    Scanner-->>Frontend: Scraped Broker Results + Base64 Evidence Screenshots
    Frontend->>User: Display Exposed Sources (Truecaller, Justdial, etc.)
    User->>Frontend: Select Target Entities & Trigger Erasure
    Frontend->>Backend: POST /api/removal/send-request (Targets, Phone, Identifiers)
    Backend->>Backend: Generate SHA-256 Cryptographic Consent Hash
    Backend->>Backend: Render DPDP Act Sec. 12 & GDPR Art. 17 Legal Notice
    Backend->>SMTP: Dispatch Cryptographically Sealed Statutory Notice
    SMTP-->>DPO: Official Legal Erasure Notice (30-day statutory clock)
    Backend-->>Frontend: Dispatched Status + Reference IDs (VSM-DEL-*)
```

---

### WireGuard Tunnel & Desktop Deep-Link Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as User
    participant Web as VisMrit Web UI
    participant Backend as Express WireGuard API
    participant WG as WireGuard Server Node
    participant Desktop as Electron Desktop Client

    User->>Web: Select VPN Server (e.g. Mumbai, India)
    Web->>Backend: POST /api/vpn/config { serverId: "india-1" }
    Backend->>Backend: Generate Curve25519 Client KeyPair
    Backend->>Backend: Allocate Static Tunnel IP (/32)
    Backend->>WG: Execute wg set peer <pubKey> allowed-ips <ip>
    Backend-->>Web: WireGuard Configuration ([Interface] + [Peer])
    Web->>Web: Encode Session Token & Build Deep Link (vismrit://connect?...)
    Web->>Desktop: Trigger OS Protocol (vismrit://)
    Desktop->>Desktop: Parse & Securely Store Tunnel Config
    Desktop->>Desktop: Initiate WireGuard Handshake
    Desktop-->>User: Connected to Private VPN Tunnel
```

---

## 🧩 Module Breakdown

### 1. Zero-Knowledge Identity Vault (VisMrit-ME)
- **Path**: `src/features/users/`, `convex/encryption.ts`, `convex/users.ts`
- **Purpose**: Provides verifiable, zero-knowledge storage for user identity records.
- **Security Architecture**:
  - Encrypted using **AES-256-GCM** with authenticated data.
  - Generates a cryptographically strong 12-byte random initialization vector (IV) per record.
  - Computes a 16-byte authentication tag ensuring integrity and non-malleability.
  - Server actions decrypt data strictly in memory during authenticated calls.
- **Multi-Profile Management**: Supports multiple identity cards per account with active switching and automatic state hydration.

### 2. Darknet & Breach Intelligence Surveillance
- **Path**: `src/pages/BreachCheckPage.tsx`
- **Purpose**: Checks target email accounts across massive datasets of compromised records and darknet breach leaks.
- **Capabilities**:
  - **Comprehensive Exposure Summary**: Displays specific exposed data classes (e.g., plaintext passwords, password hashes, mobile numbers, IP addresses, physical addresses).
  - **Risk Categorization**: Evaluates password risk severity, domain exposure frequency, and threat level.
  - **Remediation Guide**: Step-by-step mitigation advice (credential rotation, password manager adoption, multi-factor authentication setup).
  - **Local Result Caching**: Stores latest scan results in browser storage for instant dashboard hydration.

### 3. Data Broker Scanner & Statutory Erasure Center (Erase Me)
- **Path**: `src/pages/EraseMePage.tsx`, `src/features/removal/`
- **Purpose**: Discovers and expunges personal profiles from public aggregators, reverse-lookup tools, and data brokers.
- **Directory Coverage**:
  - Truecaller, GetContact, Justdial, Eyecon, WhatsApp directory records, Telegram lookups, and customizable corporate data controllers.
- **Legal Compliance Engine**:
  - Dynamically synthesizes binding legal notices citing statutory mandates:
    - **Section 12, Digital Personal Data Protection Act, 2023 (DPDP Act, India)**
    - **Article 17, General Data Protection Regulation (GDPR, EU Regulation 2016/679)**
    - **Section 1798.105, California Consumer Privacy Act (CCPA/CPRA)**
  - Embeds cryptographic authentication proof, data principal verification level, and a 30-day compliance timeline.
  - Generates dual formats: Plaintext legal notice and modern responsive HTML notice.
- **Evidence Inspection**: Displays scraped screenshot proof from data broker databases directly in the interface.

### 4. Anti-SMS Bombing & Telecom Defense
- **Path**: `src/pages/AlertSMSBombing.tsx`
- **Purpose**: Neutralizes automated OTP and SMS flooding attacks targeting individual phone numbers.
- **Capabilities**:
  - Connects to carrier-level protection registries to enroll telephone identifiers into strict rate-limiting lists.
  - Fast-action emergency dialer for national emergency numbers (**112**) and national cybercrime helplines (**1930**).
  - Consent-verified submission workflow with multi-service protection receipts.

### 5. Privacy Health Dashboard
- **Path**: `src/pages/DashboardPage.tsx`, `src/features/dashboard/`
- **Purpose**: Centralized privacy command center that consolidates data across all VisMrit protection modules.
- **Key Metrics & Visualizations**:
  - **Privacy Score & Exposure Severity**: Real-time risk index computed from detected leaks, broker presence, and active protections.
  - **PII Leak Radar**: Field-by-field breakdown showing whether names, telecom carriers, addresses, or emails are exposed.
  - **Interactive Data Masking**: Toggleable masking of sensitive values in the UI for streaming/sharing safety.
  - **One-Click Remediation**: Trigger targeted or global statutory removal notices directly from any exposure alert.

### 6. High-Speed WireGuard VPN Infrastructure
- **Path**: `src/features/vpn/`, `server.js`, `convex/vpn.ts`
- **Purpose**: Provides high-throughput, private network encryption using the modern WireGuard protocol.
- **Infrastructure Nodes**:
  - 🇮🇳 Mumbai, India (`in.vpn.vismrit.com:51820`)
  - 🇸🇬 Singapore (`sg.vpn.vismrit.com:51820`)
  - 🇩🇪 Frankfurt, Germany (`de.vpn.vismrit.com:51820`)
- **Provisioning Mechanics**:
  - Dynamically generates Curve25519 keypairs per session using Node.js crypto.
  - Allocates dedicated tunnel IPs within isolated subnets (`10.8.0.0/24`).
  - Sets up routing, interface addresses, and NAT forwarding via OS commands.
  - Formats standard `.conf` structures compatible with official WireGuard clients.

### 7. Electron Desktop Companion
- **Path**: `desktop/`
- **Purpose**: Native cross-platform desktop application designed to control WireGuard tunnels directly on the host OS.
- **Features**:
  - Custom protocol registration (`vismrit://`) for seamless one-click launch from the web browser.
  - Secure credential storage using Electron's native `safeStorage` API.
  - System tray controls, automatic reconnection, and live tunnel connection diagnostics.

---

## 📡 API Specification & Data Flows

### Express Backend Endpoints

Base URL: `http://localhost:3001` (configured via `VITE_API_URL` / `PORT`)

#### 1. System Health
```http
GET /health
```
- **Response**: `{ "status": "ok", "service": "vismrit-backend" }`

#### 2. List VPN Servers
```http
GET /api/vpn/servers
```
- **Description**: Returns all operational WireGuard server endpoints.
- **Response**:
```json
{
  "servers": [
    { "id": "india-1", "name": "India", "location": "Mumbai" },
    { "id": "singapore-1", "name": "Singapore", "location": "Singapore" },
    { "id": "germany-1", "name": "Germany", "location": "Frankfurt" }
  ]
}
```

#### 3. Request WireGuard Tunnel Configuration
```http
POST /api/vpn/config
Authorization: Bearer <Clerk_Session_Token>
Content-Type: application/json
```
- **Request Body**:
```json
{ "serverId": "india-1" }
```
- **Response**:
```json
{
  "success": true,
  "serverId": "india-1",
  "clientIp": "10.8.0.2",
  "config": "[Interface]\nPrivateKey = ...\nAddress = 10.8.0.2/32\nDNS = 1.1.1.1\n\n[Peer]\nPublicKey = ...\nEndpoint = in.vpn.vismrit.com:51820\nAllowedIPs = 0.0.0.0/0, ::/0\nPersistentKeepalive = 25"
}
```

#### 4. Issue Verification OTP
```http
POST /api/otp/send
Authorization: Bearer <Clerk_Session_Token>
Content-Type: application/json
```
- **Request Body**:
```json
{
  "channel": "email",
  "destination": "user@example.com"
}
```
- **Behavior**: Generates a 6-digit random code, calculates SHA-256 hash, stores in memory with a 5-minute TTL, enforces a 30-second rate-limiting cooldown, and dispatches via Nodemailer SMTP.

#### 5. Verify Verification OTP
```http
POST /api/otp/verify
Authorization: Bearer <Clerk_Session_Token>
Content-Type: application/json
```
- **Request Body**:
```json
{
  "channel": "email",
  "destination": "user@example.com",
  "code": "849201"
}
```
- **Behavior**: Validates attempts (maximum 5), uses timing-attack-safe comparison (`crypto.timingSafeEqual`), and marks destination as verified.

#### 6. Dispatch Statutory Removal Requests
```http
POST /api/removal/send-request
Content-Type: application/json
```
- **Request Body**:
```json
{
  "phone": "9876543210",
  "userName": "Jane Doe",
  "userEmail": "jane@example.com",
  "targets": [
    {
      "id": "truecaller",
      "name": "Truecaller",
      "targetEmail": "support@truecaller.com",
      "dataTypes": ["Indexed Name", "Carrier Details"]
    }
  ]
}
```
- **Response**:
```json
{
  "success": true,
  "dispatchedCount": 1,
  "results": [
    {
      "targetId": "truecaller",
      "company": "Truecaller",
      "recipient": "support@truecaller.com",
      "requestId": "VSM-DEL-M3K9A1-5821",
      "status": "sent"
    }
  ],
  "preview": {
    "subject": "URGENT LEGAL NOTICE: Statutory Request for Erasure...",
    "requestId": "VSM-DEL-M3K9A1-5821",
    "consentHash": "sha256:7f4c..."
  }
}
```

---

### Convex Reactive Serverless Functions

| Function Name | Type | Arguments | Description |
|---|---|---|---|
| `encryption.createUser` | `action` | `name`, `email`, `phoneNumber`, `pinCode`, `state`, `city` | Encrypts identity payload with AES-256-GCM and persists record. |
| `encryption.getUsers` | `action` | None | Reads encrypted records, decrypts in memory, and returns profiles. |
| `users.storeEncryptedUser` | `internalMutation` | `encryptedData` | Direct storage of encrypted JSON ciphertext in `users` table. |
| `users.getEncryptedUsers` | `internalQuery` | None | Collects raw encrypted rows. |
| `users.deleteUser` | `mutation` | `id` | Permanently deletes a user vault document. |
| `vpn.listServers` | `query` | None | Returns active VPN server entities. |
| `vpn.getServer` | `query` | `serverId` | Fetches metadata for a single VPN server node. |
| `vpn.getUserPeer` | `query` | `userId` | Looks up the latest allocated VPN peer record for a user. |
| `vpn.recordPeer` | `mutation` | `userId`, `serverId`, `allocatedIp`, `clientPublicKey`, `createdAt` | Registers an allocated WireGuard tunnel peer in database. |

---

### External Intelligence & Gateway Integrations

#### 1. Global Breach Intelligence Service
- **Endpoint**: `GET /v1/breach-analytics?email={email}`
- **Purpose**: Retrieves all historic data exposures, leak metadata, compromised records count, risk indicators, and breach summaries for an email address.
- **Fallback**: `GET /v1/check-email/{email}` for fast binary safe/breached verification.

#### 2. Data Broker Scanner Gateway (Proxied via Express)
- **Endpoint**: `POST /api/lookup` -> proxies `POST /lookup/all` (`BROKER_SCANNER_URL`)
- **Headers**: `x-api-key: <BROKER_SCANNER_API_KEY>` (injected server-side from `.env.local`), `Content-Type: application/json`
- **Payload**: `{ "phone": "9876543210" }`
- **Output**: Array of results across public databases, including status (`FOUND` / `NOT_FOUND`), scraped fields (name, carrier, address), and base64 evidence screenshots.

#### 3. Telecom Anti-SMS Bombing Gateway (Proxied via Express)
- **Endpoint**: `POST /api/protection/register` -> proxies `POST /api/protection/register` (`SMS_BROKER_URL`)
- **Headers**: `x-api-key: <SMS_BROKER_API_KEY>` (injected server-side from `.env.local`), `Content-Type: application/json`
- **Payload**: `{ "phoneNumber": "9876543210", "consent": true }`
- **Output**: Multi-vendor registration status confirming enrollment into carrier suppression filters.

---

## 📂 Project Directory Structure

```text
vismrit/
├── convex/                             # Convex Serverless Backend
│   ├── _generated/                     # Generated Convex client types
│   ├── auth.ts                         # Auth helpers
│   ├── encryption.ts                   # Zero-Knowledge AES-256-GCM actions
│   ├── schema.ts                       # Database schema (users, vpnServers, vpnPeers)
│   ├── users.ts                        # Internal storage mutations & queries
│   └── vpn.ts                          # VPN server queries & peer persistence
│
├── desktop/                            # Cross-Platform Electron Desktop Client
│   ├── src/
│   │   ├── main/                       # Electron main process (protocol, VPN manager)
│   │   ├── preload/                    # Secure IPC bridge
│   │   └── renderer/                   # React desktop interface
│   ├── electron-builder.yml            # Desktop packaging configuration
│   └── package.json                    # Desktop dependencies
│
├── src/                                # Frontend React 19 Application
│   ├── assets/                         # Brand logos, icons, vector graphics
│   ├── components/                     # Reusable UI components
│   │   ├── Header.tsx                  # Top navigation with auth controls
│   │   ├── Footer.tsx                  # App footer with statutory links
│   │   ├── ProtectedRoute.tsx          # Route guard checking Clerk authentication
│   │   ├── Logo.tsx                    # Animated VisMrit brand mark
│   │   └── ThemeSwitcher.tsx           # Dark/Light theme toggle
│   │
│   ├── features/                       # Modular business domain logic
│   │   ├── dashboard/                  # Exposure metrics & scoring utilities
│   │   ├── removal/                    # Statutory legal notices & removal center
│   │   │   ├── legalTemplates.ts       # DPDP Act, GDPR, CCPA notice generators
│   │   │   ├── types.ts                # Removal domain types
│   │   │   └── components/             # RemovalCenter UI component & styles
│   │   ├── users/                      # Identity vault, OTP verification, local store
│   │   │   ├── components/             # UserForm, OtpField, VismritInputModal
│   │   │   └── userStorage.ts          # Verified user session cache
│   │   └── vpn/                        # WireGuard VPN features
│   │       ├── hooks/useVpn.ts         # VPN provisioning & deep-link hook
│   │       ├── components/VpnCard.tsx  # Server selector card
│   │       └── VpnPage.tsx             # VPN management view
│   │
│   ├── pages/                          # Application Route Views
│   │   ├── LandingPage.tsx             # Unauthenticated public introduction
│   │   ├── HomePage.tsx                # Authenticated home portal
│   │   ├── DashboardPage.tsx           # Comprehensive privacy command center
│   │   ├── EraseMePage.tsx             # Broker scanner & statutory erasure workflow
│   │   ├── BreachCheckPage.tsx         # Darknet breach intelligence surveillance
│   │   ├── AlertSMSBombing.tsx         # Anti-SMS bombing & telecom shield
│   │   ├── UsersPage.tsx               # Identity profile management
│   │   └── NotFoundPage.tsx            # 404 handler
│   │
│   ├── routes/
│   │   └── AppRoutes.tsx               # Application routing table
│   ├── App.tsx                         # Provider root (Clerk, Convex, Router)
│   ├── main.tsx                        # Web entry point
│   └── index.html                      # HTML root template
│
├── vpn-api/                            # Standalone WireGuard API Service (Optional microservice)
├── server.js                           # Express API Gateway (OTP, WireGuard, Legal notices)
├── package.json                        # Root dependencies & scripts
├── tsconfig.json                       # TypeScript compiler configuration
└── vite.config.ts                      # Vite build & local dev server configuration
```

---

## ⚙️ Environment Variables & Setup

Create a `.env.local` file in the project root:

```ini
# =========================================================================
# Clerk Authentication
# =========================================================================
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...

# =========================================================================
# Convex Deployment
# =========================================================================
CONVEX_DEPLOYMENT=dev:...
VITE_CONVEX_URL=https://<your-deployment>.convex.cloud
VITE_CONVEX_SITE_URL=https://<your-deployment>.convex.site

# =========================================================================
# Zero-Knowledge Master Encryption Key
# (Must be a base64-encoded string decoding to exactly 32 bytes)
# Generate with: node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
# =========================================================================
USER_DATA_ENCRYPTION_KEY=your_base64_encoded_32_byte_key_here

# =========================================================================
# SMTP Email Configuration (Nodemailer for OTP & Legal Notices)
# =========================================================================
SMTP_SERVICE=gmail
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_gmail_app_password
SMTP_FROM="VisMrit Privacy Compliance <compliance@vismrit.com>"

# Optional: Override delivery destination for legal removal notices during testing
# REMOVAL_TARGET_EMAIL=test-privacy@example.com

# =========================================================================
# OTP Verification Mode (Must be false in production)
# =========================================================================
OTP_DEV_MODE=false

# =========================================================================
# Telecom SMS Defense API (Backend-only)
# =========================================================================
SMS_BROKER_URL=https://protectsms.atharvbuilds.me/api/protection/register
SMS_BROKER_API_KEY=your_sms_broker_api_key_here

# =========================================================================
# Data Broker Scanner API (Backend-only)
# =========================================================================
BROKER_SCANNER_URL=https://scraper.atharvbuilds.me/lookup/all
BROKER_SCANNER_API_KEY=your_broker_scanner_api_key_here

# =========================================================================
# Local Express Backend
# =========================================================================
PORT=3001
VITE_API_URL=http://localhost:3001
```

---

## 🚀 Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Generate Master Encryption Key
Generate your 256-bit encryption key and assign it to `USER_DATA_ENCRYPTION_KEY` in `.env.local`:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### 3. Start Convex Reactive Backend
```bash
npm run convex:dev
```

### 4. Start the Express API Server
In a separate terminal:
```bash
npm run server
```

### 5. Start the Vite Frontend Development Server
In another terminal:
```bash
npm run dev
```
Open **[http://localhost:5173](http://localhost:5173)** in your browser.

*(To expose the development server to your local network, run `npm run dev -- --host` or use the configured `server.host: true` in `vite.config.ts`)*.

---

## ⚖️ Legal & Regulatory Framework

VisMrit's statutory erasure mechanism operates in strict accordance with recognized data protection legislation:

1. **Digital Personal Data Protection Act, 2023 (DPDP Act, India)**:
   - **Section 12 (Right to Correction and Erasure of Personal Data)**: Obligates data fiduciaries to erase personal data upon request unless retention is required for legal or business compliance.
   - **Section 6 & 13**: Recognition of authorized representatives acting on behalf of data principals with explicit consent.
2. **General Data Protection Regulation (GDPR, EU 2016/679)**:
   - **Article 17 (Right to Erasure / 'Right to be Forgotten')**: Gives data subjects the legal right to demand the erasure of personal data without undue delay.
3. **California Consumer Privacy Act / CPRA (CCPA, Cal. Civ. Code § 1798.105)**:
   - Grants consumers the right to request the deletion of personal information collected by businesses.

---

## 🔒 Security Architecture Highlights

- **Zero Plaintext at Rest**: Sensitive user data is encrypted client-to-action using industry-standard authenticated encryption (AES-256-GCM).
- **Constant-Time Verification**: All security tokens and verification OTPs use `crypto.timingSafeEqual` to eliminate side-channel timing attack vectors.
- **Strict Content Isolation**: Automated notices and evidence frames operate with sanitized payloads to prevent cross-site injection attacks.
- **Ephemeral Keys**: WireGuard sessions leverage Curve25519 diffie-hellman key agreements with high-entropy client key generation.

---

*VisMrit — Defending personal privacy, securing digital identities, and enforcing statutory data rights.*
