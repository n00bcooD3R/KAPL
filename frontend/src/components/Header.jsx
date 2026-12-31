import React, { useState, useEffect } from 'react';
import { Activity, Clock, ShieldCheck } from 'lucide-react';

export default function Header({ telemetry }) {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const status = telemetry?.status_summary || 'OPERATIONAL';
  const mode = telemetry?.mode || 'SIMULATION';
  const isAlarm = status === 'ALARM';
  const isWarn = status === 'WARNING';

  const statusClass = isAlarm ? 'badge-alarm' : isWarn ? 'badge-warning' : 'badge-normal';

  return (
    <header style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '10px 20px',
      background: 'linear-gradient(90deg, #091322 0%, #0D1B30 50%, #091322 100%)',
      borderBottom: '1px solid var(--border-color)',
      marginBottom: '14px',
      flexWrap: 'wrap',
      gap: '12px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <img
          src="/kapl-logo.png"
          alt="Karnataka Antibiotics & Pharmaceuticals Limited"
          style={{
            height: '54px',
            width: 'auto',
            display: 'block',
            objectFit: 'contain',
          }}
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <span className={`badge ${statusClass}`}>
          <Activity size={13} />
          SYSTEM ONLINE • {status}
        </span>

        <span className="badge" style={{
          background: 'rgba(0, 242, 254, 0.1)',
          color: 'var(--color-cyan)',
          border: '1px solid rgba(0, 242, 254, 0.4)',
        }}>
          <ShieldCheck size={13} />
          {mode}
        </span>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          padding: '6px 12px',
          background: '#091322',
          border: '1px solid var(--border-color)',
          borderRadius: '8px',
          fontSize: '0.8rem',
          fontFamily: 'var(--font-mono)',
          color: '#E2E8F0',
        }}>
          <Clock size={14} color="var(--color-cyan)" />
          {now.toLocaleTimeString()}
        </div>
      </div>
    </header>
  );
}
