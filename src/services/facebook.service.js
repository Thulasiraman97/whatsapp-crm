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
        const feedUrl = `${this.baseUrl}/${this.pageId}/feed`;
        const res = await axios.get(feedUrl, {
            params: { fields: 'id,message,created_time', access_token: this.accessToken, limit: 100 }
        });
        return res.data.data || [];
    }

    async syncComments(postId = null) {
        if (!this.accessToken) {
            throw new Error('Facebook Access Token is missing in configuration. Cannot sync.');
        }

        let syncedCount = 0;
        try {
            logger.info('🔄 Starting Facebook/Instagram Comments Sync...', { pageId: this.pageId, postId });

            // 1. Fetch Posts / Feed
            let posts = [];
            if (postId && postId !== 'all') {
                posts = [{ id: postId }];
            } else {
                const feedUrl = `${this.baseUrl}/${this.pageId}/feed`;
                const feedResponse = await axios.get(feedUrl, {
                    params: {
                        fields: 'id,message,created_time',
                        access_token: this.accessToken,
                        limit: 25 // Fetch recent 25 posts
                    }
                });
                posts = feedResponse.data.data || [];
            }

            if (!posts || posts.length === 0) {
                logger.info('No posts found to sync.');
                return { success: true, count: 0, message: 'No posts found to sync.' };
            }

            // 2. Iterate through each post and fetch comments
            for (const post of posts) {
                const commentsUrl = `${this.baseUrl}/${post.id}/comments`;
                let hasNextPage = true;
                let currentUrl = commentsUrl;
                let params = {
                    fields: 'id,from{id,name},message,created_time',
                    access_token: this.accessToken,
                    limit: 100 // Fetch up to 100 comments per request
                };

                while (hasNextPage) {
                    const commentsResponse = await axios.get(currentUrl, { params });
                    const comments = commentsResponse.data.data;

                    if (comments && comments.length > 0) {
                        for (const comment of comments) {
                            if (!comment.from) continue; // Skip if from is empty (e.g. system comments)

                            // 3. Upsert into database based on comment_id
                            const updated = await CommentLead.findOneAndUpdate(
                                { comment_id: comment.id },
                                {
                                    user_id: comment.from.id,
                                    user_name: comment.from.name,
                                    message: comment.message,
                                    post_id: post.id,
                                    created_time: new Date(comment.created_time),
                                },
                                { upsert: true, new: true, setDefaultsOnInsert: true }
                            );

                            // We can track if it was an insert or update, but for simplicity we rely on findOneAndUpdate
                            syncedCount++;
                        }
                    }

                    // Check for pagination
                    if (commentsResponse.data.paging && commentsResponse.data.paging.next) {
                        currentUrl = commentsResponse.data.paging.next;
                        params = {}; // Pagination URL already has access token and cursor
                    } else {
                        hasNextPage = false;
                    }
                }
            }

            logger.info('✅ Facebook/Instagram Comments Sync Completed', { syncedCount });
            return { success: true, count: syncedCount };

        } catch (error) {
            logger.error('❌ Failed to sync Facebook/Instagram Comments', { error: error.message, meta: error.response?.data });
            throw error;
        }
    }
}

export default new FacebookService();
