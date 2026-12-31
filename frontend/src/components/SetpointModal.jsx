import React, { useState } from 'react';
import { X } from 'lucide-react';
import { updateSetpoint } from '../services/api';

export default function SetpointModal({ zone, onClose, onSaved }) {
  const [sp, setSp] = useState(zone?.sp ?? 45);
  const [saving, setSaving] = useState(false);

  if (!zone) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSetpoint(zone.id, sp);
      if (onSaved) onSaved();
      onClose();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0,0,0,0.65)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
    }}>
      <div className="scada-card" style={{ width: '360px', padding: '22px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 className="scada-title" style={{ color: '#FFF' }}>ADJUST SETPOINT (SV)</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
            <X size={18} />
          </button>
        </div>

        <p style={{ fontSize: '0.84rem', color: 'var(--color-cyan)', fontWeight: 700, marginBottom: '12px' }}>
          {zone.name}
        </p>

        <form onSubmit={handleSubmit}>
          <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
            Target Setpoint (°C)
          </label>
          <input
            type="number"
            step="0.5"
            value={sp}
            onChange={(e) => setSp(e.target.value)}
            style={{
              width: '100%',
              padding: '10px',
              background: '#091322',
              border: '1px solid var(--border-color)',
              borderRadius: '6px',
              color: '#FFF',
              fontFamily: 'var(--font-mono)',
              fontSize: '1.1rem',
              marginBottom: '16px',
            }}
          />

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button type="button" className="btn-scada" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-scada btn-cyan" disabled={saving}>
              {saving ? 'Writing...' : 'Apply Setpoint'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
