// ============================================
// WeLe EdTech - Conversation Model
// Session-based conversation tracking
// ============================================
import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
    role: {
        type: String,
        enum: ['user', 'assistant', 'system'],
        required: true,
    },
    content: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    message_id: { type: String }, // WhatsApp message ID
    message_type: {
        type: String,
        enum: ['text', 'image', 'document', 'audio', 'video', 'template', 'interactive', 'reaction'],
        default: 'text',
    },
    // WhatsApp delivery receipt: sent → delivered → read
    delivery_status: {
        type: String,
        enum: ['sending', 'sent', 'delivered', 'read', 'failed'],
        default: 'sent',
    },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
});

const conversationSchema = new mongoose.Schema({
    phone_number: { type: String, required: true, index: true },
    lead_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', index: true },
    session_id: { type: String, required: true, unique: true },

    messages: [messageSchema],

    // Routing
    routed_to: {
        type: String,
        enum: ['sales_ai', 'rag_ai', 'faq_engine', 'human_agent', 'browse_courses', 'browse_masterclass', 'masterclass', 'customer_support'],
        default: 'sales_ai',
    },

    // Session state
    unread_count: { type: Number, default: 0 },
    status: {
        type: String,
        enum: ['active', 'idle', 'closed', 'escalated'],
        default: 'active',
    },
    started_at: { type: Date, default: Date.now },
    last_message_at: { type: Date, default: Date.now },
    closed_at: { type: Date },

    // Intent detection summary
    detected_intents: [{ type: String }],
    sentiment: {
        type: String,
        enum: ['positive', 'neutral', 'negative', 'unknown'],
        default: 'unknown',
    },

    // Context for AI
    context: { type: mongoose.Schema.Types.Mixed, default: {} },

    // Escalation
    escalated: { type: Boolean, default: false },
    escalation_reason: { type: String, default: '' },
    assigned_agent: { type: String, default: '' },
}, {
    timestamps: true,
});

// Auto-close sessions older than 24 hours - REMOVED for CRM history retention
// conversationSchema.index({ last_message_at: 1 }, { expireAfterSeconds: 86400 });
conversationSchema.index({ phone_number: 1, status: 1 });

const Conversation = mongoose.model('Conversation', conversationSchema);
export default Conversation;
