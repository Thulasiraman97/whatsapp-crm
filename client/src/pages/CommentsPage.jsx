import { useState, useEffect } from 'react';
import styles from './CommentsPage.module.css';

export default function CommentsPage() {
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
        <div className={styles.container}>
            <div className={styles.header}>
                <h1 className={styles.title}>Instagram / Facebook Comments</h1>
                <div className={styles.actions}>
                    <select
                        value={selectedPost}
                        onChange={handlePostChange}
                        className={styles.postSelect}
                    >
                        <option value="all">All Posts</option>
                        {posts.map(p => (
                            <option key={p.id} value={p.id}>
                                {p.message ? (p.message.substring(0, 40) + (p.message.length > 40 ? '...' : '')) : p.id}
                            </option>
                        ))}
                    </select>

                    <button
                        className={styles.syncBtn}
                        onClick={handleSync}
                        disabled={syncing}
                    >
                        {syncing ? '🔄 Syncing...' : '🔄 Sync from Cloud'}
                    </button>
                    <button
                        className={styles.downloadBtn}
                        onClick={handleDownload}
                    >
                        📥 Download Excel
                    </button>
                </div>
            </div>

            {error && <div className={styles.errorBanner}>{error}</div>}

            <div className={styles.tableContainer}>
                {loading ? (
                    <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>Loading comments...</div>
                ) : comments.length === 0 ? (
                    <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>No comments found. Click Sync to fetch from Meta.</div>
                ) : (
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Time (IST)</th>
                                <th>User Name</th>
                                <th>User ID</th>
                                <th>Comment</th>
                            </tr>
                        </thead>
                        <tbody>
                            {comments.map(c => {
                                const dt = formatDateTime(c.created_time);
                                return (
                                    <tr key={c._id}>
                                        <td className={styles.tdDate}>{dt.date}</td>
                                        <td className={styles.tdTime}>{dt.time}</td>
                                        <td className={styles.tdName}>{c.user_name}</td>
                                        <td className={styles.tdMono}>{c.user_id}</td>
                                        <td className={styles.tdMessage}>{c.message}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}
