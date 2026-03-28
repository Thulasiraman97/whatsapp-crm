import { useState, useEffect } from 'react';
import axios from 'axios';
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
            const res = await axios.get('/api/facebook/posts');
            if (res.data.success) {
                setPosts(res.data.data);
            }
        } catch (err) {
            console.error('Failed to load posts', err);
        }
    };

    const fetchComments = async (postId = selectedPost) => {
        try {
            setLoading(true);
            const res = await axios.get(`/api/facebook/comments?post_id=${postId}`);
            if (res.data.success) {
                setComments(res.data.data);
            }
        } catch (err) {
            setError(err.response?.data?.error || err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleSync = async () => {
        try {
            setSyncing(true);
            setError(null);
            const res = await axios.post('/api/facebook/comments/sync', { post_id: selectedPost });
            if (res.data.success) {
                await fetchComments(selectedPost);
            }
        } catch (err) {
            setError(err.response?.data?.error || err.message);
        } finally {
            setSyncing(false);
        }
    };

    const handleDownload = () => {
        // Direct trigger to download Excel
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
                                {p.message ? (p.message.substring(0, 30) + (p.message.length > 30 ? '...' : '')) : p.id}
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
                    <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>No comments found. Click Sync to fetch them.</div>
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
