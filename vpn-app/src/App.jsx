import React, { useState, useEffect, useCallback } from 'react';

const isElectron = typeof window !== 'undefined' && Boolean(window.wireguard);

const api = isElectron
  ? window.wireguard
  : {
      getServers: async () => [
        { id: 'us-east', name: 'US EAST' },
        { id: 'eu-central', name: 'EU CENTRAL' },
        { id: 'ap-tokyo', name: 'AP TOKYO' }
      ],
      getStatus: async () => ({ connected: false, state: 'DISCONNECTED', serverId: null }),
      isElevated: async () => false,
      connect: async (id) => ({ success: true, state: 'CONNECTED', serverId: id }),
      disconnect: async () => ({ success: true, state: 'DISCONNECTED' }),
      connectWithToken: async (token) => ({ success: true, serverId: 'web-session', state: 'CONNECTED' }),
      onConnectRequest: () => () => {}
    };

export default function App() {
  const [servers, setServers] = useState([]);
  const [selectedServer, setSelectedServer] = useState('');
  const [realState, setRealState] = useState('DISCONNECTED'); // Real OS state: 'CONNECTED' | 'DISCONNECTED'
  const [pendingAction, setPendingAction] = useState(null); // 'CONNECTING' | 'DISCONNECTING' | null
  const [isElevated, setIsElevated] = useState(false);
  const [error, setError] = useState(null);
  const [loadingServers, setLoadingServers] = useState(true);

  // Deep link session info & token connection input
  const [sessionBadge, setSessionBadge] = useState(null);
  const [showTokenInput, setShowTokenInput] = useState(false);
  const [tokenInput, setTokenInput] = useState('');

  // Authoritative real status fetch directly from Windows service state
  const syncRealStatus = useCallback(async () => {
    try {
      const res = await api.getStatus();
      if (res && res.state) {
        setRealState(res.state);
        if (res.serverId) {
          setSelectedServer(res.serverId);
        }
      }
    } catch (err) {
      console.error('Failed to query real tunnel status:', err);
    }
  }, []);

  // Fetch validated server configurations
  const loadServers = useCallback(async () => {
    try {
      setLoadingServers(true);
      const list = await api.getServers();
      const validList = Array.isArray(list) ? list : [];
      setServers(validList);

      if (validList.length > 0 && !selectedServer) {
        setSelectedServer(validList[0].id);
      }
    } catch (err) {
      setError(err.message || 'Failed to load valid server configurations.');
    } finally {
      setLoadingServers(false);
    }
  }, [selectedServer]);

  // Initial checks
  useEffect(() => {
    loadServers();
    syncRealStatus();

    if (api.isElevated) {
      api.isElevated().then((elevated) => setIsElevated(Boolean(elevated))).catch(() => {});
    }

    // Authoritative polling to reflect real-time Windows tunnel state
    const interval = setInterval(syncRealStatus, 1500);
    return () => clearInterval(interval);
  }, [loadServers, syncRealStatus]);

  // Listen for automated deep link / protocol launch requests from VisMrit Web
  useEffect(() => {
    if (!api.onConnectRequest) return;
    const unsub = api.onConnectRequest(async (data) => {
      if (!data || !data.serverId) return;
      setError(null);
      setSessionBadge(data.serverName || data.serverId);
      await loadServers();
      setSelectedServer(data.serverId);

      if (data.autoConnect) {
        setPendingAction('CONNECTING');
        try {
          const res = await api.connect(data.serverId);
          if (res && !res.success && res.error) {
            setError(res.error);
          }
        } catch (err) {
          setError(err.message || 'Connection failed');
        } finally {
          await syncRealStatus();
          setPendingAction(null);
        }
      }
    });

    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, [loadServers, syncRealStatus]);

  // Connect / Disconnect handler with Administrator handling
  const handleToggle = async () => {
    setError(null);

    if (realState === 'CONNECTED') {
      setPendingAction('DISCONNECTING');
      try {
        const res = await api.disconnect();
        if (res && !res.success && res.error) {
          setError(res.error);
        }
      } catch (err) {
        setError(err.message || 'Disconnection failed');
      } finally {
        await syncRealStatus();
        setPendingAction(null);
      }
    } else {
      if (!selectedServer) {
        setError('No valid server selected.');
        return;
      }
      setPendingAction('CONNECTING');
      try {
        const res = await api.connect(selectedServer);
        if (res && !res.success && res.error) {
          setError(res.error);
        }
      } catch (err) {
        setError(err.message || 'Connection failed');
      } finally {
        await syncRealStatus();
        setPendingAction(null);
      }
    }
  };

  // Connect manually using token / session code from web
  const handleConnectWithToken = async (e) => {
    e?.preventDefault();
    const raw = tokenInput.trim();
    if (!raw) return;

    setError(null);
    setPendingAction('CONNECTING');
    try {
      const res = await api.connectWithToken(raw);
      if (res && res.success) {
        setSessionBadge(res.serverName || res.serverId);
        await loadServers();
        if (res.serverId) {
          setSelectedServer(res.serverId);
        }
        setTokenInput('');
        setShowTokenInput(false);
      } else {
        setError(res?.error || 'Failed to connect using token.');
      }
    } catch (err) {
      setError(err.message || 'Token connection failed.');
    } finally {
      await syncRealStatus();
      setPendingAction(null);
    }
  };

  const displayStatus = pendingAction || realState;
  const isConnected = realState === 'CONNECTED' && !pendingAction;
  const isBusy = Boolean(pendingAction);

  return (
    <div className="vpn-container">
      {/* Header */}
      <header className="vpn-header">
        <div className="vpn-logo">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 308 320"
            role="img"
            aria-label="V logo"
          >
            <defs>
              <linearGradient id="v-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="var(--logo-start, #66CCFF)" />
                <stop offset="50%" stopColor="var(--logo-middle, #59ACFF)" />
                <stop offset="100%" stopColor="var(--logo-end, #4388E8)" />
              </linearGradient>
            </defs>
            <path d="M0 0 H86 L154 204 V320 H114 Z" fill="var(--logo-start, #66CCFF)" />
            <path d="M154 204 L223 0 H308 L193 320 H154 Z" fill="var(--logo-end, #59ACFF)" />
          </svg>
          <span className="title">Vismrit VPN</span>
        </div>
        <div className="header-badges">
          <span className={`admin-badge ${isElevated ? 'elevated' : 'standard'}`} title={isElevated ? 'Running with Administrator privileges' : 'Standard user (UAC prompt will elevate tunnel operations)'}>
            {isElevated ? 'Admin' : 'UAC'}
          </span>
          <div className={`status-pill ${displayStatus.toLowerCase()}`}>
            <span className="status-dot"></span>
            {displayStatus}
          </div>
        </div>
      </header>

      {/* Main Connection Card */}
      <main className="vpn-main">
        {/* Session Banner if connected via web token */}
        {sessionBadge && (
          <div
            style={{
              padding: '6px 10px',
              borderRadius: '6px',
              background: 'rgba(0, 230, 246, 0.1)',
              border: '1px solid rgba(0, 230, 246, 0.3)',
              color: 'var(--accent-cyan)',
              fontSize: '11px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '10px',
            }}
          >
            <span>🔗 Session: <strong>{sessionBadge}</strong></span>
            <span style={{ fontSize: '10px', opacity: 0.8 }}>Web Verified</span>
          </div>
        )}

        {/* Local Server Registry Selection */}
        <div className="field-group">
          <label htmlFor="server-select" className="field-label">
            Valid Server Configurations
          </label>
          <div className="select-wrapper">
            <select
              id="server-select"
              value={selectedServer}
              disabled={isConnected || isBusy || loadingServers || servers.length === 0}
              onChange={(e) => setSelectedServer(e.target.value)}
              className="server-dropdown"
            >
              {servers.length === 0 ? (
                <option value="">No valid configurations found in /configs</option>
              ) : (
                servers.map((srv) => (
                  <option key={srv.id} value={srv.id}>
                    {srv.name}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Token / Session Code Collapsible Panel */}
        <div className="token-section">
          <button
            type="button"
            className="token-toggle-btn"
            onClick={() => setShowTokenInput(!showTokenInput)}
          >
            {showTokenInput ? '▾ Hide Session Code Input' : '▸ Connect via Token / Session Code'}
          </button>

          {showTokenInput && (
            <form onSubmit={handleConnectWithToken} className="token-form">
              <input
                type="text"
                className="token-input"
                placeholder="Paste session token or URL..."
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                disabled={isBusy}
              />
              <button
                type="submit"
                className="token-submit-btn"
                disabled={isBusy || !tokenInput.trim()}
              >
                Connect
              </button>
            </form>
          )}
        </div>

        {/* Action Button */}
        <div className="action-area">
          <button
            type="button"
            className={`connect-button ${isConnected ? 'connected' : 'disconnected'} ${isBusy ? 'busy' : ''}`}
            onClick={handleToggle}
            disabled={isBusy || (!isConnected && !selectedServer)}
          >
            <div className="button-ring"></div>
            <div className="button-inner">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
                <line x1="12" y1="2" x2="12" y2="12" />
              </svg>
              <span className="button-label">
                {displayStatus === 'CONNECTING' && 'Connecting...'}
                {displayStatus === 'DISCONNECTING' && 'Disconnecting...'}
                {displayStatus === 'CONNECTED' && 'Disconnect'}
                {displayStatus === 'DISCONNECTED' && 'Connect'}
              </span>
            </div>
          </button>
        </div>

        {/* Error Notice */}
        {error && (
          <div className="error-banner">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{error}</span>
          </div>
        )}
      </main>

      {/* Footer Info */}
      <footer className="vpn-footer">
        <span className="status-note">
          {isConnected
            ? `Active tunnel: ${selectedServer} (WireGuard Service Running)`
            : isElevated
            ? 'Administrator privileges active: Ready to establish tunnel'
            : 'Select server or open from VisMrit Web to connect'}
        </span>
      </footer>
    </div>
  );
}
