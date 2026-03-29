import { useState, useEffect } from 'react';
import styles from './Dashboard.module.css';

export default function CommentsPage({ socket }) {
    const [comments, setComments] = useState([]);
    const [posts, setPosts] = useState([]);
    const [selectedPost, setSelectedPost] = useState('all');
    const [loading, setLoading] = useState(true);
    const [syncing, setSyncing] = useState(false);
    const [error, setError] = useState(null);

    const fetchPosts = async () => {
        try {
            const res = await fetch('/api/facebook/posts');
            const data = await res.json();
            if (data.success) {
                setPosts(data.data);
            }
        } catch (err) {
            console.error('Failed to load posts', err);
        }
    };

    const fetchComments = async (postId = 'all') => {
        try {
            setLoading(true);
            const res = await fetch(`/api/facebook/comments?post_id=${postId}`);
            const data = await res.json();
            if (data.success) {
                setComments(data.data);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!socket) return;

        const handleNewComment = () => {
            fetchComments(selectedPost);
        };

        socket.on('comment_received', handleNewComment);
        return () => socket.off('comment_received', handleNewComment);
    }, [socket, selectedPost]);

    const handleSync = async () => {
        try {
            setSyncing(true);
            setError(null);
            const res = await fetch('/api/facebook/comments/sync', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ post_id: selectedPost })
            });
            const data = await res.json();
            if (data.success) {
                await fetchComments(selectedPost);
            } else {
                setError(data.error || 'Sync failed');
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setSyncing(false);
        }
    };

    const handleDownload = () => {
        window.open(`/api/facebook/comments/export?post_id=${selectedPost}`, '_blank');
    };

    useEffect(() => {
        fetchPosts();
        fetchComments();
    }, []);

    const handlePostChange = (e) => {
        const val = e.target.value;
        setSelectedPost(val);
        fetchComments(val);
    };

    // Format IST AM/PM
    const formatDateTime = (dateString) => {
        const d = new Date(dateString);
        return {
            date: d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }),
            time: d.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true })
        };
    };

    return (
        <div style={{ maxWidth: '1500px', margin: '0 auto', padding: '16px 32px 40px' }}>

            {/* Single card containing header + table */}
            <div className={styles.card}>

                {/* Header inside the card */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#e1306c' }} />
                            <span style={{ fontWeight: '700', fontSize: '16px' }}>IG / FB Comments</span>
                        </div>
                        <span style={{ fontSize: '12px', color: '#94a3b8' }}>Comments from your Facebook/Instagram posts</span>
                    </div>

                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <select
                            value={selectedPost}
                            onChange={handlePostChange}
                            style={{
                                padding: '8px 14px', 
                                borderRadius: '8px',
                                border: '1px solid #1e293b',
                                fontSize: '13.5px', 
                                fontWeight: '500',
                                color: '#0f172a',
                                background: '#f8fafc',
                                cursor: 'pointer', 
                                minWidth: '220px', 
                                maxWidth: '340px',
                                outline: 'none',
                                boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
                            }}
                        >
                            <option value="all" style={{ background: '#fff', color: '#0f172a' }}>All Posts</option>
                            {posts.map(p => (
                                <option key={p.id} value={p.id} style={{ background: '#fff', color: '#0f172a' }}>
                                    {p.message ? (p.message.substring(0, 45) + (p.message.length > 45 ? '...' : '')) : p.id}
                                </option>
                            ))}
                        </select>

                        <button
                            onClick={handleSync}
                            disabled={syncing}
                            className={styles.refreshBtn}
                        >
                            <span className={styles.refreshIcon}>↻</span>
                            {syncing ? ' Syncing...' : ' Sync'}
                        </button>

                        <button
                            onClick={handleDownload}
                            style={{
                                padding: '8px 14px', borderRadius: '8px',
                                background: 'rgba(16,185,129,0.15)', color: '#10b981',
                                border: '1px solid rgba(16,185,129,0.3)', cursor: 'pointer',
                                fontWeight: '600', fontSize: '13px', whiteSpace: 'nowrap'
                            }}
                        >
                            ⬇️ Download Excel
                        </button>
                    </div>
                </div>

                {/* Divider */}
                <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', marginBottom: '16px' }} />

                {error && (
                    <div style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', fontSize: '13px', border: '1px solid rgba(239,68,68,0.3)' }}>
                        {error}
                    </div>
                )}

                {/* Table content */}
                {loading ? (
                    <div style={{ textAlign: 'center', padding: '40px', color: '#3b82f6' }}>
                        Loading comments...
                    </div>
                ) : comments.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                        No comments found. Click <strong>Sync</strong> to fetch from Meta.
                    </div>
                ) : (
                    <div className={styles.tableWrap}>
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>Date</th>
                                    <th>Time (IST)</th>
                                    <th>User Name</th>
                                    <th>Comment</th>
                                </tr>
                            </thead>
                            <tbody>
                                {comments.map((c, i) => {
                                    const dt = formatDateTime(c.created_time);
                                    return (
                                        <tr key={c._id} className={styles.tableRow} style={{ animationDelay: `${i * 0.03}s` }}>
                                            <td className={styles.mono} style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>{dt.date}</td>
                                            <td className={styles.mono} style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>{dt.time}</td>
                                            <td><strong>{c.user_name}</strong></td>
                                            <td style={{ maxWidth: '600px', lineHeight: '1.5' }}>{c.message}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
