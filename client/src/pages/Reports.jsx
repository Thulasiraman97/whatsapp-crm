import { useState, useEffect } from 'react';
import styles from './Dashboard.module.css';

export default function Reports({ showToast }) {
    const [campaigns, setCampaigns] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchCampaigns = () => {
        setLoading(true);
        fetch('/api/campaigns')
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    setCampaigns(data.data || []);
                } else {
                    showToast?.('❌ Failed to fetch campaigns', true);
                }
            })
            .catch(() => showToast?.('❌ Network error', true))
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        fetchCampaigns();
    }, [showToast]);

    const downloadDeliveryReport = async (campaignId, campaignName) => {
        try {
            showToast?.('⏳ Generating delivery Excel report...');
            const res = await fetch(`/api/campaigns/${campaignId}/delivery-report`);
            if (!res.ok) {
                showToast?.('❌ Failed processing report', true);
                return;
            }

            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            
            let filename = `delivery_report_${campaignName || 'campaign'}.xlsx`;
            const disposition = res.headers.get('content-disposition');
            if (disposition && disposition.indexOf('attachment') !== -1) {
                const filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/;
                const matches = filenameRegex.exec(disposition);
                if (matches != null && matches[1]) {
                    filename = matches[1].replace(/['"]/g, '');
                }
            }
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
            showToast?.('✅ Delivery report downloaded successfully.');
        } catch (err) {
            console.error('Download error:', err);
            showToast?.('❌ Download failed', true);
        }
    };

    return (
        <div className={styles.page}>
            <div className={styles.content}>
                {/* Page header */}
                <div className={styles.pageHeader}>
                    <div>
                        <h2 className={styles.pageTitle}>
                            <span className={styles.gradText}>Delivery</span> Reports
                        </h2>
                        <p className={styles.pageDesc}>Detailed campaign delivery metrics and bulk send logs</p>
                    </div>
                    <button className={styles.refreshBtn} onClick={fetchCampaigns}>
                        <span className={styles.refreshIcon}>↻</span> Refresh
                    </button>
                </div>

                <div className={styles.card}>
                    <div className={styles.cardHeader}>
                        <div className={styles.cardTitleGroup}>
                            <div className={styles.cardDot} style={{ background: 'linear-gradient(135deg,#8b5cf6,#a78bfa)' }} />
                            <span className={styles.cardTitle}>Past Campaigns</span>
                        </div>
                    </div>
                    {loading ? (
                        <div style={{ textAlign: 'center', padding: '40px' }}>
                            <span style={{ color: '#8b5cf6' }}>Loading...</span>
                        </div>
                    ) : (
                        <div className={styles.tableWrap}>
                            <table className={styles.table}>
                                <thead>
                                    <tr>
                                        <th>Date</th>
                                        <th>Campaign Name</th>
                                        <th>Recipients</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {campaigns.length === 0 ? (
                                        <tr><td colSpan={4} className={styles.emptyRow}>No campaigns found</td></tr>
                                    ) : (
                                        campaigns.map((c, i) => (
                                            <tr key={c._id} className={styles.tableRow} style={{ animationDelay: `${i * 0.04}s` }}>
                                                <td>
                                                    <span className={styles.mono}>
                                                        {new Date(c.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                </td>
                                                <td>
                                                    <strong className={styles.namecell}>{c.name}</strong>
                                                    <div style={{ fontSize: '11px', color: '#9ca3af', fontWeight: 400 }}>Template: {c.template_name}</div>
                                                </td>
                                                <td>
                                                    <span style={{ fontWeight: 600 }}>{c.total_recipients || 0}</span> Sent
                                                    <div style={{ fontSize: '12px', color: '#10b981', marginTop: '2px' }}>{c.delivered} Delivered</div>
                                                </td>
                                                <td>
                                                    <button
                                                        onClick={() => downloadDeliveryReport(c._id, c.template_name)}
                                                        className={styles.actionOutline}
                                                        style={{
                                                            padding: '6px 12px', fontSize: '11px', borderColor: '#8b5cf6', color: '#8b5cf6'
                                                        }}
                                                    >
                                                        ⬇️ Download Excel
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
