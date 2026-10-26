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
      disconnect: async () => ({ success: true, state: 'DISCONNECTED' })
    };

export default function App() {
  const [servers, setServers] = useState([]);
  const [selectedServer, setSelectedServer] = useState('');
  const [realState, setRealState] = useState('DISCONNECTED'); // Real OS state: 'CONNECTED' | 'DISCONNECTED'
  const [pendingAction, setPendingAction] = useState(null); // 'CONNECTING' | 'DISCONNECTING' | null
  const [isElevated, setIsElevated] = useState(false);
  const [error, setError] = useState(null);
  const [loadingServers, setLoadingServers] = useState(true);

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

  const displayStatus = pendingAction || realState;
  const isConnected = realState === 'CONNECTED' && !pendingAction;
  const isBusy = Boolean(pendingAction);

  return (
    <div className="vpn-container">
      {/* Header */}
      <header className="vpn-header">
        <div className="vpn-logo">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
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
            : 'Select a validated server to establish encrypted tunnel'}
        </span>
      </footer>
    </div>
  );
}
