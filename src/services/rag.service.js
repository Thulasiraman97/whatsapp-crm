// ============================================
// WeLe EdTech - RAG Service (Milvus Integration)
// Retrieval-Augmented Generation for course info
// ============================================
import { MilvusClient } from '@zilliz/milvus2-sdk-node';
import axios from 'axios';
import config from '../config/index.js';
import logger from '../utils/logger.js';

class RAGService {
    constructor() {
        this.client = null;
        this.isConnected = false;
    }

    // ─── Connect to Milvus ────────────────────────────
    async connect() {
        try {
            this.client = new MilvusClient({
                address: `${config.milvus.host}:${config.milvus.port}`,
            });

            // Test connection
            const health = await this.client.checkHealth();
            if (health.isHealthy) {
                this.isConnected = true;
                logger.info('✅ Milvus connected', { host: config.milvus.host });
            } else {
                logger.warn('⚠️ Milvus connected but not healthy');
            }
        } catch (err) {
            logger.error('❌ Milvus connection failed', { error: err.message });
            this.isConnected = false;
        }
    }

    // ─── Generate embedding using GitHub Models ─────────
    async generateEmbedding(text) {
        try {
            const res = await axios.post(
                'https://models.inference.ai.azure.com/embeddings',
                {
                    model: 'text-embedding-3-small',
                    input: text,
                },
                {
                    headers: {
                        'Authorization': `Bearer ${config.llm.apiKey}`,
                        'Content-Type': 'application/json',
                    },
                    timeout: 15000,
                }
            );
            return res.data?.data?.[0]?.embedding || null;
        } catch (err) {
            logger.warn('⚠️ Embedding generation skipped (RAG unavailable)', { error: err.message });
            return null;
        }
    }

    // ─── Search knowledge base ─────────────────────────
    async search(query, topK = 5) {
        if (!this.isConnected) {
            logger.warn('Milvus not connected, skipping RAG search');
            return [];
        }

        try {
            const embedding = await this.generateEmbedding(query);
            if (!embedding) return [];

            const results = await this.client.search({
                collection_name: config.milvus.collection,
                vectors: [embedding],
                limit: topK,
                output_fields: ['text', 'metadata', 'source'],
                params: { nprobe: 16 },
            });

            return results.results || [];
        } catch (err) {
            logger.error('❌ RAG search failed', { error: err.message });
            return [];
        }
    }

    // ─── Get contextual answer with RAG ────────────────
    async getRAGResponse(userQuery, conversationContext = '') {
        const searchResults = await this.search(userQuery);

        if (searchResults.length === 0) {
            return null; // No relevant docs found, fallback to plain LLM
        }

        const contextChunks = searchResults.map((r, i) =>
            `[Source ${i + 1}]: ${r.text || r.metadata?.text || JSON.stringify(r)}`
        ).join('\n\n');

        return {
            context: contextChunks,
            sources: searchResults.length,
        };
    }
}

export default new RAGService();
