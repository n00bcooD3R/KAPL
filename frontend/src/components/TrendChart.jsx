import React, { useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';

const CHANNELS = [
  { key: 't1', label: 'T1 Dry In', color: '#38BDF8' },
  { key: 't2', label: 'T2 Dry Out', color: '#0EA5E9' },
  { key: 't3', label: 'T3 HT1', color: '#F97316' },
  { key: 't4', label: 'T4 HT2', color: '#EF4444' },
  { key: 't5', label: 'T5 HT3', color: '#F59E0B' },
  { key: 't6', label: 'T6 HT4', color: '#EC4899' },
  { key: 't7', label: 'T7 HT5', color: '#E11D48' },
  { key: 't8', label: 'T8 Recirc', color: '#A855F7' },
  { key: 't9', label: 'T9 Cool In', color: '#22D3EE' },
  { key: 't10', label: 'T10 Cool Out', color: '#10B981' },
];

export default function TrendChart({ history, title = 'TUNNEL TEMPERATURE TREND ANALYSIS (T1 - T10)' }) {
  const [selected, setSelected] = useState(
    CHANNELS.reduce((acc, ch) => ({ ...acc, [ch.key]: true }), {})
  );

  const toggle = (key) => setSelected(prev => ({ ...prev, [key]: !prev[key] }));

  const chartData = history.map(item => {
    const temps = item.temperatures || {};
    const timeStr = item.timestamp ? (item.timestamp.split('T')[1]?.substring(0, 8) || item.timestamp) : '';
    const row = { time: timeStr };
    CHANNELS.forEach(ch => {
      row[ch.key] = item[`${ch.key}_pv`] ?? temps[ch.key]?.pv ?? null;
    });
    return row;
  });

  return (
    <div className="scada-card" style={{ padding: '18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
        <h3 className="scada-title" style={{ color: '#FFFFFF' }}>{title}</h3>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {CHANNELS.map(ch => (
            <button
              key={ch.key}
              onClick={() => toggle(ch.key)}
              style={{
                background: selected[ch.key] ? ch.color : '#091322',
                color: '#FFF',
                border: `1px solid ${ch.color}`,
                borderRadius: '4px',
                padding: '3px 8px',
                fontSize: '0.72rem',
                fontWeight: 700,
                cursor: 'pointer',
                opacity: selected[ch.key] ? 1 : 0.4,
              }}
            >
              {ch.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ width: '100%', height: '320px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
            <XAxis dataKey="time" stroke="#64748B" tick={{ fontSize: 11 }} />
            <YAxis domain={[0, 300]} stroke="#64748B" tick={{ fontSize: 11 }} unit="°C" />
            <Tooltip
              contentStyle={{ background: '#0F172A', borderColor: '#334155', borderRadius: '8px', color: '#F8FAFC' }}
              itemStyle={{ fontSize: 12 }}
            />
            <Legend wrapperStyle={{ paddingTop: 10 }} />
            {CHANNELS.map(ch =>
              selected[ch.key] ? (
                <Line
                  key={ch.key}
                  type="monotone"
                  dataKey={ch.key}
                  name={ch.label}
                  stroke={ch.color}
                  dot={false}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              ) : null
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
