import React from 'react';
import { Sliders } from 'lucide-react';

export default function TempBox({ zone, onEditSetpoint, isConnected = true, isLiveMode = false }) {
  const pv = zone?.pv;
  const warnHigh = zone?.warn_high ?? 250;
  const alarmHigh = zone?.alarm_high ?? 280;
  const isOffline = !isConnected || pv === null || pv === undefined;

  let statusClass = 'badge-normal';
  let fillColor = 'var(--color-normal)';
  let statusText = 'NORMAL';

  if (isOffline) {
    statusClass = 'badge-offline';
    fillColor = '#64748B';
    statusText = 'OFFLINE';
  } else if (pv >= alarmHigh) {
    statusClass = 'badge-alarm';
    fillColor = 'var(--color-alarm)';
    statusText = 'HIGH ALARM';
  } else if (pv >= warnHigh) {
    statusClass = 'badge-warning';
    fillColor = 'var(--color-warning)';
    statusText = 'ELEVATED';
  }

  const groupColors = {
    DRY: '#38BDF8',
    HOT: '#FB923C',
    COOL: '#22D3EE',
  };
  const accentColor = groupColors[zone?.group] || '#00F2FE';

  return (
    <div
      className="scada-card"
      style={{
        padding: '12px 10px',
        borderTop: `3px solid ${accentColor}`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '10px',
        minWidth: 0,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
        <span
          className="scada-title"
          style={{
            fontSize: '0.73rem',
            fontWeight: 800,
            color: '#E2E8F0',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
          title={zone?.name}
        >
          {zone?.name || 'Zone'}
        </span>
        {!isLiveMode && onEditSetpoint && (
          <button
            onClick={() => onEditSetpoint(zone)}
            title="Adjust Target Setpoint"
            style={{
              background: 'rgba(0, 242, 254, 0.1)',
              border: '1px solid rgba(0, 242, 254, 0.3)',
              borderRadius: '4px',
              padding: '3px 5px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              flexShrink: 0,
            }}
          >
            <Sliders size={11} color="var(--color-cyan)" />
          </button>
        )}
      </div>

      {/* Temperature Readout Only */}
      <div style={{ textAlign: 'center', padding: '4px 0' }}>
        <span className="mono-val" style={{ fontSize: '1.65rem', color: fillColor }}>
          {isOffline ? '---' : `${pv.toFixed(1)}°C`}
        </span>
      </div>

      <span
        className={`badge ${statusClass}`}
        style={{ width: '100%', justifyContent: 'center', fontSize: '0.62rem', padding: '4px 4px' }}
      >
        {statusText}
      </span>
    </div>
  );
}
