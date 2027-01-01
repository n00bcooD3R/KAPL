import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, Download, RefreshCw } from 'lucide-react';
import { fetchReportPreview } from '../services/api';

export default function ExportModal() {
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadPreview = async () => {
    setLoading(true);
    try {
      const data = await fetchReportPreview();
      setPreview(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPreview();
  }, []);

  const handleDownload = () => {
    const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
    const url = `${protocol}//${window.location.host}/api/export.xlsx`;
    window.open(url, '_blank');
  };

  const fields = preview?.fields || [];

  return (
    <div className="scada-card" style={{ padding: '24px', maxWidth: '820px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ background: 'rgba(0, 230, 118, 0.15)', padding: '10px', borderRadius: '8px', border: '1px solid var(--color-normal)' }}>
            <FileSpreadsheet size={24} color="var(--color-normal)" />
          </div>
          <div>
            <h3 className="scada-title" style={{ color: '#FFF' }}>EXCEL TELEMETRY REPORT EXPORTER</h3>
            <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              Exports KAPL batch header (from configured FX5U registers), T1–T10 logs, trend chart, and alarms (.xlsx).
            </p>
          </div>
        </div>
        <button type="button" onClick={loadPreview} className="btn-scada" style={{ padding: '8px 12px', fontSize: '0.78rem' }}>
          <RefreshCw size={14} />
          {loading ? 'Reading PLC...' : 'Refresh Header Values'}
        </button>
      </div>

      {/* Report Header Preview */}
      <div style={{ background: '#091322', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', paddingBottom: '12px', marginBottom: '14px', borderBottom: '1px solid var(--border-color)', flexWrap: 'wrap' }}>
          <img src="/kapl-logo.png" alt="KAPL Logo" style={{ height: '38px', width: 'auto', objectFit: 'contain' }} />
          <div style={{ fontWeight: 800, fontSize: '0.96rem', color: '#FFFFFF', letterSpacing: '0.03em' }}>
            KARNATAKA ANTIBIOTICS &amp; PHARMA LIMITED PVT.LTD
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '8px 18px', fontSize: '0.8rem' }}>
          {fields.map(f => (
            <div key={f.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', padding: '5px 0', borderBottom: '1px solid rgba(30, 52, 86, 0.45)' }}>
              <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                {f.label}{f.unit ? ` (${f.unit})` : ''} :
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', color: '#FFF' }}>
                {f.value !== '' && f.value !== null && f.value !== undefined ? String(f.value) : (f.register ? `[${f.register}]` : '—')}
              </span>
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', padding: '5px 0', borderBottom: '1px solid rgba(30, 52, 86, 0.45)' }}>
            <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Current date and time :</span>
            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-cyan)' }}>
              {preview?.generated_at || new Date().toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      <button className="btn-scada btn-cyan" onClick={handleDownload} style={{ width: '100%', justifyContent: 'center', padding: '12px', borderRadius: '8px', fontWeight: 700 }}>
        <Download size={18} /> Export KAPL Tunnel Report (.xlsx)
      </button>
    </div>
  );
}
