const API_BASE = '';

export async function fetchLiveData() {
  const res = await fetch(`${API_BASE}/api/live`);
  if (!res.ok) throw new Error('Failed to fetch live telemetry');
  return res.json();
}

export async function fetchHistory(limit = 60) {
  const res = await fetch(`${API_BASE}/api/history?limit=${limit}`);
  if (!res.ok) throw new Error('Failed to fetch history');
  return res.json();
}

export async function getAlarms(limit = 50, activeOnly = false) {
  const res = await fetch(`${API_BASE}/api/alarms?limit=${limit}&active_only=${activeOnly}`);
  if (!res.ok) throw new Error('Failed to fetch alarms');
  return res.json();
}

export async function ackAlarm(alarmId) {
  const res = await fetch(`${API_BASE}/api/alarms/${alarmId}/ack`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to acknowledge alarm');
  return res.json();
}

export async function updateSetpoint(zoneId, setpoint) {
  const res = await fetch(`${API_BASE}/api/setpoint`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ zone_id: zoneId, setpoint: Number(setpoint) }),
  });
  if (!res.ok) throw new Error('Failed to update setpoint');
  return res.json();
}

export async function toggleMotor(motorId, running) {
  const res = await fetch(`${API_BASE}/api/motor`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ motor_id: motorId, running }),
  });
  if (!res.ok) throw new Error('Failed to control motor');
  return res.json();
}

export async function toggleHeater(heaterId, running) {
  const res = await fetch(`${API_BASE}/api/heater`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ heater_id: heaterId, running }),
  });
  if (!res.ok) throw new Error('Failed to control heater');
  return res.json();
}

export async function emergencyStopAll() {
  const res = await fetch(`${API_BASE}/api/motor/emergency_stop`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to emergency stop');
  return res.json();
}

export async function startAllMotors() {
  const res = await fetch(`${API_BASE}/api/motor/start_all`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to start all motors');
  return res.json();
}

export async function fetchConfig() {
  const res = await fetch(`${API_BASE}/api/config`);
  if (!res.ok) throw new Error('Failed to fetch config');
  return res.json();
}

export async function saveConfig(cfg) {
  const res = await fetch(`${API_BASE}/api/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cfg),
  });
  if (!res.ok) {
    let detail = 'Failed to save config';
    try {
      const errData = await res.json();
      if (errData?.detail) detail = errData.detail;
    } catch {}
    throw new Error(detail);
  }
  return res.json();
}

export async function verifyAdmin(password) {
  const res = await fetch(`${API_BASE}/api/admin/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) throw new Error('Unauthorized');
  return res.json();
}

export async function fetchPlcStatus() {
  const res = await fetch(`${API_BASE}/api/plc/status`);
  if (!res.ok) throw new Error('Failed to fetch PLC communication status');
  return res.json();
}

export async function testPlcConnection(payload) {
  const res = await fetch(`${API_BASE}/api/plc/test`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {}),
  });
  if (!res.ok) throw new Error('Failed to test PLC communication');
  return res.json();
}

export async function fetchReportPreview() {
  const res = await fetch(`${API_BASE}/api/report/preview`);
  if (!res.ok) throw new Error('Failed to load report preview');
  return res.json();
}

export function connectWebSocket(onMessage, onError) {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/ws/live`;
  const ws = new WebSocket(wsUrl);
  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      onMessage(data);
    } catch (e) {
      console.error('WS parse error:', e);
    }
  };
  ws.onerror = (err) => {
    if (onError) onError(err);
  };
  return ws;
}
