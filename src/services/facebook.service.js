import axios from 'axios';
import config from '../config/index.js';
import CommentLead from '../models/CommentLead.js';
import logger from '../utils/logger.js';

class FacebookService {
    constructor() {
        this.pageId = config.facebook.pageId;
        this.accessToken = config.facebook.accessToken;         // FB Page Token
        this.version = 'v24.0';
        this.baseUrl = `https://graph.facebook.com/${this.version}`;
        this.igAccountId = null;
    }

    async getIgAccountId() {
        if (this.igAccountId) return this.igAccountId;
        try {
            const res = await axios.get(`${this.baseUrl}/me`, {
                params: { fields: 'instagram_business_account', access_token: this.accessToken }
            });
            if (res.data?.instagram_business_account?.id) {
                this.igAccountId = res.data.instagram_business_account.id;
                return this.igAccountId;
            }
        } catch (err) {
            logger.error('Failed to resolve IG Business Account ID', err.message);
        }
        return null;
    }

    async getPosts() {
        const posts = await this.getAllPosts();
        
        // Group posts by message to aggregate cross-posted IDs
        const uniquePostsMap = new Map();
        for (const post of posts) {
            const msgKey = (post.message || '').trim().toLowerCase().substring(0, 100);
            if (!uniquePostsMap.has(msgKey)) {
                uniquePostsMap.set(msgKey, {
                    ...post,
                    all_ids: [post.id]
                });
            } else {
                uniquePostsMap.get(msgKey).all_ids.push(post.id);
            }
        }

        // Return aggregated posts where 'id' is a comma-separated list of all platform IDs
        return Array.from(uniquePostsMap.values()).map(p => ({
            ...p,
            id: p.all_ids.join(',')
        }));
    }

    // Normalizes FB IDs like 'PageId_PostId' or 'PostId' into just 'PostId'
    // Instagram IDs are already raw numbers.
    normalizeId(id) {
        if (!id) return id;
        return id.includes('_') ? id.split('_')[1] : id;
    }

    async getAllPosts() {
        if (!this.accessToken) throw new Error('Facebook Access Token missing');
        let allPosts = [];

        // 1. Fetch Facebook Posts
        try {
            const feedUrl = `${this.baseUrl}/me/feed`;
            const fbRes = await axios.get(feedUrl, {
                params: { fields: 'id,message,created_time', access_token: this.accessToken, limit: 100 }
            });
            if (fbRes.data.data) {
                const fbPosts = fbRes.data.data.map(p => ({
                    id: p.id,
                    message: p.message || '[FB Image/Video]',
                    created_time: p.created_time,
                    platform: 'facebook'
                }));
                allPosts = [...allPosts, ...fbPosts];
            }
        } catch (err) {
            logger.error('Failed to fetch FB Posts', err.message);
        }

        // 2. Fetch Instagram Posts (using FB Page Token & connected IG Account)
        try {
            const igId = await this.getIgAccountId();
            if (igId) {
                const igRes = await axios.get(`${this.baseUrl}/${igId}/media`, {
                    params: { fields: 'id,caption,timestamp', access_token: this.accessToken, limit: 100 }
                });
                if (igRes.data?.data) {
                    const igPosts = igRes.data.data.map(p => ({
                        id: p.id,
                        message: p.caption || '[IG Image/Reel]',
                        created_time: p.timestamp,
                        platform: 'instagram'
                    }));
                    allPosts = [...allPosts, ...igPosts];
                }
            } else {
                logger.warn('No Instagram Business Account connected to this Facebook Page');
            }
        } catch (err) {
            logger.error('Failed to fetch IG Posts', err.message);
        }

        allPosts.sort((a, b) => new Date(b.created_time) - new Date(a.created_time));
        return allPosts;
    }

    async syncComments(postId = null) {
        if (!this.accessToken) {
            throw new Error('Facebook Access Token is missing in configuration.');
        }

        let syncedCount = 0;
        try {
            
            // 1. Determine which posts to sync
            let posts = [];
            if (postId && postId !== 'all') {
                const requestedIds = postId.split(',');
                const allFetchedPosts = await this.getAllPosts();
                // Find all posts that match ANY of requested IDs
                posts = allFetchedPosts.filter(p => requestedIds.includes(p.id));
                // Fallback for direct IDs not in recent feed
                if (posts.length === 0) {
                    posts = requestedIds.map(rid => ({ id: rid, platform: rid.includes('_') ? 'facebook' : 'instagram' }));
                }
            } else {
                posts = await this.getAllPosts(); 
            }

            if (!posts || posts.length === 0) {
                return { success: true, count: 0, message: 'No posts found to sync.' };
            }

            // 2. Iterate through each post and fetch comments
            for (const post of posts) {
                const commentsUrl = `${this.baseUrl}/${post.id}/comments`;
                let hasNextPage = true;
                let currentUrl = commentsUrl;
                
                // IG uses 'replies' for nested comments, FB uses 'comments'
                const fields = post.platform === 'instagram' 
                    ? 'id,username,text,timestamp,replies{id,username,text,timestamp}' 
                    : 'id,from{id,name},message,created_time,comments{id,from{id,name},message,created_time}';

                // Use correct token per platform
                const tokenForPost = this.accessToken;
                let params = {
                    fields: fields,
                    access_token: tokenForPost,
                    limit: 100
                };

                while (hasNextPage) {
                    const res = await axios.get(currentUrl, { params }).catch((e) => {
                        return null;
                    });
                    
                    if (!res || !res.data) break;

                    const rootComments = res.data.data;
                    if (rootComments && rootComments.length > 0) {
                        
                        // Flatten comments and replies into one single array
                        let allComments = [];
                        for (const rc of rootComments) {
                            allComments.push(rc);
                            // IG nested comments
                            if (rc.replies && rc.replies.data) {
                                allComments.push(...rc.replies.data);
                            }
                            // FB nested comments
                            if (rc.comments && rc.comments.data) {
                                allComments.push(...rc.comments.data);
                            }
                        }

                        for (const comment of allComments) {
                            if (!comment.from && !comment.username) continue;

                            // Normalize data between IG and FB
                            const commentText = comment.text || comment.message || '';
                            const commentTime = comment.timestamp || comment.created_time || new Date().toISOString();
                            const userName = comment.from?.name || comment.username || 'Unknown User';
                            const userId = comment.from?.id || comment.username || 'hidden';

                            // Skip internal account comments (wele.intellitech)
                            if (userName.toLowerCase().includes('wele.intellitech') || userId.toLowerCase().includes('wele.intellitech')) {
                                continue;
                            }

                            const updated = await CommentLead.findOneAndUpdate(
                                { comment_id: comment.id },
                                {
                                    user_id: userId,
                                    user_name: userName,
                                    message: commentText,
                                    post_id: post.id,
                                    created_time: new Date(commentTime),
                                },
                                { upsert: true, new: true, setDefaultsOnInsert: true }
                            );
                            syncedCount++;
                        }
                    }

                    if (res.data.paging && res.data.paging.next) {
                        currentUrl = res.data.paging.next;
                        params = {}; // Pagination URLs already contain tokens
                    } else {
                        hasNextPage = false;
                    }
                }
            }

            logger.info('✅ Meta Comments Sync Completed', { syncedCount });
            return { success: true, count: syncedCount };

        } catch (error) {
            logger.error('❌ Failed to sync Meta Comments', { error: error.message });
            throw error;
        }
    }
    async getLeadDetails(leadgenId) {
        if (!this.accessToken) throw new Error('Facebook Access Token missing');
        try {
            const res = await axios.get(`${this.baseUrl}/${leadgenId}`, {
                params: { access_token: this.accessToken }
            });
            return res.data;
        } catch (err) {
            logger.error('Failed to fetch Lead Details', { leadgenId, error: err.message });
            return null;
        }
    }
}

export default new FacebookService();
