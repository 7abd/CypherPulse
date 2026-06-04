import React, { useState, useEffect } from 'react';
import { getSocket } from './utils/socket';

interface Threat {
  id: string;
  type: string;
  location: string;
  severity: string;
  ip: string;
  timestamp: string;
}

const severityStyles: Record<string, string> = {
  Low: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
  Medium: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  High: 'bg-orange-500/10 text-orange-300 border-orange-500/30',
  Critical: 'bg-red-500/10 text-red-300 border-red-500/30',
};

function App() {
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [threats, setThreats] = useState<Threat[]>([]);


  useEffect(() => {
  const fetchThreats = async () => {
    const response = await fetch(
      'http://localhost:3001/api/threats'
    );

    const result = await response.json();

    setThreats(result.data);
  };

  fetchThreats();
}, []);
  useEffect(() => {
    const socket = getSocket();

    if (socket.connected) setIsConnected(true);

    socket.on('connect', () => {
      console.log('Connected to Backend!');
      setIsConnected(true);
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('new-threat', (data: Threat) => {
      console.log('New Threat Received:', data);
      setThreats((prev) => [data, ...prev].slice(0, 20));
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('new-threat');
    };
  }, []);

  return (
    <div className="p-8 bg-slate-900 min-h-screen text-white font-sans">
      <h1 className="text-3xl font-bold mb-6 text-blue-400">CypherPulse SOC Dashboard</h1>

      <div className="flex items-center gap-3 p-4 bg-slate-800 rounded-lg w-fit mb-8">
        <span className="text-sm font-medium">System Pulse:</span>
        <span className={`text-xl ${isConnected ? 'text-green-500 animate-pulse' : 'text-red-500'}`}>
          &bull;
        </span>
        <span className="font-mono text-sm uppercase">{isConnected ? 'Online' : 'Offline'}</span>
      </div>

      <div className="bg-slate-800 rounded-xl overflow-hidden border border-slate-700">
        <div className="p-4 bg-slate-700 font-bold border-b border-slate-600">Live Threat Feed</div>
        <div className="divide-y divide-slate-700">
          {threats.length === 0 ? (
            <p className="p-4 text-slate-400">Waiting for incoming threat data...</p>
          ) : (
            threats.map((t) => (
              <div key={t.id} className="p-4 flex flex-col gap-3 md:flex-row md:justify-between md:items-center hover:bg-slate-700/50 transition-colors">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-red-400 font-mono font-bold">[{t.type}]</span>
                    <span className={`rounded border px-2 py-0.5 text-xs font-semibold ${severityStyles[t.severity] || severityStyles.Medium}`}>
                      {t.severity}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-300">
                    <span>Origin: {t.location}</span>
                    <span className="font-mono text-slate-400">IP: {t.ip}</span>
                  </div>
                </div>
                <div className="text-xs text-slate-500 font-mono">{new Date(t.timestamp).toLocaleTimeString()}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default App;