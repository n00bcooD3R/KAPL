import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import TunnelDiagram from './components/TunnelDiagram';
import TempBox from './components/TempBox';
import TrendChart from './components/TrendChart';
import AlarmTable from './components/AlarmTable';
import ExportModal from './components/ExportModal';
import SettingsView from './components/SettingsView';
import SetpointModal from './components/SetpointModal';

import {
  fetchLiveData,
  fetchHistory,
  connectWebSocket,
  toggleMotor,
  toggleHeater,
  startAllMotors,
  emergencyStopAll,
} from './services/api';

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [telemetry, setTelemetry] = useState(null);
  const [history, setHistory] = useState([]);
  const [activeAlarms, setActiveAlarms] = useState([]);
  const [editZone, setEditZone] = useState(null);

  useEffect(() => {
    fetchLiveData().then(setTelemetry).catch(console.error);
    fetchHistory(60).then(setHistory).catch(console.error);

    const ws = connectWebSocket(
      (data) => {
        setTelemetry(data);
        setHistory(prev => [...prev.slice(-59), data]);
        if (data.active_alarms) {
          setActiveAlarms(data.active_alarms);
        }
      },
      (err) => console.error('WebSocket error:', err)
    );

    return () => ws.close();
  }, []);

  const handleToggleMotor = async (motorId, running) => {
    try {
      await toggleMotor(motorId, running);
    } catch (e) {
      console.error(e);
    }
  };

  const handleToggleHeater = async (heaterId, running) => {
    try {
      await toggleHeater(heaterId, running);
    } catch (e) {
      console.error(e);
    }
  };

  const handleStartAll = async () => {
    try {
      await startAllMotors();
    } catch (e) {
      console.error(e);
    }
  };

  const handleEmergencyStop = async () => {
    try {
      await emergencyStopAll();
    } catch (e) {
      console.error(e);
    }
  };

  const isLiveMode = telemetry?.is_simulation === false;
  const tempsObj = telemetry?.temperatures || {};
  const zoneOrder = ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9', 't10'];
  const tempBoxes = zoneOrder.map(id => tempsObj[id] || { id, name: id.toUpperCase(), sp: null, pv: null });

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-primary)' }}>
      <Header telemetry={telemetry} />

      <div style={{
        display: 'flex',
        flex: 1,
        gap: '16px',
        padding: '0 16px 20px 16px',
        width: '100%',
      }}>
        <Sidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          activeAlarmCount={activeAlarms.length}
        />

        <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {activeTab === 'overview' && (
            <>
              {/* Tunnel Synoptic */}
              <TunnelDiagram
                telemetry={telemetry}
                onToggleMotor={handleToggleMotor}
                onToggleHeater={handleToggleHeater}
                onStartAll={handleStartAll}
                onEmergencyStop={handleEmergencyStop}
              />

              {/* 10 Temperature Monitor Boxes */}
              <div className="scada-card" style={{ padding: '14px' }}>
                <div className="scada-title" style={{ color: '#FFFFFF', marginBottom: '12px' }}>
                  {isLiveMode
                    ? 'TUNNEL TEMPERATURE MONITORS (10 ZONES • LIVE READ-ONLY)'
                    : 'TUNNEL TEMPERATURE MONITORS (10 ZONES • CLICK SLIDER TO ADJUST SETPOINT)'}
                </div>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                  gap: '10px',
                }}>
                  {tempBoxes.map(z => (
                    <TempBox
                      key={z.id}
                      zone={z}
                      isConnected={telemetry?.connected ?? true}
                      isLiveMode={isLiveMode}
                      onEditSetpoint={(zone) => setEditZone(zone)}
                    />
                  ))}
                </div>
              </div>

              {/* Live Temperature Trend Graph */}
              <TrendChart history={history} />
            </>
          )}

          {activeTab === 'trends' && <TrendChart history={history} />}
          {activeTab === 'alarms' && <AlarmTable />}
          {activeTab === 'export' && <ExportModal />}
          {activeTab === 'settings' && <SettingsView />}
        </main>
      </div>

      {!isLiveMode && (
        <SetpointModal
          zone={editZone}
          onClose={() => setEditZone(null)}
          onSaved={() => fetchLiveData().then(setTelemetry).catch(console.error)}
        />
      )}
    </div>
  );
}
