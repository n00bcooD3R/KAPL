import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2 } from 'lucide-react';
import { getAlarms, ackAlarm } from '../services/api';

export default function AlarmTable() {
  const [alarms, setAlarms] = useState([]);

  const load = () => {
    getAlarms(100, false).then(setAlarms).catch(console.error);
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, []);

  const handleAck = async (id) => {
    await ackAlarm(id);
    load();
  };

  return (
    <div className="scada-card" style={{ padding: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
        <Bell size={20} color="var(--color-warning)" />
        <h3 className="scada-title" style={{ color: '#FFF' }}>ALARM &amp; EVENT LOG</h3>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', textAlign: 'left' }}>
              <th style={{ padding: '10px' }}>Timestamp</th>
              <th style={{ padding: '10px' }}>Zone / Tag</th>
              <th style={{ padding: '10px' }}>Severity</th>
              <th style={{ padding: '10px' }}>Message</th>
              <th style={{ padding: '10px' }}>Value</th>
              <th style={{ padding: '10px' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {alarms.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  No alarms recorded. All tunnel zones operating normally.
                </td>
              </tr>
            ) : (
              alarms.map(a => (
                <tr key={a.id} style={{ borderBottom: '1px solid rgba(30, 52, 86, 0.5)' }}>
                  <td style={{ padding: '10px', fontFamily: 'var(--font-mono)', fontSize: '0.76rem' }}>{a.timestamp}</td>
                  <td style={{ padding: '10px', fontWeight: 700 }}>{a.tag}</td>
                  <td style={{ padding: '10px' }}>
                    <span className={`badge ${a.severity === 'CRITICAL' ? 'badge-alarm' : 'badge-warning'}`}>
                      {a.severity}
                    </span>
                  </td>
                  <td style={{ padding: '10px' }}>{a.message}</td>
                  <td style={{ padding: '10px', fontFamily: 'var(--font-mono)' }}>{a.value ?? '-'}</td>
                  <td style={{ padding: '10px' }}>
                    {a.acknowledged ? (
                      <span style={{ color: 'var(--color-normal)', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem' }}>
                        <CheckCircle2 size={14} /> Acked
                      </span>
                    ) : (
                      <button
                        onClick={() => handleAck(a.id)}
                        className="btn-scada btn-cyan"
                        style={{ padding: '4px 10px', fontSize: '0.72rem' }}
                      >
                        Acknowledge
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
