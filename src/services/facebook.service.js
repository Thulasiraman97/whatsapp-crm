import axios from 'axios';
import config from '../config/index.js';
import CommentLead from '../models/CommentLead.js';
import logger from '../utils/logger.js';

class FacebookService {
    constructor() {
        this.pageId = config.facebook.pageId;
        this.accessToken = config.facebook.accessToken;
        this.version = 'v24.0';
        this.baseUrl = `https://graph.facebook.com/${this.version}`;
    }

    async getPosts() {
        if (!this.accessToken) throw new Error('Facebook Access Token missing');
        let allPosts = [];

        // 1. Fetch Facebook Posts
        try {
            const feedUrl = `${this.baseUrl}/me/feed`;
            const fbRes = await axios.get(feedUrl, {
                params: { fields: 'id,message,created_time', access_token: this.accessToken, limit: 50 }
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

        // 2. Fetch Instagram Posts
        try {
            const meRes = await axios.get(`${this.baseUrl}/me?fields=instagram_business_account`, {
                params: { access_token: this.accessToken }
            });
            const igId = meRes.data?.instagram_business_account?.id;

            if (igId) {
                const igRes = await axios.get(`${this.baseUrl}/${igId}/media`, {
                    params: { fields: 'id,caption,timestamp', access_token: this.accessToken, limit: 50 }
                });
                if (igRes.data.data) {
                    const igPosts = igRes.data.data.map(p => ({
                        id: p.id,
                        message: p.caption || '[IG Image/Reel]',
                        created_time: p.timestamp,
                        platform: 'instagram'
                    }));
                    allPosts = [...allPosts, ...igPosts];
                }
            }
        } catch (err) {
            logger.error('Failed to fetch IG Posts', err.message);
        }

        // Sort by newest first
        allPosts.sort((a, b) => new Date(b.created_time) - new Date(a.created_time));

        // Deduplicate cross-posts by identical message content (or ID if somehow identical)
        const uniquePosts = [];
        const seenMessages = new Set();
        for (const post of allPosts) {
            const trimmedMsg = (post.message || '').trim().substring(0, 50);
            if (!seenMessages.has(trimmedMsg)) {
                seenMessages.add(trimmedMsg);
                uniquePosts.push(post);
            }
        }

        return uniquePosts;
    }

    async syncComments(postId = null) {
        if (!this.accessToken) {
            throw new Error('Facebook Access Token is missing in configuration.');
        }

        let syncedCount = 0;
        try {
            logger.info('🔄 Starting Meta Comments Sync...', { postId });
            
            // 1. Determine what posts to sync
            let posts = [];
            if (postId && postId !== 'all') {
                posts = [{ id: postId }];
            } else {
                posts = await this.getPosts();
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

                let params = {
                    fields: fields,
                    access_token: this.accessToken,
                    limit: 100
                };

                while (hasNextPage) {
                    const res = await axios.get(currentUrl, { params }).catch((e) => {
                        logger.warn(`Failed to fetch comments for ${post.platform} post ${post.id}`);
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
}

export default new FacebookService();
