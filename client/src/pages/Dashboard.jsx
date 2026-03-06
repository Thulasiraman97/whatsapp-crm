import { useState, useEffect, useCallback, useRef } from 'react';
import StatCard from '../components/StatCard';
import Spinner from '../components/Spinner';
import styles from './Dashboard.module.css';

export default function Dashboard({ showToast, onOpenReports }) {
    const [stats, setStats] = useState(null);
    const [hotLeads, setHotLeads] = useState([]);
    const [recentLeads, setRecentLeads] = useState([]);
    const [loading, setLoading] = useState(true);
    const [funnelReady, setFunnelReady] = useState(false);
    const funnelRef = useRef(null);

    const fetchDashboard = useCallback(async () => {
        try {
            const [dashRes, leadsRes, hotRes] = await Promise.all([
                fetch('/api/dashboard').then(r => r.json()),
                fetch('/api/leads?limit=10').then(r => r.json()),
                fetch('/api/leads?tag=hot&limit=10').then(r => r.json()),
            ]);
            if (dashRes.success) setStats(dashRes.data);
            if (leadsRes.success) setRecentLeads(leadsRes.data ?? []);
            if (hotRes.success) setHotLeads(hotRes.data ?? []);
        } catch {
            showToast?.('❌ Failed to load dashboard', true);
        } finally {
            setLoading(false);
            setTimeout(() => setFunnelReady(true), 200);
        }
    }, [showToast]);

    useEffect(() => {
        fetchDashboard();
        const t = setInterval(fetchDashboard, 30000);
        return () => clearInterval(t);
    }, [fetchDashboard]);

    async function handleFollowUp(phone) {
        try {
            await fetch('/api/scheduler/follow-up', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone_number: phone, reason: 'hot_lead', delay_hours: 1 }),
            });
            showToast?.('✅ Follow-up scheduled!');
        } catch { showToast?.('❌ Failed', true); }
    }

    async function handleTestMessage() {
        const phone = window.prompt('Enter phone number with country code (e.g. 919876543210):');
        if (!phone) return;
        const cleaned = phone.trim().replace(/[^\d]/g, '');
        if (cleaned.length < 10) { showToast?.('❌ Invalid phone number', true); return; }
        try {
            const res = await fetch('/api/send-message', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone_number: cleaned, template_name: 'hello_world' }),
            });
            const data = await res.json();
            if (data.success) showToast?.('✅ Test message sent to ' + cleaned);
            else showToast?.('❌ ' + (data.error || 'Send failed'), true);
        } catch { showToast?.('❌ Network error – could not send', true); }
    }

    async function handleExportLeads() {
        try {
            showToast?.('⏳ Preparing CSV export...');
            const res = await fetch('/api/leads?limit=5000');
            const data = await res.json();
            if (!data.success) { showToast?.('❌ Export failed', true); return; }
            const leads = data.data;
            const headers = ['phone_number', 'name', 'email', 'lead_tag', 'lead_score', 'segment', 'funnel_stage', 'interested_course', 'enrolled', 'source', 'createdAt'];
            const rows = leads.map(l => headers.map(h => JSON.stringify(l[h] ?? '')).join(','));
            const csvContent = [headers.join(','), ...rows].join('\n');
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `wele-leads-${new Date().toISOString().slice(0, 10)}.csv`;
            a.click();
            URL.revokeObjectURL(url);
            showToast?.(`✅ Exported ${leads.length} leads to CSV`);
        } catch { showToast?.('❌ Export failed', true); }
    }

    const [analyticsData, setAnalyticsData] = useState(null);
    const [showAnalytics, setShowAnalytics] = useState(false);

    async function handleShowAnalytics() {
        try {
            showToast?.('⏳ Fetching analytics...');
            const res = await fetch('/api/analytics/summary?days=30');
            const data = await res.json();
            if (data.success) { setAnalyticsData(data.data); setShowAnalytics(true); }
            else showToast?.('❌ Could not load analytics', true);
        } catch { showToast?.('❌ Network error', true); }
    }

    const funnel = stats ? [
        { label: 'Awareness', count: stats.coldLeads ?? 0, color: '#3b82f6', glow: 'rgba(59,130,246,0.4)', grad: 'linear-gradient(90deg,#3b82f6,#06b6d4)' },
        { label: 'Interest', count: stats.warmLeads ?? 0, color: '#f59e0b', glow: 'rgba(245,158,11,0.4)', grad: 'linear-gradient(90deg,#f59e0b,#ef4444)' },
        { label: 'Decision', count: stats.hotLeads ?? 0, color: '#ef4444', glow: 'rgba(239,68,68,0.4)', grad: 'linear-gradient(90deg,#ef4444,#ec4899)' },
        { label: 'Enrolled', count: stats.enrolled ?? 0, color: '#10b981', glow: 'rgba(16,185,129,0.4)', grad: 'linear-gradient(90deg,#10b981,#22c55e)' },
    ] : [];
    const funnelMax = Math.max(...funnel.map(s => s.count), 1);

    return (
        <div className={styles.page}>
            <div className={styles.content}>
                {/* Page header */}
                <div className={styles.pageHeader}>
                    <div>
                        <h2 className={styles.pageTitle}>
                            <span className={styles.gradText}>Analytics</span> Overview
                        </h2>
                        <p className={styles.pageDesc}>Real-time WhatsApp CRM intelligence</p>
                    </div>
                    <button className={styles.refreshBtn} onClick={fetchDashboard}>
                        <span className={styles.refreshIcon}>↻</span> Refresh
                    </button>
                </div>

                {/* Stats Grid */}
                <div className={styles.statsGrid}>
                    {[
                        { label: 'Total Leads', value: stats?.totalLeads, sub: 'All time contacts' },
                        { label: '🔥 Hot Leads', value: stats?.hotLeads, sub: 'Ready to convert' },
                        { label: '🌡️ Warm Leads', value: stats?.warmLeads, sub: 'In nurturing phase' },
                        { label: '❄️ Cold Leads', value: stats?.coldLeads, sub: 'New / browsing' },
                        { label: '✅ Enrolled', value: stats?.enrolled, sub: 'Successfully converted' },
                        { label: '📈 Conversion', value: stats ? stats.conversionRate + '%' : null, sub: 'Overall success rate' },
                    ].map((s, i) => (
                        <StatCard key={s.label} label={s.label} value={s.value} sub={s.sub} index={i} />
                    ))}
                </div>


                {/* Action buttons — below stats */}
                <div className={styles.actionBtns} style={{ marginBottom: '18px' }}>
                    <button className={styles.actionPrimary} onClick={handleExportLeads}>
                        📥 Export Leads CSV
                    </button>
                    <button className={styles.actionOutline} onClick={handleShowAnalytics}>
                        📊 Analytics Summary
                    </button>
                    <button className={styles.actionOutline} onClick={onOpenReports} style={{ borderColor: '#8b5cf6', color: '#8b5cf6' }}>
                        📋 Delivery Reports
                    </button>
                </div>


                <div className={styles.grid2}>
                    {/* Hot Leads */}
                    <div className={styles.card}>
                        <div className={styles.cardHeader}>
                            <div className={styles.cardTitleGroup}>
                                <div className={styles.cardDot} style={{ background: 'linear-gradient(135deg,#ef4444,#f59e0b)' }} />
                                <span className={styles.cardTitle}>Hot Leads — Priority Follow-up</span>
                            </div>
                            <button className={styles.btnSm} onClick={fetchDashboard}>↺ Sync</button>
                        </div>
                        {loading ? <Spinner /> : (
                            <div className={styles.tableWrap}>
                                <table className={styles.table}>
                                    <thead>
                                        <tr>{['Name', 'Phone', 'Course', 'Score', 'Action'].map(h => <th key={h}>{h}</th>)}</tr>
                                    </thead>
                                    <tbody>
                                        {hotLeads.length === 0
                                            ? <tr><td colSpan={5} className={styles.emptyRow}>
                                                <div className={styles.emptyIcon}>🔥</div>
                                                <div>No hot leads yet</div>
                                            </td></tr>
                                            : hotLeads.map((l, i) => (
                                                <tr key={l.phone_number} style={{ animationDelay: `${i * 0.05}s` }} className={styles.tableRow}>
                                                    <td><strong className={styles.namecell}>{l.name || '—'}</strong></td>
                                                    <td><span className={styles.mono}>{l.phone_number}</span></td>
                                                    <td><span className={styles.coursePill}>{l.interested_course || '—'}</span></td>
                                                    <td>
                                                        <div className={styles.scoreCell}>
                                                            <span className={styles.scoreNum} style={{ color: '#f87171' }}>{l.lead_score}</span>
                                                            <div className={styles.miniBar}>
                                                                <div className={styles.miniBarFill} style={{ width: `${Math.min(l.lead_score, 100)}%`, background: 'linear-gradient(90deg,#ef4444,#f59e0b)' }} />
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <button className={styles.followUpBtn} onClick={() => handleFollowUp(l.phone_number)}>
                                                            Follow Up ↗
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    {/* Funnel */}
                    <div className={styles.card}>
                        <div className={styles.cardHeader}>
                            <div className={styles.cardTitleGroup}>
                                <div className={styles.cardDot} style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }} />
                                <span className={styles.cardTitle}>Sales Funnel</span>
                            </div>
                            {stats && (
                                <span className={styles.funnelTotal}>{stats.totalLeads} total</span>
                            )}
                        </div>
                        {loading ? <Spinner /> : (
                            <div className={styles.funnel} ref={funnelRef}>
                                {funnel.map((s, i) => (
                                    <div key={s.label} className={styles.funnelStage} style={{ animationDelay: `${i * 0.1}s` }}>
                                        <div className={styles.funnelLabelWrap}>
                                            <span className={styles.funnelLabel}>{s.label}</span>
                                        </div>
                                        <div className={styles.funnelTrack}>
                                            <div
                                                className={styles.funnelFill}
                                                style={{
                                                    width: funnelReady ? `${Math.max((s.count / funnelMax) * 100, 4)}%` : '0%',
                                                    background: s.grad,
                                                    boxShadow: `0 0 12px ${s.glow}`,
                                                    transitionDelay: `${i * 0.12}s`,
                                                }}
                                            >
                                                {s.count > 0 && <span className={styles.funnelNum}>{s.count}</span>}
                                            </div>
                                        </div>
                                        <span className={styles.funnelCount}>{s.count}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className={styles.grid2}>
                    {/* Recent Leads */}
                    <div className={styles.card}>
                        <div className={styles.cardHeader}>
                            <div className={styles.cardTitleGroup}>
                                <div className={styles.cardDot} style={{ background: 'linear-gradient(135deg,#3b82f6,#06b6d4)' }} />
                                <span className={styles.cardTitle}>Recent Leads</span>
                            </div>
                            <span className={styles.countBadge}>{recentLeads.length}</span>
                        </div>
                        {loading ? <Spinner /> : (
                            <div className={styles.tableWrap}>
                                <table className={styles.table}>
                                    <thead>
                                        <tr>{['Name', 'Phone', 'Tag', 'Segment', 'Score'].map(h => <th key={h}>{h}</th>)}</tr>
                                    </thead>
                                    <tbody>
                                        {recentLeads.length === 0
                                            ? <tr><td colSpan={5} className={styles.emptyRow}>No leads yet</td></tr>
                                            : recentLeads.map((l, i) => {
                                                const score = Math.min(l.lead_score, 100);
                                                const barGrad = score >= 70 ? 'linear-gradient(90deg,#ef4444,#f59e0b)' : score >= 40 ? 'linear-gradient(90deg,#f59e0b,#fbcf4d)' : 'linear-gradient(90deg,#3b82f6,#06b6d4)';
                                                return (
                                                    <tr key={l.phone_number} className={styles.tableRow} style={{ animationDelay: `${i * 0.04}s` }}>
                                                        <td><strong className={styles.namecell}>{l.name || '—'}</strong></td>
                                                        <td><span className={styles.mono}>{l.phone_number}</span></td>
                                                        <td><LeadTag tag={l.lead_tag} /></td>
                                                        <td><span className={styles.segChip}>{l.segment || '—'}</span></td>
                                                        <td>
                                                            <div className={styles.scoreCell}>
                                                                <span className={styles.scoreNum}>{l.lead_score}</span>
                                                                <div className={styles.miniBar}>
                                                                    <div className={styles.miniBarFill} style={{ width: `${score}%`, background: barGrad }} />
                                                                </div>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    {/* Activity Feed */}
                    <div className={styles.card}>
                        <div className={styles.cardHeader}>
                            <div className={styles.cardTitleGroup}>
                                <div className={styles.cardDot} style={{ background: 'linear-gradient(135deg,#10b981,#22c55e)' }} />
                                <span className={styles.cardTitle}>Live Activity Feed</span>
                            </div>
                            <div className={styles.liveChip}>● LIVE</div>
                        </div>
                        {loading ? <Spinner /> : (
                            <div className={styles.activityList}>
                                {recentLeads.length === 0 && (
                                    <div className={styles.emptyRow}>No activity yet</div>
                                )}
                                {recentLeads.slice(0, 8).map((l, i) => {
                                    const isHot = l.lead_tag === 'hot';
                                    const isWarm = l.lead_tag === 'warm';
                                    const color = isHot ? '#ef4444' : isWarm ? '#f59e0b' : '#3b82f6';
                                    const icon = isHot ? '🔥' : isWarm ? '🌡️' : '❄️';
                                    const label = isHot ? 'Hot lead detected' : isWarm ? 'Warming up' : 'New enquiry';
                                    return (
                                        <div key={i} className={styles.activityItem} style={{ animationDelay: `${i * 0.06}s` }}>
                                            <div className={styles.activityDotWrap}>
                                                <div className={styles.activityDot} style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
                                                {i < recentLeads.slice(0, 8).length - 1 && <div className={styles.activityLine} />}
                                            </div>
                                            <div className={styles.activityBody}>
                                                <div className={styles.activityTitle}>
                                                    <strong>{l.name || l.phone_number}</strong>
                                                    <span className={styles.activityAction}>{icon} {label}</span>
                                                </div>
                                                <div className={styles.activityMeta}>
                                                    Score: <b style={{ color }}>{l.lead_score}</b> · {l.segment || 'Unknown'}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>


                {/* Analytics Modal */}
                {showAnalytics && analyticsData && (
                    <div style={{
                        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
                        backdropFilter: 'blur(8px)', zIndex: 1000,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }} onClick={() => setShowAnalytics(false)}>
                        <div style={{
                            background: 'rgba(255,255,255,0.95)', backdropFilter: 'blur(20px)',
                            borderRadius: '20px', padding: '32px', maxWidth: '560px', width: '90%',
                            boxShadow: '0 24px 80px rgba(16,185,129,0.2)',
                            border: '1px solid rgba(16,185,129,0.2)',
                        }} onClick={e => e.stopPropagation()}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                                <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#064e3b', margin: 0 }}>📊 30-Day Analytics</h3>
                                <button onClick={() => setShowAnalytics(false)} style={{
                                    background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)',
                                    borderRadius: '8px', padding: '4px 12px', cursor: 'pointer',
                                    color: '#059669', fontWeight: 700, fontSize: '13px',
                                }}>✕ Close</button>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                                {Object.entries(analyticsData.events || {}).map(([key, val]) => (
                                    <div key={key} style={{
                                        background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.15)',
                                        borderRadius: '12px', padding: '12px 16px',
                                    }}>
                                        <div style={{ fontSize: '22px', fontWeight: 900, color: '#059669' }}>{val}</div>
                                        <div style={{ fontSize: '11px', color: '#6b7280', marginTop: '2px', textTransform: 'capitalize' }}>
                                            {key.replace(/_/g, ' ')}
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div style={{ fontSize: '12px', color: '#9ca3af', textAlign: 'center' }}>
                                Period: Last 30 days · {analyticsData.totalInteractions} total interactions
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

function LeadTag({ tag }) {
    const configs = {
        hot: { bg: 'rgba(239,68,68,0.12)', color: '#f87171', glow: 'rgba(239,68,68,0.3)' },
        warm: { bg: 'rgba(245,158,11,0.12)', color: '#fbbf24', glow: 'rgba(245,158,11,0.3)' },
        cold: { bg: 'rgba(59,130,246,0.12)', color: '#60a5fa', glow: 'rgba(59,130,246,0.3)' },
        converted: { bg: 'rgba(16,185,129,0.12)', color: '#34d399', glow: 'rgba(16,185,129,0.3)' },
    };
    const cfg = configs[tag] || configs.cold;
    return (
        <span style={{
            display: 'inline-block', padding: '2px 10px', borderRadius: '20px',
            fontSize: '11px', fontWeight: 700,
            background: cfg.bg, color: cfg.color,
            border: `1px solid ${cfg.glow}`,
            boxShadow: `0 0 8px ${cfg.glow}`,
        }}>{tag}</span>
    );
}
