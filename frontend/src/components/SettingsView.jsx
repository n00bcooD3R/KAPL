import React, { useEffect, useState } from 'react';
import { Lock, Save, Settings, Power, Cpu, Thermometer, Flame } from 'lucide-react';
import { fetchConfig, saveConfig, verifyAdmin } from '../services/api';

const inputStyle = {
  width: '100%',
  padding: '8px 10px',
  background: '#091322',
  border: '1px solid var(--border-color)',
  borderRadius: '6px',
  color: '#FFF',
  fontSize: '0.84rem',
};

export default function SettingsView() {
  const [authorized, setAuthorized] = useState(false);
  const [password, setPassword] = useState('');
  const [cfg, setCfg] = useState(null);
  const [msg, setMsg] = useState('');
  const [isErr, setIsErr] = useState(false);

  useEffect(() => {
    if (authorized) {
      fetchConfig().then(setCfg).catch(console.error);
    }
  }, [authorized]);

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      await verifyAdmin(password);
      setAuthorized(true);
      setMsg('');
      setIsErr(false);
    } catch {
      setMsg('Invalid admin password (default: admin123)');
      setIsErr(true);
    }
  };

  const handleSave = async () => {
    try {
      await saveConfig(cfg);
      setMsg('FX5U-32M configuration saved and PLC engine reloaded.');
      setIsErr(false);
    } catch (err) {
      setMsg('Error saving: ' + err.message);
      setIsErr(true);
    }
  };

  const updateListItem = (listKey, idx, field, value) => {
    setCfg(prev => {
      const updated = [...(prev[listKey] || [])];
      updated[idx] = { ...updated[idx], [field]: value };
      return { ...prev, [listKey]: updated };
    });
  };

  if (!authorized) {
    return (
      <div className="scada-card" style={{ padding: '28px', maxWidth: '420px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
          <Lock size={20} color="var(--color-cyan)" />
          <h3 className="scada-title" style={{ color: '#FFF' }}>ADMINISTRATION GATEWAY</h3>
        </div>
        <form onSubmit={handleLogin}>
          <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
            Enter Admin Password
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="admin123"
            style={{ ...inputStyle, marginBottom: '12px' }}
          />
          {msg && <p style={{ color: 'var(--color-alarm)', fontSize: '0.78rem', marginBottom: '10px' }}>{msg}</p>}
          <button type="submit" className="btn-scada btn-cyan" style={{ width: '100%', justifyContent: 'center' }}>
            Unlock Settings
          </button>
        </form>
      </div>
    );
  }

  if (!cfg) return <div className="scada-card">Loading configuration...</div>;

  const isSim = Boolean(cfg.use_simulation);
  const isLogging = Boolean(cfg.logging_enabled);
  const isLinearScale = Boolean(cfg.scaling_enabled);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '960px' }}>
      {/* Section 1: Mitsubishi FX5U-32M Connection & Mode */}
      <div className="scada-card" style={{ padding: '22px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Settings size={20} color="var(--color-cyan)" />
            <h3 className="scada-title" style={{ color: '#FFF' }}>MITSUBISHI FX5U-32M PLC &amp; LOGGING CONFIGURATION</h3>
          </div>
          <span className="badge" style={{ background: 'rgba(0, 242, 254, 0.1)', color: 'var(--color-cyan)', border: '1px solid rgba(0, 242, 254, 0.4)' }}>
            SLMP / MC PROTOCOL 3E BINARY
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '18px' }}>
          <div>
            <label style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>FX5U PLC IP Address</label>
            <input
              value={cfg.plc_ip || ''}
              onChange={(e) => setCfg({ ...cfg, plc_ip: e.target.value })}
              placeholder="192.168.3.39"
              style={inputStyle}
            />
          </div>
          <div>
            <label style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>MC Protocol Port (TCP)</label>
            <input
              type="number"
              value={cfg.plc_port ?? 5002}
              onChange={(e) => setCfg({ ...cfg, plc_port: Number(e.target.value) })}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Log Interval (Seconds)</label>
            <input
              type="number"
              min="1"
              value={cfg.log_interval_seconds ?? 5}
              onChange={(e) => setCfg({ ...cfg, log_interval_seconds: Number(e.target.value) })}
              style={inputStyle}
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px', marginBottom: '14px' }}>
          <button
            type="button"
            onClick={() => setCfg({ ...cfg, use_simulation: !isSim })}
            className="btn-scada"
            style={{
              justifyContent: 'space-between',
              padding: '10px 14px',
              background: isSim ? 'rgba(0, 242, 254, 0.14)' : 'rgba(0, 230, 118, 0.14)',
              borderColor: isSim ? 'var(--color-cyan)' : 'var(--color-normal)',
              color: '#FFFFFF',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Power size={15} color={isSim ? 'var(--color-cyan)' : 'var(--color-normal)'} />
              Operation Mode
            </span>
            <span style={{ fontWeight: 800, fontSize: '0.75rem', color: isSim ? 'var(--color-cyan)' : 'var(--color-normal)' }}>
              {isSim ? 'SIMULATION ON' : 'PLC LIVE MODE'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCfg({ ...cfg, logging_enabled: !isLogging })}
            className="btn-scada"
            style={{
              justifyContent: 'space-between',
              padding: '10px 14px',
              background: isLogging ? 'rgba(0, 230, 118, 0.14)' : 'rgba(255, 51, 102, 0.14)',
              borderColor: isLogging ? 'var(--color-normal)' : 'var(--color-alarm)',
              color: '#FFFFFF',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Power size={15} color={isLogging ? 'var(--color-normal)' : 'var(--color-alarm)'} />
              SQLite Data Logging
            </span>
            <span style={{ fontWeight: 800, fontSize: '0.75rem', color: isLogging ? 'var(--color-normal)' : 'var(--color-alarm)' }}>
              {isLogging ? 'ENABLED' : 'DISABLED'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCfg({ ...cfg, scaling_enabled: !isLinearScale })}
            className="btn-scada"
            style={{
              justifyContent: 'space-between',
              padding: '10px 14px',
              background: 'rgba(148, 163, 184, 0.1)',
              borderColor: 'var(--border-color)',
              color: '#FFFFFF',
            }}
          >
            <span style={{ fontSize: '0.8rem' }}>Analog Temp Scaling</span>
            <span style={{ fontWeight: 800, fontSize: '0.72rem', color: 'var(--color-cyan)' }}>
              {isLinearScale ? 'LINEAR (RAW→°C)' : 'PER-ZONE SCALE'}
            </span>
          </button>
        </div>

        {isLinearScale && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginTop: '10px' }}>
            <div>
              <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Raw Min</label>
              <input type="number" value={cfg.raw_min ?? 0} onChange={(e) => setCfg({ ...cfg, raw_min: Number(e.target.value) })} style={inputStyle} />
            </div>
            <div>
              <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Raw Max</label>
              <input type="number" value={cfg.raw_max ?? 4000} onChange={(e) => setCfg({ ...cfg, raw_max: Number(e.target.value) })} style={inputStyle} />
            </div>
            <div>
              <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Temp Min (°C)</label>
              <input type="number" value={cfg.temp_min ?? 0} onChange={(e) => setCfg({ ...cfg, temp_min: Number(e.target.value) })} style={inputStyle} />
            </div>
            <div>
              <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Temp Max (°C)</label>
              <input type="number" value={cfg.temp_max ?? 400} onChange={(e) => setCfg({ ...cfg, temp_max: Number(e.target.value) })} style={inputStyle} />
            </div>
          </div>
        )}
      </div>

      {/* Section 2: Motor & Heater Output Registers */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
        <div className="scada-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <Cpu size={18} color="var(--color-normal)" />
            <h4 className="scada-title" style={{ color: '#FFF' }}>MOTOR OUTPUT REGISTERS (6 MOTORS)</h4>
          </div>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
            Enter FX5U output/coil register to monitor ON/OFF status (e.g. Y0–Y5, M10, X0, or D200.0).
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {(cfg.motors || []).map((m, idx) => (
              <div key={m.id} style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: '8px', alignItems: 'center' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#E2E8F0' }}>
                  M{idx + 1}: {m.name}
                </span>
                <input
                  value={m.register || ''}
                  onChange={(e) => updateListItem('motors', idx, 'register', e.target.value.toUpperCase())}
                  placeholder={`Y${idx}`}
                  style={{ ...inputStyle, fontFamily: 'var(--font-mono)', textAlign: 'center' }}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="scada-card" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <Flame size={18} color="#FB923C" />
            <h4 className="scada-title" style={{ color: '#FFF' }}>HEATER OUTPUT REGISTERS (HT1 - HT5)</h4>
          </div>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
            Enter FX5U octal output or relay register for each heater (e.g. Y6, Y7, Y10, Y11, Y12).
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {(cfg.heaters || []).map((h, idx) => (
              <div key={h.id} style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: '8px', alignItems: 'center' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#E2E8F0' }}>
                  {h.name}
                </span>
                <input
                  value={h.register || ''}
                  onChange={(e) => updateListItem('heaters', idx, 'register', e.target.value.toUpperCase())}
                  placeholder="Y6"
                  style={{ ...inputStyle, fontFamily: 'var(--font-mono)', textAlign: 'center' }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Section 3: Temperature Sensor Registers (T1 - T10) */}
      <div className="scada-card" style={{ padding: '18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <Thermometer size={18} color="var(--color-cyan)" />
          <h4 className="scada-title" style={{ color: '#FFF' }}>TEMPERATURE SENSOR REGISTERS (10 ZONES)</h4>
        </div>
        <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
          Map each tunnel temperature sensor to its FX5U data register (e.g. D100, D102, W0, R100) and scale multiplier (0.1 = raw ÷ 10).
        </p>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', textAlign: 'left' }}>
                <th style={{ padding: '8px' }}>Zone</th>
                <th style={{ padding: '8px', width: '120px' }}>FX5U Register</th>
                <th style={{ padding: '8px', width: '100px' }}>Scale</th>
                <th style={{ padding: '8px', width: '110px' }}>Warn (°C)</th>
                <th style={{ padding: '8px', width: '110px' }}>Alarm (°C)</th>
              </tr>
            </thead>
            <tbody>
              {(cfg.zones || []).map((z, idx) => (
                <tr key={z.id} style={{ borderBottom: '1px solid rgba(30, 52, 86, 0.4)' }}>
                  <td style={{ padding: '6px 8px', fontWeight: 600, color: '#E2E8F0' }}>{z.name}</td>
                  <td style={{ padding: '6px 8px' }}>
                    <input
                      value={z.register || ''}
                      onChange={(e) => updateListItem('zones', idx, 'register', e.target.value.toUpperCase())}
                      placeholder="D100"
                      style={{ ...inputStyle, fontFamily: 'var(--font-mono)', textAlign: 'center' }}
                    />
                  </td>
                  <td style={{ padding: '6px 8px' }}>
                    <input
                      type="number"
                      step="0.01"
                      value={z.scale ?? 0.1}
                      onChange={(e) => updateListItem('zones', idx, 'scale', Number(e.target.value))}
                      style={{ ...inputStyle, fontFamily: 'var(--font-mono)', textAlign: 'center' }}
                    />
                  </td>
                  <td style={{ padding: '6px 8px' }}>
                    <input
                      type="number"
                      value={z.warn_high ?? 250}
                      onChange={(e) => updateListItem('zones', idx, 'warn_high', Number(e.target.value))}
                      style={{ ...inputStyle, fontFamily: 'var(--font-mono)', textAlign: 'center' }}
                    />
                  </td>
                  <td style={{ padding: '6px 8px' }}>
                    <input
                      type="number"
                      value={z.alarm_high ?? 280}
                      onChange={(e) => updateListItem('zones', idx, 'alarm_high', Number(e.target.value))}
                      style={{ ...inputStyle, fontFamily: 'var(--font-mono)', textAlign: 'center' }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Save Bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
        <button className="btn-scada btn-cyan" onClick={handleSave} style={{ padding: '11px 22px' }}>
          <Save size={16} /> Save FX5U Settings &amp; Reload Engine
        </button>
        {msg && (
          <span style={{ color: isErr ? 'var(--color-alarm)' : 'var(--color-normal)', fontSize: '0.84rem', fontWeight: 600 }}>
            {msg}
          </span>
        )}
      </div>
    </div>
  );
}
