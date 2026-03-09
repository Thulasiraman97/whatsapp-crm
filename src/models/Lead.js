// ============================================
// WeLe EdTech - Lead Model (CRM Core)
// ============================================
import mongoose from 'mongoose';

const leadSchema = new mongoose.Schema({
    phone_number: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },
    wa_id: { type: String, index: true },
    name: { type: String, default: '' },
    email: { type: String, default: '' },
    qualification: {
        type: String,
        enum: ['10th', '12th', 'diploma', 'ug', 'pg', 'phd', 'working', 'other', ''],
        default: '',
    },
    experience_years: { type: Number, default: 0 },
    current_role: { type: String, default: '' },
    career_goal: { type: String, default: '' },
    interested_course: { type: String, default: '' },
    interested_courses: [{ type: String }],

    // Lead Scoring
    lead_score: { type: Number, default: 0, index: true },
    lead_tag: {
        type: String,
        enum: ['cold', 'warm', 'hot', 'converted', 'lost'],
        default: 'cold',
        index: true,
    },
    intent_level: {
        type: String,
        enum: ['cold', 'warm', 'hot'],
        default: 'cold',
    },

    // Segmentation
    segment: {
        type: String,
        enum: ['student', 'fresher', 'working_professional', 'career_switcher', 'educator', 'unknown'],
        default: 'unknown',
        index: true,
    },

    // Interaction tracking
    first_interaction: { type: Date, default: Date.now },
    last_interaction: { type: Date, default: Date.now },
    total_messages: { type: Number, default: 0 },
    total_sessions: { type: Number, default: 0 },

    // Funnel stage
    funnel_stage: {
        type: String,
        enum: ['awareness', 'interest', 'consideration', 'decision', 'enrolled', 'inactive'],
        default: 'awareness',
        index: true,
    },
    funnel_day: { type: Number, default: 0 },

    // Follow-up
    follow_up_date: { type: Date, index: true },
    follow_up_reason: { type: String, default: '' },

    // Batch & enrollment
    preferred_batch_time: { type: String, default: '' },
    callback_preference: { type: String, default: '' },
    enrolled: { type: Boolean, default: false },
    enrollment_date: { type: Date },

    // Campaign tracking
    campaigns_received: [{ type: String }],
    masterclasses_attended: [{ type: String }],
    masterclasses_registered: [{ type: String }],

    // Objections raised
    objections: [{
        type: { type: String },
        response: { type: String },
        resolved: { type: Boolean, default: false },
        date: { type: Date, default: Date.now },
    }],

    // Tags & notes
    tags: [{ type: String }],
    notes: [{ text: String, added_by: String, date: { type: Date, default: Date.now } }],

    // Human handoff & AI
    assigned_agent: { type: String, default: '' },
    needs_human: { type: Boolean, default: false },
    human_handoff_reason: { type: String, default: '' },
    ai_reply_enabled: { type: Boolean, default: true },

    // Source
    source: {
        type: String,
        enum: ['organic', 'ad_campaign', 'referral', 'masterclass', 'website', 'manual', 'other'],
        default: 'organic',
    },

    // Metadata
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
});

// Virtual: is the lead hot?
leadSchema.virtual('is_hot').get(function () {
    return this.lead_score >= 70;
});

// Indexes for common queries
leadSchema.index({ lead_tag: 1, follow_up_date: 1 });
leadSchema.index({ segment: 1, funnel_stage: 1 });
leadSchema.index({ createdAt: -1 });

const Lead = mongoose.model('Lead', leadSchema);
export default Lead;
