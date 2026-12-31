import React from 'react';
import { LayoutDashboard, TrendingUp, Bell, FileSpreadsheet, Settings } from 'lucide-react';

export default function Sidebar({ activeTab, setActiveTab, activeAlarmCount = 0 }) {
  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'trends', label: 'Graphs & Trends', icon: TrendingUp },
    { id: 'alarms', label: 'Alarms', icon: Bell, badge: activeAlarmCount },
    { id: 'export', label: 'Excel Export', icon: FileSpreadsheet },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside style={{
      width: '200px',
      flexShrink: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
    }}>
      <div className="scada-card" style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div className="scada-title" style={{ fontSize: '0.7rem', marginBottom: '6px', paddingLeft: '6px' }}>
          NAVIGATION
        </div>
        {navItems.map(item => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 12px',
                borderRadius: '8px',
                border: isActive ? '1px solid var(--color-cyan)' : '1px solid transparent',
                background: isActive ? 'rgba(0, 242, 254, 0.12)' : 'transparent',
                color: isActive ? '#FFFFFF' : 'var(--text-muted)',
                fontWeight: isActive ? 700 : 500,
                fontSize: '0.84rem',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Icon size={17} color={isActive ? 'var(--color-cyan)' : 'var(--text-muted)'} />
                {item.label}
              </span>
              {item.badge > 0 && (
                <span style={{
                  background: 'var(--color-alarm)',
                  color: '#FFF',
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  padding: '2px 7px',
                  borderRadius: '999px',
                }}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </aside>
  );
}
