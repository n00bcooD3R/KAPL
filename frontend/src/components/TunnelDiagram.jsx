import React, { useEffect, useRef } from 'react';
import { Power, OctagonAlert, Play, Flame } from 'lucide-react';
import { LOGICAL_W, LOGICAL_H, createTunnelState, renderTunnelFrame } from '../utils/tunnelRenderer';

function MotorPill({ motor, onToggle, label, align = 'left', readOnly = false }) {
  const isRunning = Boolean(motor?.running);
  const badgeStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '3px 11px',
    borderRadius: '999px',
    border: `1.5px solid ${isRunning ? '#00E676' : '#FF3366'}`,
    background: isRunning ? 'rgba(6, 78, 59, 0.92)' : 'rgba(63, 29, 43, 0.92)',
    color: isRunning ? '#6EE7B7' : '#FDA4AF',
    fontSize: '0.67rem',
    fontWeight: 800,
    cursor: readOnly ? 'default' : 'pointer',
    boxShadow: isRunning ? '0 0 10px rgba(0, 230, 118, 0.28)' : '0 0 8px rgba(255, 51, 102, 0.25)',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: align === 'center' ? 'center' : 'flex-start', gap: '4px' }}>
      <div style={{ fontSize: '0.67rem', fontWeight: 800, color: '#E2E8F0', letterSpacing: '0.03em', whiteSpace: 'nowrap' }}>
        {label}
      </div>
      {readOnly ? (
        <span style={badgeStyle}>
          <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: isRunning ? '#00E676' : '#FF3366' }} />
          {isRunning ? 'ON' : 'OFF'}
        </span>
      ) : (
        <button onClick={() => onToggle && onToggle(motor.id, !isRunning)} style={badgeStyle}>
          <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: isRunning ? '#00E676' : '#FF3366' }} />
          {isRunning ? 'ON' : 'OFF'}
        </button>
      )}
    </div>
  );
}

export default function TunnelDiagram({
  telemetry,
  onToggleMotor,
  onToggleHeater,
  onStartAll,
  onEmergencyStop,
}) {
  const canvasRef = useRef(null);
  const telemetryRef = useRef(telemetry);
  const simStateRef = useRef(null);

  useEffect(() => {
    telemetryRef.current = telemetry;
  }, [telemetry]);

  useEffect(() => {
    if (!simStateRef.current) {
      simStateRef.current = createTunnelState();
    }
    let rafId;
    let lastTime = performance.now();

    const loop = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const targetW = LOGICAL_W * dpr;
        const targetH = LOGICAL_H * dpr;
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        ctx.save();
        ctx.scale(dpr, dpr);
        renderTunnelFrame(ctx, simStateRef.current, telemetryRef.current, dt);
        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const isLiveMode = telemetry?.is_simulation === false;
  const motors = telemetry?.motors || {};
  const heaters = telemetry?.heaters || {};
  const temps = telemetry?.temperatures || {};

  const m1 = motors.m1 || { id: 'm1', number: 1, name: 'Dry Zone Blower', register: 'Y0', running: false };
  const m2 = motors.m2 || { id: 'm2', number: 2, name: 'Hot Zone Blower', register: 'Y1', running: false };
  const m3 = motors.m3 || { id: 'm3', number: 3, name: 'Cooling Zone Blower', register: 'Y2', running: false };
  const m4 = motors.m4 || { id: 'm4', number: 4, name: 'Heater Recirculation Blower', register: 'Y3', running: false };
  const m5 = motors.m5 || { id: 'm5', number: 5, name: 'Exhaust Blower', register: 'Y4', running: false };
  const m6 = motors.m6 || { id: 'm6', number: 6, name: 'Conveyor Drive Motor', register: 'Y5', running: false };

  const heaterList = ['ht1', 'ht2', 'ht3', 'ht4', 'ht5'].map((id, idx) =>
    heaters[id] || { id, number: idx + 1, name: `Heater HT${idx + 1}`, register: '', running: false }
  );

  const dryTemp = temps.t1?.pv;
  const hotTemp = temps.t5?.pv;
  const coolTemp = temps.t10?.pv;

  const dryAirflow = telemetry?.dry_airflow ?? 0;
  const coolAirflow = telemetry?.cool_airflow ?? 0;
  const convSpeed = telemetry?.conveyor_speed ?? 0;

  const runningCount = [m1, m2, m3, m4, m5, m6].filter(m => m.running).length;

  return (
    <div className="scada-card" style={{ padding: '16px', position: 'relative' }}>
      {/* Top Bar */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '12px',
        flexWrap: 'wrap',
        gap: '10px',
      }}>
        <div>
          <div className="scada-title" style={{ color: '#FFFFFF', fontSize: '0.9rem' }}>
            STERILIZING &amp; FILLING TUNNEL CONVEYOR — {isLiveMode ? 'FX5U LIVE MONITOR' : 'SIMULATION SYNOPTIC'}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px' }}>
            {isLiveMode
              ? `FX5U-32M Live Status • ${runningCount}/6 Motors Running • Read-Only Monitoring`
              : `Click any motor or heater button to toggle • ${runningCount}/6 Motors Running • Conveyor Speed: ${convSpeed.toFixed(1)} m/min`}
          </div>
        </div>

        {/* Hide START ALL / EMERGENCY STOP buttons in Live Mode */}
        {!isLiveMode && (
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              onClick={onStartAll}
              className="btn-scada"
              style={{
                background: 'rgba(0, 230, 118, 0.14)',
                borderColor: 'var(--color-normal)',
                color: 'var(--color-normal)',
                padding: '6px 12px',
                fontSize: '0.75rem',
              }}
            >
              <Play size={14} /> START ALL
            </button>
            <button
              onClick={onEmergencyStop}
              className="btn-scada"
              style={{
                background: 'rgba(255, 51, 102, 0.16)',
                borderColor: 'var(--color-alarm)',
                color: 'var(--color-alarm)',
                padding: '6px 12px',
                fontSize: '0.75rem',
              }}
            >
              <OctagonAlert size={14} /> EMERGENCY STOP
            </button>
          </div>
        )}
      </div>

      {/* Responsive 1280x540 Canvas Stage */}
      <div style={{
        position: 'relative',
        width: '100%',
        aspectRatio: `${LOGICAL_W} / ${LOGICAL_H}`,
        minWidth: '820px',
        background: 'radial-gradient(circle at 50% 45%, #11223D 0%, #070E1A 82%)',
        borderRadius: '10px',
        border: '1px solid #1E3456',
        overflow: 'hidden',
      }}>
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: '100%', display: 'block' }}
        />

        {/* Zone Header Brackets */}
        <div style={{ position: 'absolute', top: '2.5%', left: '14.5%', width: '17.5%', textAlign: 'center', pointerEvents: 'none' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#38BDF8', letterSpacing: '0.12em' }}>DRY ZONE</div>
          <div style={{ height: '6px', borderTop: '1.5px solid #38BDF8', borderLeft: '1.5px solid #38BDF8', borderRight: '1.5px solid #38BDF8', marginTop: '3px' }} />
        </div>

        <div style={{ position: 'absolute', top: '2.5%', left: '34%', width: '28%', textAlign: 'center', pointerEvents: 'none' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#FB923C', letterSpacing: '0.12em' }}>HOT ZONE (STERILIZATION)</div>
          <div style={{ height: '6px', borderTop: '1.5px solid #FB923C', borderLeft: '1.5px solid #FB923C', borderRight: '1.5px solid #FB923C', marginTop: '3px' }} />
        </div>

        <div style={{ position: 'absolute', top: '2.5%', left: '63.8%', width: '17%', textAlign: 'center', pointerEvents: 'none' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#22D3EE', letterSpacing: '0.12em' }}>COOLING ZONE</div>
          <div style={{ height: '6px', borderTop: '1.5px solid #22D3EE', borderLeft: '1.5px solid #22D3EE', borderRight: '1.5px solid #22D3EE', marginTop: '3px' }} />
        </div>

        <div style={{ position: 'absolute', top: '2.5%', left: '84.2%', width: '7.5%', textAlign: 'center', pointerEvents: 'none' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#F59E0B', letterSpacing: '0.12em' }}>EXHAUST</div>
          <div style={{ height: '6px', borderTop: '1.5px solid #F59E0B', borderLeft: '1.5px solid #F59E0B', borderRight: '1.5px solid #F59E0B', marginTop: '3px' }} />
        </div>

        {/* Temperature Readouts inside Zones */}
        <div style={{ position: 'absolute', top: '12%', left: '28.5%', pointerEvents: 'none' }}>
          {!isLiveMode && (
            <>
              <div style={{ fontSize: '0.65rem', color: '#94A3B8', fontWeight: 700 }}>Airflow</div>
              <div className="mono-val" style={{ fontSize: '0.82rem', color: '#38BDF8' }}>{dryAirflow} CFM</div>
            </>
          )}
          <div className="mono-val" style={{ fontSize: '0.86rem', color: '#E2E8F0' }}>
            {dryTemp != null ? `${dryTemp.toFixed(1)}°C` : '---'}
          </div>
        </div>

        <div style={{
          position: 'absolute',
          top: '37.5%',
          left: '55.5%',
          padding: '2px 8px',
          background: 'rgba(15, 23, 42, 0.86)',
          border: '1px solid #FB923C',
          borderRadius: '5px',
          pointerEvents: 'none',
        }}>
          <span className="mono-val" style={{ fontSize: '0.85rem', color: '#FEF08A' }}>
            {hotTemp != null ? `${hotTemp.toFixed(1)}°C` : '---'}
          </span>
        </div>

        <div style={{ position: 'absolute', top: '12%', left: '77%', pointerEvents: 'none' }}>
          {!isLiveMode && (
            <>
              <div style={{ fontSize: '0.65rem', color: '#94A3B8', fontWeight: 700 }}>Airflow</div>
              <div className="mono-val" style={{ fontSize: '0.82rem', color: '#22D3EE' }}>{coolAirflow} CFM</div>
            </>
          )}
          <div className="mono-val" style={{ fontSize: '0.86rem', color: '#E2E8F0' }}>
            {coolTemp != null ? `${coolTemp.toFixed(1)}°C` : '---'}
          </div>
        </div>

        {/* Motor Status Indicators on Canvas (Clickable in Simulation, Read-Only in Live Mode) */}
        <div style={{ position: 'absolute', top: '12%', left: '10%' }}>
          <MotorPill motor={m1} onToggle={onToggleMotor} readOnly={isLiveMode} label={`M1: DRY ZONE BLOWER${m1.register ? ` (${m1.register})` : ''}`} />
        </div>
        <div style={{ position: 'absolute', top: '11%', left: '37.5%' }}>
          <MotorPill motor={m2} onToggle={onToggleMotor} readOnly={isLiveMode} label={`M2: HOT ZONE BLOWER${m2.register ? ` (${m2.register})` : ''}`} />
        </div>
        <div style={{ position: 'absolute', top: '12%', left: '61.5%' }}>
          <MotorPill motor={m3} onToggle={onToggleMotor} readOnly={isLiveMode} label={`M3: COOLING BLOWER${m3.register ? ` (${m3.register})` : ''}`} />
        </div>
        <div style={{ position: 'absolute', bottom: '3.5%', left: '48%', transform: 'translateX(-50%)' }}>
          <MotorPill motor={m4} onToggle={onToggleMotor} readOnly={isLiveMode} label={`M4: RECIRCULATION BLOWER${m4.register ? ` (${m4.register})` : ''}`} align="center" />
        </div>
        <div style={{ position: 'absolute', top: '57%', left: '88.5%' }}>
          <MotorPill motor={m5} onToggle={onToggleMotor} readOnly={isLiveMode} label={`M5: EXHAUST${m5.register ? ` (${m5.register})` : ''}`} />
        </div>
        <div style={{ position: 'absolute', bottom: '4%', left: '87.5%' }}>
          <MotorPill motor={m6} onToggle={onToggleMotor} readOnly={isLiveMode} label={`M6: CONVEYOR${m6.register ? ` (${m6.register})` : ''}`} />
        </div>
      </div>

      {/* Live Mode: Read-Only Motor Status Summary (Shows which motor is ON from FX5U) */}
      {/* Simulation Mode: Clickable Motor + Heater Control Buttons */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
        gap: '8px',
        marginTop: '12px',
      }}>
        {[m1, m2, m3, m4, m5, m6].map(m => (
          <div
            key={m.id}
            onClick={() => !isLiveMode && onToggleMotor(m.id, !m.running)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 10px',
              background: '#091322',
              border: `1px solid ${m.running ? 'rgba(0, 230, 118, 0.45)' : 'rgba(255, 51, 102, 0.35)'}`,
              borderRadius: '8px',
              cursor: isLiveMode ? 'default' : 'pointer',
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#E2E8F0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                M{m.number || m.id.replace('m', '')}: {m.name}
              </div>
              <div style={{ fontSize: '0.65rem', color: m.running ? 'var(--color-normal)' : 'var(--color-alarm)', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                {m.register ? `[${m.register}] • ` : ''}{m.running ? 'MOTOR ON' : 'MOTOR OFF'}
              </div>
            </div>
            <Power size={15} color={m.running ? 'var(--color-normal)' : 'var(--color-alarm)'} />
          </div>
        ))}
      </div>

      {/* Heater Buttons: Clickable in Simulation Mode, Removed in Live Mode */}
      {!isLiveMode && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '8px',
          marginTop: '8px',
        }}>
          {heaterList.map(h => (
            <button
              key={h.id}
              onClick={() => onToggleHeater && onToggleHeater(h.id, !h.running)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 10px',
                background: h.running ? 'rgba(249, 115, 22, 0.14)' : '#091322',
                border: `1px solid ${h.running ? '#FB923C' : 'rgba(255, 51, 102, 0.35)'}`,
                borderRadius: '8px',
                cursor: 'pointer',
                color: '#FFFFFF',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.72rem', fontWeight: 700 }}>
                <Flame size={14} color={h.running ? '#FB923C' : '#64748B'} />
                {h.name} {h.register ? `(${h.register})` : ''}
              </span>
              <span style={{
                fontSize: '0.68rem',
                fontWeight: 800,
                color: h.running ? '#FDBA74' : '#FDA4AF',
              }}>
                {h.running ? 'ON' : 'OFF'}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
