import { useState, useEffect } from 'react';
import styles from './Dashboard.module.css';

const COURSES = [
    'Applied AI for Academic & Professional Excellence',
    'Full Stack Development with AI (Vibe Coding)',
    'AI Agent Workflow Automation'
];

const STATUSES = ['Yet to Join', 'Joined', 'Not Interested', 'Unable to Reach'];
const NUMBER_STATUSES = ['New', 'Duplicate'];

export default function WhatsAppLeads({ showToast, onBack }) {
    const [activeSection, setActiveSection] = useState('warm');
    const [warmLeads, setWarmLeads] = useState([]);
    const [hotLeads, setHotLeads] = useState([]);
    const [warmDashboard, setWarmDashboard] = useState({ total: 0, yetToJoin: 0, joined: 0, notInterested: 0 });
    const [hotDashboard, setHotDashboard] = useState({ total: 0, yetToJoin: 0, joined: 0, notInterested: 0 });
    const [loading, setLoading] = useState(true);
    const [warmPage, setWarmPage] = useState(1);
    const [hotPage, setHotPage] = useState(1);
    const [warmTotalPages, setWarmTotalPages] = useState(1);
    const [hotTotalPages, setHotTotalPages] = useState(1);
    const [editingId, setEditingId] = useState(null);
    const [editData, setEditData] = useState({});

    const fetchLeads = async (type, pageNum = 1) => {
        try {
            const res = await fetch(`/api/whatsapp-leads?lead_type=${type}&page=${pageNum}&limit=30`);
            const data = await res.json();
            if (data.success) {
                if (type === 'warm') {
                    setWarmLeads(data.data || []);
                    setWarmDashboard(data.dashboard || {});
                    setWarmTotalPages(data.pagination?.pages || 1);
                    setWarmPage(data.pagination?.page || 1);
                } else {
                    setHotLeads(data.data || []);
                    setHotDashboard(data.dashboard || {});
                    setHotTotalPages(data.pagination?.pages || 1);
                    setHotPage(data.pagination?.page || 1);
                }
            }
        } catch {
            showToast?.('❌ Failed to fetch leads', true);
        }
    };

    const loadAll = async () => {
        setLoading(true);
        await Promise.all([fetchLeads('warm', warmPage), fetchLeads('hot', hotPage)]);
        setLoading(false);
    };

    useEffect(() => {
        loadAll();
    }, []);

    useEffect(() => {
        fetchLeads('warm', warmPage);
    }, [warmPage]);

    useEffect(() => {
        fetchLeads('hot', hotPage);
    }, [hotPage]);

    const handleEditClick = (lead) => {
        setEditingId(lead._id);
        setEditData({ ...lead });
    };

    const handleCancelEdit = () => {
        setEditingId(null);
        setEditData({});
    };

    const handleSaveEdit = async (id) => {
        try {
            // Remove lead_type from editData to prevent any accidental changes
            const { lead_type, ...dataToSend } = editData;
            const res = await fetch(`/api/whatsapp-leads/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dataToSend)
            });
            const json = await res.json();
            if (json.success) {
                showToast?.('✅ Lead updated');
                setEditingId(null);

                // Update local state directly instead of refetching
                const updatedLead = json.data;
                // Find which section this lead belongs to based on its current lead_type
                const currentSection = updatedLead.lead_type === 'warm' ? 'warm' : 'hot';

                if (currentSection === 'warm') {
                    setWarmLeads(prev => prev.map(lead => lead._id === id ? updatedLead : lead));
                } else {
                    setHotLeads(prev => prev.map(lead => lead._id === id ? updatedLead : lead));
                }

                // Lead type should never change on edit - no dashboard count updates needed
            } else {
                showToast?.('❌ Update failed', true);
            }
        } catch {
            showToast?.('❌ Network error', true);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this lead?')) return;
        try {
            const res = await fetch(`/api/whatsapp-leads/${id}`, { method: 'DELETE' });
            const json = await res.json();
            if (json.success) {
                showToast?.('✅ Lead deleted');
                setEditingId(null);

                // Remove from local state instead of refetching
                const leadToDelete = [...warmLeads, ...hotLeads].find(lead => lead._id === id);
                if (leadToDelete) {
                    if (leadToDelete.lead_type === 'warm') {
                        setWarmLeads(prev => prev.filter(lead => lead._id !== id));
                        setWarmDashboard(prev => ({ ...prev, total: prev.total - 1 }));
                    } else {
                        setHotLeads(prev => prev.filter(lead => lead._id !== id));
                        setHotDashboard(prev => ({ ...prev, total: prev.total - 1 }));
                    }
                }
            } else {
                showToast?.('❌ Delete failed', true);
            }
        } catch {
            showToast?.('❌ Network error', true);
        }
    };

    const downloadExcel = async () => {
        try {
            showToast?.('⏳ Generating Excel report...');
            const res = await fetch('/api/whatsapp-leads/export');
            if (!res.ok) throw new Error('Export failed');
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            let filename = `WhatsApp_Leads.xlsx`;
            const disposition = res.headers.get('content-disposition');
            if (disposition && disposition.indexOf('attachment') !== -1) {
                const matches = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/.exec(disposition);
                if (matches != null && matches[1]) filename = matches[1].replace(/['"]/g, '');
            }
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
            showToast?.('✅ Excel downloaded successfully');
        } catch {
            showToast?.('❌ Export failed', true);
        }
    };

    const isWarm = activeSection === 'warm';
    const leads = isWarm ? warmLeads : hotLeads;
    const dashboard = isWarm ? warmDashboard : hotDashboard;
    const page = isWarm ? warmPage : hotPage;
    const totalPages = isWarm ? warmTotalPages : hotTotalPages;
    const setPage = isWarm ? setWarmPage : setHotPage;

    return (
        <div style={{ width: '100%' }}>

            {/* Section Tabs */}
            <div style={{ display: 'flex', gap: '0', marginBottom: '20px', background: 'rgba(255,255,255,0.03)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.06)', overflow: 'hidden' }}>
                <button
                    onClick={() => { setActiveSection('warm'); setEditingId(null); }}
                    style={{
                        flex: 1, padding: '14px 20px', border: 'none', cursor: 'pointer',
                        background: isWarm ? 'rgba(245,158,11,0.15)' : 'transparent',
                        color: isWarm ? '#f59e0b' : '#64748b',
                        fontWeight: isWarm ? '700' : '500',
                        fontSize: '14px',
                        borderBottom: isWarm ? '3px solid #f59e0b' : '3px solid transparent',
                        transition: 'all 0.2s ease',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                    }}
                >
                    <span style={{ fontSize: '18px' }}>🌡️</span>
                    Warm Leads
                    <span style={{
                        background: isWarm ? 'rgba(245,158,11,0.2)' : 'rgba(100,116,139,0.15)',
                        color: isWarm ? '#f59e0b' : '#94a3b8',
                        padding: '2px 8px', borderRadius: '10px', fontSize: '12px', fontWeight: '700'
                    }}>
                        {warmDashboard.total || 0}
                    </span>
                </button>
                <button
                    onClick={() => { setActiveSection('hot'); setEditingId(null); }}
                    style={{
                        flex: 1, padding: '14px 20px', border: 'none', cursor: 'pointer',
                        background: !isWarm ? 'rgba(239,68,68,0.15)' : 'transparent',
                        color: !isWarm ? '#ef4444' : '#64748b',
                        fontWeight: !isWarm ? '700' : '500',
                        fontSize: '14px',
                        borderBottom: !isWarm ? '3px solid #ef4444' : '3px solid transparent',
                        transition: 'all 0.2s ease',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                    }}
                >
                    <span style={{ fontSize: '18px' }}>🔥</span>
                    Hot Leads
                    <span style={{
                        background: !isWarm ? 'rgba(239,68,68,0.2)' : 'rgba(100,116,139,0.15)',
                        color: !isWarm ? '#ef4444' : '#94a3b8',
                        padding: '2px 8px', borderRadius: '10px', fontSize: '12px', fontWeight: '700'
                    }}>
                        {hotDashboard.total || 0}
                    </span>
                </button>
            </div>

            {/* Section Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: isWarm ? '#f59e0b' : '#ef4444' }} />
                        <span style={{ fontWeight: '700', fontSize: '16px' }}>
                            {isWarm ? 'Warm Leads — First-Time Messagers' : 'Hot Leads — Course Interested'}
                        </span>
                    </div>
                    <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                        {isWarm
                            ? 'Users who messaged on WhatsApp for the first time'
                            : 'Users who clicked a course CTA and showed enrollment interest'}
                    </span>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <button className={styles.refreshBtn} onClick={loadAll}>
                        <span className={styles.refreshIcon}>↻</span> Refresh
                    </button>
                    <button
                        onClick={downloadExcel}
                        style={{ padding: '8px 14px', borderRadius: '8px', background: 'rgba(16,185,129,0.15)', color: '#10b981', border: '1px solid rgba(16,185,129,0.3)', cursor: 'pointer', fontWeight: '600', fontSize: '13px', whiteSpace: 'nowrap' }}
                    >
                        ⬇️ Download Excel
                    </button>
                </div>
            </div>

            {/* Divider */}
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', marginBottom: '16px' }} />

            {/* Stats Row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', marginBottom: '20px' }}>
                <div style={{ padding: '12px 16px', borderRadius: '10px', background: isWarm ? 'rgba(245,158,11,0.08)' : 'rgba(239,68,68,0.08)', border: `1px solid ${isWarm ? 'rgba(245,158,11,0.2)' : 'rgba(239,68,68,0.2)'}` }}>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total</div>
                    <div style={{ fontSize: '26px', fontWeight: '700', color: isWarm ? '#f59e0b' : '#ef4444' }}>{dashboard.total || 0}</div>
                </div>
                <div style={{ padding: '12px 16px', borderRadius: '10px', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)' }}>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Yet to Join</div>
                    <div style={{ fontSize: '26px', fontWeight: '700', color: '#f59e0b' }}>{dashboard.yetToJoin || 0}</div>
                </div>
                <div style={{ padding: '12px 16px', borderRadius: '10px', background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)' }}>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Joined</div>
                    <div style={{ fontSize: '26px', fontWeight: '700', color: '#10b981' }}>{dashboard.joined || 0}</div>
                </div>
                <div style={{ padding: '12px 16px', borderRadius: '10px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Not Interested</div>
                    <div style={{ fontSize: '26px', fontWeight: '700', color: '#ef4444' }}>{dashboard.notInterested || 0}</div>
                </div>
            </div>

            {/* Divider */}
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', marginBottom: '16px' }} />

            {/* Table */}
            {loading ? (
                <div style={{ textAlign: 'center', padding: '40px', color: '#3b82f6' }}>Loading leads...</div>
            ) : (
                <div className={styles.tableWrap}>
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Time (IST)</th>
                                <th>Name</th>
                                <th>Phone</th>
                                {!isWarm && <th>Course</th>}
                                <th>Status</th>
                                {!isWarm && <th>Number Status</th>}
                                <th>Remarks</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {leads.length === 0 ? (
                                <tr>
                                    <td colSpan={isWarm ? 7 : 9} className={styles.emptyRow}>
                                        {isWarm ? 'No warm leads yet. They appear when someone messages for the first time.' : 'No hot leads yet. They appear when someone shows course interest.'}
                                    </td>
                                </tr>
                            ) : (
                                leads.map((l, i) => {
                                    const isEdit = editingId === l._id;
                                    const dateObj = new Date(l.date);
                                    return (
                                        <tr key={l._id} className={styles.tableRow} style={{ animationDelay: `${i * 0.04}s` }}>
                                            {/* Date — NOT editable */}
                                            <td className={styles.mono} style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>
                                                {dateObj.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}
                                            </td>
                                            {/* Time — NOT editable */}
                                            <td className={styles.mono} style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>
                                                {dateObj.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true })}
                                            </td>

                                            {/* Name — editable */}
                                            <td>
                                                {isEdit ? (
                                                    <input type="text" value={editData.name} onChange={e => setEditData({ ...editData, name: e.target.value })} style={inputStyle} />
                                                ) : (
                                                    <strong>{l.name}</strong>
                                                )}
                                            </td>

                                            {/* Phone — editable */}
                                            <td className={styles.mono} style={{ fontSize: '13px' }}>
                                                {isEdit ? (
                                                    <input type="text" value={editData.phone_number} onChange={e => setEditData({ ...editData, phone_number: e.target.value })} style={inputStyle} />
                                                ) : (
                                                    l.phone_number
                                                )}
                                            </td>

                                            {/* Course — only for Hot */}
                                            {!isWarm && (
                                                <td>
                                                    {isEdit ? (
                                                        <select value={editData.course} onChange={e => setEditData({ ...editData, course: e.target.value })} style={inputStyle}>
                                                            <option value="" style={{ background: '#1e293b', color: '#f8fafc' }}>—</option>
                                                            {COURSES.map(c => <option key={c} value={c} style={{ background: '#1e293b', color: '#f8fafc' }}>{c}</option>)}
                                                        </select>
                                                    ) : (
                                                        <span style={{ fontSize: '12px', background: 'rgba(59,130,246,0.1)', color: '#60a5fa', padding: '4px 8px', borderRadius: '4px' }}>
                                                            {l.course || '—'}
                                                        </span>
                                                    )}
                                                </td>
                                            )}

                                            {/* Status — editable */}
                                            <td>
                                                {isEdit ? (
                                                    <select value={editData.status} onChange={e => setEditData({ ...editData, status: e.target.value })} style={inputStyle}>
                                                        {STATUSES.map(s => <option key={s} value={s} style={{ background: '#1e293b', color: '#f8fafc' }}>{s}</option>)}
                                                    </select>
                                                ) : (
                                                    <span style={{
                                                        fontSize: '12px', padding: '4px 8px', borderRadius: '4px', fontWeight: 600,
                                                        background: l.status === 'Joined' ? 'rgba(16,185,129,0.1)' : l.status === 'Not Interested' ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)',
                                                        color: l.status === 'Joined' ? '#10b981' : l.status === 'Not Interested' ? '#ef4444' : '#f59e0b'
                                                    }}>
                                                        {l.status}
                                                    </span>
                                                )}
                                            </td>

                                            {/* Number Status — only for Hot */}
                                            {!isWarm && (
                                                <td>
                                                    {isEdit ? (
                                                        <select value={editData.number_status} onChange={e => setEditData({ ...editData, number_status: e.target.value })} style={inputStyle}>
                                                            {NUMBER_STATUSES.map(s => <option key={s} value={s} style={{ background: '#1e293b', color: '#f8fafc' }}>{s}</option>)}
                                                        </select>
                                                    ) : (
                                                        <span style={{
                                                            fontSize: '12px', fontWeight: '600',
                                                            padding: '3px 8px', borderRadius: '4px',
                                                            background: l.number_status === 'Duplicate' ? 'rgba(148,163,184,0.15)' : 'rgba(16,185,129,0.1)',
                                                            color: l.number_status === 'Duplicate' ? '#334155' : '#065f46'
                                                        }}>
                                                            {l.number_status || 'New'}
                                                        </span>
                                                    )}
                                                </td>
                                            )}

                                            {/* Remarks — editable */}
                                            <td>
                                                {isEdit ? (
                                                    <input type="text" value={editData.remarks || ''} onChange={e => setEditData({ ...editData, remarks: e.target.value })} style={inputStyle} placeholder="Add remarks" />
                                                ) : (
                                                    <span style={{ fontSize: '12px', color: '#94a3b8', maxWidth: '150px', display: 'inline-block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                        {l.remarks || '-'}
                                                    </span>
                                                )}
                                            </td>

                                            {/* Actions */}
                                            <td>
                                                {isEdit ? (
                                                    <div style={{ display: 'flex', gap: '6px' }}>
                                                        <button onClick={() => handleSaveEdit(l._id)} style={{ ...btnStyle, background: '#10b981', color: '#fff' }}>Save</button>
                                                        <button onClick={handleCancelEdit} style={{ ...btnStyle, background: 'transparent', border: '1px solid #475569', color: '#94a3b8' }}>X</button>
                                                    </div>
                                                ) : (
                                                    <div style={{ display: 'flex', gap: '6px' }}>
                                                        <button onClick={() => handleEditClick(l)} style={{ ...btnStyle, background: 'rgba(59,130,246,0.1)', color: '#3b82f6' }}>
                                                            Edit
                                                        </button>
                                                        {isWarm && (
                                                            <button onClick={() => handleDelete(l._id)} style={{ ...btnStyle, background: 'rgba(239,68,68,0.1)', color: '#ef4444' }}>
                                                                Delete
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '24px' }}>
                    <button
                        disabled={page === 1}
                        onClick={() => setPage(page - 1)}
                        className={styles.refreshBtn}
                        style={{ opacity: page === 1 ? 0.5 : 1, width: '100px', justifyContent: 'center' }}
                    >
                        Previous
                    </button>
                    <div style={{ alignSelf: 'center', color: '#94a3b8', fontSize: '14px' }}>
                        Page {page} of {totalPages}
                    </div>
                    <button
                        disabled={page === totalPages}
                        onClick={() => setPage(page + 1)}
                        className={styles.refreshBtn}
                        style={{ opacity: page === totalPages ? 0.5 : 1, width: '100px', justifyContent: 'center' }}
                    >
                        Next
                    </button>
                </div>
            )}
        </div>
    );
}

const inputStyle = {
    background: '#1e293b',
    border: '1px solid #475569',
    color: '#f8fafc',
    padding: '4px 8px',
    borderRadius: '4px',
    fontSize: '12px',
    width: '100%',
    boxSizing: 'border-box',
    outline: 'none'
};

const btnStyle = {
    padding: '4px 8px',
    border: 'none',
    borderRadius: '4px',
    fontSize: '11px',
    cursor: 'pointer',
    fontWeight: '600'
};
