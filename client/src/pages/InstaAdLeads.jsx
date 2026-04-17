import { useState, useEffect, useCallback } from 'react';
import styles from './Dashboard.module.css';

const inputStyle = {
    background: '#1e293b', border: '1px solid #475569', color: '#f8fafc',
    padding: '8px 12px', borderRadius: '8px', fontSize: '13px',
    width: '100%', boxSizing: 'border-box', outline: 'none',
};

export default function InstaAdLeads({ showToast }) {
    const [leads, setLeads]       = useState([]);
    const [stats, setStats]       = useState({ total: 0, templateSent: 0, templateFailed: 0 });
    const [loading, setLoading]   = useState(true);
    const [syncing, setSyncing]   = useState(false);
    const [page, setPage]         = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalCount, setTotalCount] = useState(0);
    const [search, setSearch]     = useState('');
    const [searchInput, setSearchInput] = useState('');

    const fetchLeads = useCallback(async (pageNum = 1, q = '') => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ page: pageNum, limit: 50 });
            if (q) params.set('search', q);
            const res  = await fetch(`/api/insta-ad-leads?${params}`);
            const data = await res.json();
            if (data.success) {
                setLeads(data.data || []);
                setStats(data.stats || {});
                setPage(data.pagination?.page || 1);
                setTotalPages(data.pagination?.pages || 1);
                setTotalCount(data.pagination?.total || 0);
            }
        } catch {
            showToast?.('❌ Failed to fetch Insta Ad leads', true);
        }
        setLoading(false);
    }, [showToast]);

    useEffect(() => { fetchLeads(1, search); }, []);

    const handleSearch = (e) => {
        e.preventDefault();
        setSearch(searchInput);
        setPage(1);
        fetchLeads(1, searchInput);
    };

    const handleSync = async () => {
        setSyncing(true);
        try {
            const res  = await fetch('/api/insta-ad-leads/sync', { method: 'POST' });
            const data = await res.json();
            if (data.success) {
                const { newCount = 0, skipped = 0 } = data.data || {};
                showToast?.(`✅ Sync done — ${newCount} new leads, ${skipped} already processed`);
                fetchLeads(1, search);
            } else {
                showToast?.('❌ Sync failed', true);
            }
        } catch {
            showToast?.('❌ Sync error', true);
        }
        setSyncing(false);
    };

    const formatDate = (raw) => {
        if (!raw) return '—';
        try {
            const d = new Date(raw);
            return isNaN(d) ? raw : d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });
        } catch { return raw; }
    };

    const formatTime = (raw) => {
        if (!raw) return '—';
        try {
            const d = new Date(raw);
            return isNaN(d)
                ? '—'
                : d.toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true });
        } catch { return '—'; }
    };

    return (
        <div style={{ width: '100%' }}>

            {/* ── Stats Row ──────────────────────────────────── */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '20px' }}>
                <StatCard label="Total Leads" value={stats.total} color="#a855f7" bg="rgba(168,85,247,0.08)" border="rgba(168,85,247,0.25)" />
                <StatCard label="Template Sent ✅" value={stats.templateSent} color="#10b981" bg="rgba(16,185,129,0.08)" border="rgba(16,185,129,0.25)" />
                <StatCard label="Template Failed ❌" value={stats.templateFailed} color="#ef4444" bg="rgba(239,68,68,0.08)" border="rgba(239,68,68,0.25)" />
            </div>

            {/* ── Toolbar ──────────────────────────────────────── */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                <form onSubmit={handleSearch} style={{ display: 'flex', gap: '8px', flex: 1, maxWidth: '400px' }}>
                    <input
                        value={searchInput}
                        onChange={e => setSearchInput(e.target.value)}
                        placeholder="Search name, phone, email, ad…"
                        style={{ ...inputStyle, flex: 1 }}
                    />
                    <button type="submit" style={{ padding: '8px 16px', borderRadius: '8px', background: 'rgba(168,85,247,0.15)', color: '#a855f7', border: '1px solid rgba(168,85,247,0.3)', cursor: 'pointer', fontWeight: '600', fontSize: '13px', whiteSpace: 'nowrap' }}>
                        Search
                    </button>
                </form>

                <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                        onClick={() => fetchLeads(page, search)}
                        className={styles.refreshBtn}
                    >
                        <span className={styles.refreshIcon}>↻</span> Refresh
                    </button>
                    <button
                        onClick={handleSync}
                        disabled={syncing}
                        style={{ padding: '8px 16px', borderRadius: '8px', background: syncing ? 'rgba(168,85,247,0.05)' : 'rgba(168,85,247,0.15)', color: '#a855f7', border: '1px solid rgba(168,85,247,0.3)', cursor: syncing ? 'not-allowed' : 'pointer', fontWeight: '600', fontSize: '13px', whiteSpace: 'nowrap', opacity: syncing ? 0.7 : 1, transition: 'all 0.2s' }}
                    >
                        {syncing ? '⏳ Syncing…' : '🔄 Sync Now'}
                    </button>
                </div>
            </div>

            <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '12px' }}>
                {totalCount} leads · Auto-syncs every 2 minutes from Google Sheet
            </div>

            {/* Divider */}
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', marginBottom: '16px' }} />

            {/* ── Table ──────────────────────────────────────────── */}
            {loading ? (
                <div style={{ textAlign: 'center', padding: '40px', color: '#a855f7' }}>Loading leads…</div>
            ) : (
                <div className={styles.tableWrap}>
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th style={{ minWidth: 90 }}>Date</th>
                                <th style={{ minWidth: 90 }}>Time (IST)</th>
                                <th style={{ minWidth: 140 }}>Full Name</th>
                                <th style={{ minWidth: 130 }}>Phone</th>
                                <th style={{ minWidth: 160 }}>Email</th>
                                <th style={{ minWidth: 180 }}>Ad Name</th>
                                <th style={{ minWidth: 160 }}>Campaign</th>
                                <th style={{ minWidth: 110 }}>Status</th>
                                <th style={{ minWidth: 130 }}>Want to Start</th>
                                <th style={{ minWidth: 90 }}>Template</th>
                            </tr>
                        </thead>
                        <tbody>
                            {leads.length === 0 ? (
                                <tr>
                                    <td colSpan={10} className={styles.emptyRow}>
                                        No Insta Ad leads yet. They will appear here automatically when the Google Sheet syncs.
                                    </td>
                                </tr>
                            ) : (
                                leads.map((l, i) => (
                                    <tr key={l._id} className={styles.tableRow} style={{ animationDelay: `${i * 0.03}s` }}>
                                        {/* Date */}
                                        <td className={styles.mono} style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>
                                            {formatDate(l.created_time || l.createdAt)}
                                        </td>

                                        {/* Time */}
                                        <td className={styles.mono} style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>
                                            {formatTime(l.created_time || l.createdAt)}
                                        </td>

                                        {/* Full Name */}
                                        <td>
                                            <strong style={{ fontSize: '13px' }}>{l.full_name || '—'}</strong>
                                        </td>

                                        {/* Phone */}
                                        <td className={styles.mono} style={{ fontSize: '13px' }}>
                                            {l.normalized_phone ? `+${l.normalized_phone}` : (l.phone_number || '—')}
                                        </td>

                                        {/* Email */}
                                        <td style={{ fontSize: '12px', color: '#94a3b8' }}>
                                            {l.email || '—'}
                                        </td>

                                        {/* Ad Name */}
                                        <td>
                                            <span style={{ fontSize: '11px', background: 'rgba(168,85,247,0.1)', color: '#c084fc', padding: '3px 7px', borderRadius: '4px', display: 'inline-block', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={l.ad_name}>
                                                {l.ad_name || '—'}
                                            </span>
                                        </td>

                                        {/* Campaign */}
                                        <td>
                                            <span style={{ fontSize: '11px', background: 'rgba(59,130,246,0.1)', color: '#60a5fa', padding: '3px 7px', borderRadius: '4px', display: 'inline-block', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={l.campaign_name}>
                                                {l.campaign_name || '—'}
                                            </span>
                                        </td>

                                        {/* Current Status */}
                                        <td>
                                            <span style={{ fontSize: '12px', padding: '3px 8px', borderRadius: '4px', fontWeight: 600, background: 'rgba(245,158,11,0.1)', color: '#f59e0b' }}>
                                                {l.current_status || '—'}
                                            </span>
                                        </td>

                                        {/* Want to Start */}
                                        <td style={{ fontSize: '12px', color: '#94a3b8' }}>
                                            {l.want_to_start || '—'}
                                        </td>

                                        {/* Template Status */}
                                        <td style={{ textAlign: 'center' }}>
                                            {l.template_sent ? (
                                                <span style={{ fontSize: '11px', background: 'rgba(16,185,129,0.1)', color: '#10b981', padding: '3px 8px', borderRadius: '4px', fontWeight: 600 }}>✅ Sent</span>
                                            ) : l.is_test_lead ? (
                                                <span style={{ fontSize: '11px', background: 'rgba(100,116,139,0.1)', color: '#64748b', padding: '3px 8px', borderRadius: '4px', fontWeight: 600 }}>🧪 Test</span>
                                            ) : (
                                                <span style={{ fontSize: '11px', background: 'rgba(239,68,68,0.1)', color: '#ef4444', padding: '3px 8px', borderRadius: '4px', fontWeight: 600 }}>❌ Failed</span>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {/* ── Pagination ────────────────────────────────────── */}
            {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '24px' }}>
                    <button
                        disabled={page === 1}
                        onClick={() => { const p = page - 1; setPage(p); fetchLeads(p, search); }}
                        className={styles.refreshBtn}
                        style={{ opacity: page === 1 ? 0.5 : 1, width: '100px', justifyContent: 'center' }}
                    >Previous</button>
                    <div style={{ alignSelf: 'center', color: '#94a3b8', fontSize: '14px' }}>
                        Page {page} of {totalPages}
                    </div>
                    <button
                        disabled={page === totalPages}
                        onClick={() => { const p = page + 1; setPage(p); fetchLeads(p, search); }}
                        className={styles.refreshBtn}
                        style={{ opacity: page === totalPages ? 0.5 : 1, width: '100px', justifyContent: 'center' }}
                    >Next</button>
                </div>
            )}
        </div>
    );
}

function StatCard({ label, value, color, bg, border }) {
    return (
        <div style={{ padding: '14px 18px', borderRadius: '10px', background: bg, border: `1px solid ${border}` }}>
            <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</div>
            <div style={{ fontSize: '28px', fontWeight: '700', color }}>{value ?? 0}</div>
        </div>
    );
}
