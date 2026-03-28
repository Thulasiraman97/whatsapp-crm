import mongoose from 'mongoose';

const commentLeadSchema = new mongoose.Schema({
    comment_id: { type: String, required: true, unique: true }, // The unique ID from Graph API
    user_id: { type: String, required: true },
    user_name: { type: String, required: true },
    message: { type: String, required: true },
    post_id: { type: String, required: true },
    source: { type: String, default: 'facebook' }, // Meta API
    created_time: { type: Date, required: true },
}, { 
    timestamps: true,
    collection: 'commentleads' // Explicitly setting collection name
});

const CommentLead = mongoose.models.CommentLead || mongoose.model('CommentLead', commentLeadSchema);

export default CommentLead;
