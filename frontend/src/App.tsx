import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { getSocket } from './utils/socket';

interface Threat {
  id: string;
  type: string;
  location: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  ip: string;
  timestamp: string;
  status?: ThreatStatus;
  updatedAt?: { _seconds?: number; seconds?: number } | string;
}

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001';
type ThreatStatus = 'active' | 'investigating' | 'blocked' | 'resolved';

const severityStyles: Record<Threat['severity'], string> = {
  Low: 'bg-emerald-500/10 text-emerald-200 border-emerald-500/30',
  Medium: 'bg-amber-500/10 text-amber-200 border-amber-500/30',
  High: 'bg-orange-500/10 text-orange-200 border-orange-500/30',
  Critical: 'bg-red-500/10 text-red-200 border-red-500/30',
};

const severityRank: Record<Threat['severity'], number> = {
  Low: 1,
  Medium: 2,
  High: 3,
  Critical: 4,
};

const statusStyles: Record<ThreatStatus, string> = {
  active: 'bg-cyan-500/10 text-cyan-200 border-cyan-500/30',
  investigating: 'bg-violet-500/10 text-violet-200 border-violet-500/30',
  blocked: 'bg-red-500/10 text-red-200 border-red-500/30',
  resolved: 'bg-emerald-500/10 text-emerald-200 border-emerald-500/30',
};

const statusLabels: Record<ThreatStatus, string> = {
  active: 'Active',
  investigating: 'Investigating',
  blocked: 'Blocked',
  resolved: 'Resolved',
};

function App() {
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [updatingThreatId, setUpdatingThreatId] = useState<string | null>(null);
  const [threats, setThreats] = useState<Threat[]>([]);
  const [selectedThreat, setSelectedThreat] = useState<Threat | null>(null);

  const mergeThreat = useCallback((updatedThreat: Threat) => {
    setThreats((prev) =>
      prev.map((threat) => (threat.id === updatedThreat.id ? { ...threat, ...updatedThreat } : threat))
    );
    setSelectedThreat((current) =>
      current?.id === updatedThreat.id ? { ...current, ...updatedThreat } : current
    );
  }, []);

  useEffect(() => {
    const fetchThreats = async () => {
      try {
        const response = await fetch(`${API_URL}/api/threats`);

        if (!response.ok) {
          throw new Error('Threat history request failed');
        }

        const result = await response.json();
        const nextThreats = Array.isArray(result.data) ? result.data : [];

        setThreats(nextThreats);
        setSelectedThreat(nextThreats[0] || null);
      } catch (_err) {
        setError('Unable to load threat history. Check the API URL and Firebase configuration.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchThreats();
  }, []);

  useEffect(() => {
    const socket = getSocket();

    if (socket.connected) setIsConnected(true);

    socket.on('connect', () => {
      setIsConnected(true);
      setError(null);
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('new-threat', (data: Threat) => {
      setThreats((prev) => [data, ...prev].slice(0, 20));
      setSelectedThreat((current) => current || data);
    });

    socket.on('threat-updated', (data: Threat) => {
      mergeThreat(data);
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('new-threat');
      socket.off('threat-updated');
    };
  }, [mergeThreat]);

  const updateThreatStatus = async (threat: Threat, status: ThreatStatus) => {
    setActionError(null);
    setUpdatingThreatId(threat.id);

    try {
      const response = await fetch(`${API_URL}/api/threats/${threat.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Threat status update failed');
      }

      mergeThreat(result.data);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update threat status.');
    } finally {
      setUpdatingThreatId(null);
    }
  };

  const metrics = useMemo(() => {
    const criticalCount = threats.filter((threat) => threat.severity === 'Critical').length;
    const highRiskCount = threats.filter((threat) => severityRank[threat.severity] >= 3).length;
    const blockedCount = threats.filter((threat) => threat.status === 'blocked').length;
    const topSeverity = threats.reduce<Threat['severity'] | 'None'>((highest, threat) => {
      if (highest === 'None') return threat.severity;
      return severityRank[threat.severity] > severityRank[highest] ? threat.severity : highest;
    }, 'None');

    return {
      criticalCount,
      highRiskCount,
      blockedCount,
      topSeverity,
      total: threats.length,
    };
  }, [threats]);

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-5 py-6 sm:px-8 lg:px-10">
        <header className="flex flex-col gap-4 border-b border-neutral-800 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-cyan-300">CypherPulse</p>
            <h1 className="mt-2 text-3xl font-semibold text-white sm:text-4xl">SOC Threat Monitor</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-400">
              Live Firebase-backed threat telemetry with Socket.io updates for active security monitoring.
            </p>
          </div>

          <div className="flex w-fit items-center gap-3 rounded border border-neutral-800 bg-neutral-900 px-4 py-3">
            <span className={`h-3 w-3 rounded-full ${isConnected ? 'bg-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.8)]' : 'bg-red-400'}`} />
            <div>
              <p className="text-xs uppercase tracking-widest text-neutral-500">System Pulse</p>
              <p className="font-mono text-sm text-neutral-100">{isConnected ? 'Online' : 'Offline'}</p>
            </div>
          </div>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Metric label="Tracked Events" value={metrics.total.toString()} />
          <Metric label="High Risk" value={metrics.highRiskCount.toString()} />
          <Metric label="Critical" value={metrics.criticalCount.toString()} />
          <Metric label="Blocked" value={metrics.blockedCount.toString()} />
        </section>

        {error && (
          <div className="rounded border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-100">
            {error}
          </div>
        )}

        <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="overflow-hidden rounded border border-neutral-800 bg-neutral-900">
            <div className="flex items-center justify-between border-b border-neutral-800 px-4 py-3">
              <h2 className="font-semibold text-white">Live Threat Feed</h2>
              <span className="font-mono text-xs text-neutral-500">Latest 20</span>
            </div>

            <div className="divide-y divide-neutral-800">
              {isLoading && <p className="px-4 py-6 text-sm text-neutral-400">Loading threat history...</p>}

              {!isLoading && threats.length === 0 && (
                <p className="px-4 py-6 text-sm text-neutral-400">Waiting for incoming threat data...</p>
              )}

              {threats.map((threat) => (
                <button
                  key={threat.id}
                  className={`flex w-full flex-col gap-3 px-4 py-4 text-left transition-colors hover:bg-neutral-800/70 md:flex-row md:items-center md:justify-between ${
                    selectedThreat?.id === threat.id ? 'bg-neutral-800' : ''
                  }`}
                  onClick={() => setSelectedThreat(threat)}
                  type="button"
                >
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-sm font-bold text-cyan-200">[{threat.type}]</span>
                      <span className={`rounded border px-2 py-0.5 text-xs font-semibold ${severityStyles[threat.severity]}`}>
                        {threat.severity}
                      </span>
                      <StatusBadge status={threat.status || 'active'} />
                    </span>
                    <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-neutral-300">
                      <span>Origin: {threat.location}</span>
                      <span className="font-mono text-neutral-400">IP: {threat.ip}</span>
                    </span>
                  </span>
                  <span className="font-mono text-xs text-neutral-500">
                    {new Date(threat.timestamp).toLocaleString()}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <aside className="rounded border border-neutral-800 bg-neutral-900 p-5">
            <h2 className="text-lg font-semibold text-white">Threat Detail</h2>

            {selectedThreat ? (
              <div className="mt-5 space-y-4">
                <span className={`inline-flex rounded border px-2 py-1 text-xs font-semibold ${severityStyles[selectedThreat.severity]}`}>
                  {selectedThreat.severity}
                </span>
                <StatusBadge status={selectedThreat.status || 'active'} />
                <Detail label="Type" value={selectedThreat.type} />
                <Detail label="Origin" value={selectedThreat.location} />
                <Detail label="Source IP" value={selectedThreat.ip} mono />
                <Detail label="Status" value={statusLabels[selectedThreat.status || 'active']} />
                <Detail label="Detected" value={new Date(selectedThreat.timestamp).toLocaleString()} mono />
                <Detail label="Record ID" value={selectedThreat.id} mono />

                <div className="border-t border-neutral-800 pt-4">
                  <p className="text-xs uppercase tracking-widest text-neutral-500">Response Actions</p>
                  <div className="mt-3 grid gap-2">
                    <ActionButton
                      disabled={updatingThreatId === selectedThreat.id || selectedThreat.status === 'blocked'}
                      label="Block Source"
                      onClick={() => updateThreatStatus(selectedThreat, 'blocked')}
                      tone="danger"
                    />
                    <ActionButton
                      disabled={updatingThreatId === selectedThreat.id || selectedThreat.status === 'investigating'}
                      label="Mark Investigating"
                      onClick={() => updateThreatStatus(selectedThreat, 'investigating')}
                    />
                    <ActionButton
                      disabled={updatingThreatId === selectedThreat.id || selectedThreat.status === 'resolved'}
                      label="Resolve Threat"
                      onClick={() => updateThreatStatus(selectedThreat, 'resolved')}
                      tone="success"
                    />
                  </div>
                  {updatingThreatId === selectedThreat.id && (
                    <p className="mt-3 text-xs text-neutral-400">Updating threat status...</p>
                  )}
                  {actionError && <p className="mt-3 text-xs text-red-200">{actionError}</p>}
                </div>
              </div>
            ) : (
              <p className="mt-5 text-sm leading-6 text-neutral-400">Select a feed item to inspect its details.</p>
            )}
          </aside>
        </section>
      </div>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-neutral-800 bg-neutral-900 px-4 py-4">
      <p className="text-xs uppercase tracking-widest text-neutral-500">{label}</p>
      <p className="mt-2 font-mono text-2xl font-semibold text-white">{value}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: ThreatStatus }) {
  return (
    <span className={`rounded border px-2 py-0.5 text-xs font-semibold ${statusStyles[status]}`}>
      {statusLabels[status]}
    </span>
  );
}

function ActionButton({
  disabled,
  label,
  onClick,
  tone = 'default',
}: {
  disabled: boolean;
  label: string;
  onClick: () => void;
  tone?: 'default' | 'danger' | 'success';
}) {
  const toneStyles = {
    default: 'border-neutral-700 bg-neutral-800 text-neutral-100 hover:bg-neutral-700',
    danger: 'border-red-500/40 bg-red-500/10 text-red-100 hover:bg-red-500/20',
    success: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100 hover:bg-emerald-500/20',
  };

  return (
    <button
      className={`rounded border px-3 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${toneStyles[tone]}`}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );
}

function Detail({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-widest text-neutral-500">{label}</p>
      <p className={`mt-1 break-words text-sm text-neutral-100 ${mono ? 'font-mono' : ''}`}>{value}</p>
    </div>
  );
}

export default App;
