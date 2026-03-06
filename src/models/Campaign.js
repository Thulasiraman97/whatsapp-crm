// ============================================
// WeLe EdTech - Campaign Model
// ============================================
import mongoose from 'mongoose';

const campaignSchema = new mongoose.Schema({
    name: { type: String, required: true },
    description: { type: String, default: '' },

    // Template
    template_name: { type: String, required: true },
    template_language: { type: String, default: 'en_US' },
    template_params: { type: mongoose.Schema.Types.Mixed, default: {} },

    // Targeting
    segment: {
        type: String,
        enum: ['all', 'students', 'working_professionals', 'inactive', 'past_masterclass', 'hot_leads', 'warm_leads', 'cold_leads', 'custom'],
        default: 'all',
    },
    custom_filter: { type: mongoose.Schema.Types.Mixed, default: {} },
    target_phones: [{ type: String }],
    recipients: [{
        phone_number: String,
        name: String,
        status: { type: String, enum: ['sent', 'failed', 'delivered', 'read'], default: 'sent' },
        message_id: String
    }],

    // Scheduling
    scheduled_at: { type: Date },
    status: {
        type: String,
        enum: ['draft', 'scheduled', 'sending', 'sent', 'paused', 'cancelled'],
        default: 'draft',
    },

    // Analytics
    total_recipients: { type: Number, default: 0 },
    delivered: { type: Number, default: 0 },
    read: { type: Number, default: 0 },
    replied: { type: Number, default: 0 },
    failed: { type: Number, default: 0 },

    // Metadata
    created_by: { type: String, default: 'system' },
}, {
    timestamps: true,
});

const Campaign = mongoose.model('Campaign', campaignSchema);
export default Campaign;
