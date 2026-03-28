import { useState, useEffect } from 'react';
import styles from './Dashboard.module.css';

const COURSES = [
    'Applied AI',
    'Full Stack Dev (Vibe Coding)',
    'AI Agent Automation'
];

const STATUSES = ['Yet to Join', 'Joined', 'Not Interested', 'Unable to Reach'];
const NUMBER_STATUSES = ['New', 'Duplicate'];

export default function WhatsAppLeads({ showToast, onBack }) {
    const [leads, setLeads] = useState([]);
    const [loading, setLoading] = useState(true);
    const [dashboard, setDashboard] = useState({ total: 0, yetToJoin: 0, joined: 0, notInterested: 0 });
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [editingId, setEditingId] = useState(null);
    const [editData, setEditData] = useState({});

    const fetchLeads = (pageNum = 1) => {
        setLoading(true);
        fetch(`/api/whatsapp-leads?page=${pageNum}&limit=30`)
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    setLeads(data.data || []);
                    setDashboard(data.dashboard || {});
                    setTotalPages(data.pagination?.pages || 1);
                    setPage(data.pagination?.page || 1);
                } else {
                    showToast?.('❌ Failed to fetch leads', true);
                }
            })
            .catch(() => showToast?.('❌ Network error', true))
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        fetchLeads(page);
    }, [page, showToast]);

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
            const res = await fetch(`/api/whatsapp-leads/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(editData)
            });
            const json = await res.json();
            if (json.success) {
                showToast?.('✅ Lead updated');
                setLeads(leads.map(l => l._id === id ? json.data : l));
                setEditingId(null);
                // Refresh dashboard counts without full reload
                fetchLeads(page);
            } else {
                showToast?.('❌ Update failed', true);
            }
        } catch (err) {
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
        } catch (err) {
            showToast?.('❌ Export failed', true);
        }
    };

    return (
        <div style={{ maxWidth: '1500px', margin: '0 auto', padding: '16px 32px 40px' }}>

            {onBack && (
                <div style={{ marginBottom: '16px' }}>
                    <button className={styles.backBtn} onClick={onBack}>
                        ← Back to Inbox
                    </button>
                </div>
            )}

            {/* Single card — header + stats + table */}
            <div className={styles.card}>

                {/* Page Title Row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#25d366' }} />
                            <span style={{ fontWeight: '700', fontSize: '16px' }}>WhatsApp Leads</span>
                        </div>
                        <span style={{ fontSize: '12px', color: '#94a3b8' }}>Real-time leads from Skillbridge Camp CTA interactions</span>
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <button className={styles.refreshBtn} onClick={() => fetchLeads(page)}>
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
                    <div style={{ padding: '12px 16px', borderRadius: '10px', background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.2)' }}>
                        <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Leads</div>
                        <div style={{ fontSize: '26px', fontWeight: '700', color: '#38bdf8' }}>{dashboard.total || 0}</div>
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
                                    <th>Time</th>
                                    <th>Name</th>
                                    <th>Phone</th>
                                    <th>Course</th>
                                    <th>Status</th>
                                    <th>Number Status</th>
                                    <th>Remarks</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {leads.length === 0 ? (
                                    <tr><td colSpan={9} className={styles.emptyRow}>No leads found yet.</td></tr>
                                ) : (
                                    leads.map((l, i) => {
                                        const isEdit = editingId === l._id;
                                        const dateObj = new Date(l.date);
                                        return (
                                            <tr key={l._id} className={styles.tableRow} style={{ animationDelay: `${i * 0.04}s` }}>
                                                {/* Date & Time aren't editable */}
                                                <td className={styles.mono} style={{ fontSize: '12px' }}>
                                                    {dateObj.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}
                                                </td>
                                                <td className={styles.mono} style={{ fontSize: '12px' }}>
                                                    {dateObj.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}
                                                </td>

                                                <td>
                                                    {isEdit ? (
                                                        <input type="text" value={editData.name} onChange={e => setEditData({ ...editData, name: e.target.value })} style={inputStyle} />
                                                    ) : (
                                                        <strong>{l.name}</strong>
                                                    )}
                                                </td>
                                                
                                                <td className={styles.mono} style={{ fontSize: '13px' }}>
                                                    {isEdit ? (
                                                        <input type="text" value={editData.phone_number} onChange={e => setEditData({ ...editData, phone_number: e.target.value })} style={inputStyle} />
                                                    ) : (
                                                        l.phone_number
                                                    )}
                                                </td>

                                                <td>
                                                    {isEdit ? (
                                                        <select value={editData.course} onChange={e => setEditData({ ...editData, course: e.target.value })} style={inputStyle}>
                                                            {COURSES.map(c => <option key={c} value={c} style={{ background: '#1e293b', color: '#f8fafc' }}>{c}</option>)}
                                                        </select>
                                                    ) : (
                                                        <span style={{ fontSize: '12px', background: 'rgba(59,130,246,0.1)', color: '#60a5fa', padding: '4px 8px', borderRadius: '4px' }}>
                                                            {l.course}
                                                        </span>
                                                    )}
                                                </td>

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
                                                            {l.number_status}
                                                        </span>
                                                    )}
                                                </td>

                                                <td>
                                                    {isEdit ? (
                                                        <input type="text" value={editData.remarks || ''} onChange={e => setEditData({ ...editData, remarks: e.target.value })} style={inputStyle} placeholder="Add specific remarks" />
                                                    ) : (
                                                        <span style={{ fontSize: '12px', color: '#94a3b8', maxWidth: '150px', display: 'inline-block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                            {l.remarks || '-'}
                                                        </span>
                                                    )}
                                                </td>

                                                <td>
                                                    {isEdit ? (
                                                        <div style={{ display: 'flex', gap: '6px' }}>
                                                            <button onClick={() => handleSaveEdit(l._id)} style={{ ...btnStyle, background: '#10b981', color: '#fff' }}>Save</button>
                                                            <button onClick={handleCancelEdit} style={{ ...btnStyle, background: 'transparent', border: '1px solid #475569', color: '#94a3b8' }}>X</button>
                                                        </div>
                                                    ) : (
                                                        <button onClick={() => handleEditClick(l)} style={{ ...btnStyle, background: 'rgba(59,130,246,0.1)', color: '#3b82f6' }}>
                                                            Edit
                                                        </button>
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
            </div>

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

// Inline styles for edit mode inputs to keep them compact inside table cells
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
