import { useState } from 'react';
import WhatsAppLeads from './WhatsAppLeads';
import CommentsPage from './CommentsPage';
import InstaAdLeads from './InstaAdLeads';
import dashStyles from './Dashboard.module.css';
import styles from './LeadsData.module.css';

export default function LeadsData({ showToast, onBack, socket }) {
    const [activeTab, setActiveTab] = useState('wa_leads');

    return (
        <div className={styles.container}>
            <div style={{ maxWidth: '1500px', width: '100%', margin: '0 auto', padding: '16px 32px 40px' }}>
                {onBack && (
                    <div style={{ marginBottom: '16px' }}>
                        <button style={{
                            background: 'transparent',
                            border: '1px solid rgba(255,255,255,0.1)',
                            color: '#94a3b8',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            cursor: 'pointer'
                        }} onClick={onBack}>
                            ← Back to Inbox
                        </button>
                    </div>
                )}
                
                <div className={dashStyles.card} style={{ padding: '24px' }}>
                    <div className={styles.header}>
                        <h1 className={styles.title}>👥 Leads Data</h1>
                        <div className={styles.tabs}>
                            <button 
                                className={`${styles.tabBtn} ${activeTab === 'wa_leads' ? styles.active : ''}`}
                                onClick={() => setActiveTab('wa_leads')}
                            >
                                WhatsApp Leads
                            </button>
                            <button 
                                className={`${styles.tabBtn} ${activeTab === 'ig_comments' ? styles.active : ''}`}
                                onClick={() => setActiveTab('ig_comments')}
                            >
                                Instagram Comments
                            </button>
                            <button 
                                className={`${styles.tabBtn} ${activeTab === 'insta_ad_leads' ? styles.active : ''}`}
                                onClick={() => setActiveTab('insta_ad_leads')}
                                style={activeTab === 'insta_ad_leads' ? { borderColor: '#a855f7', color: '#a855f7' } : {}}
                            >
                                📊 Insta Ad Leads
                            </button>
                        </div>
                    </div>

                    <div className={styles.content}>
                        {activeTab === 'wa_leads'        && <WhatsAppLeads showToast={showToast} />}
                        {activeTab === 'ig_comments'     && <CommentsPage socket={socket} hideHeader={true} />}
                        {activeTab === 'insta_ad_leads'  && <InstaAdLeads showToast={showToast} />}
                    </div>
                </div>
            </div>
        </div>
    );
}
