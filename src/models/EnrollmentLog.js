import mongoose from 'mongoose';

const enrollmentLogSchema = new mongoose.Schema({
    paymentHash: { type: String, unique: true, required: true },
    orderId: String,
    paymentId: String,
    userId: String,
    batchId: String,
    batchName: String,
    learnerName: String,
    primaryMobile: String,
    primaryEmail: String,
    paymentStatus: String,
    price: Number,
    paymentCreatedAt: Date,
    processedEvents: [{ type: String }],
    
    // Referral info
    referralName: String,
    referralMobile: String,
    referralCode: String,
    referralBatchName: String,
    referralDiscount: Number
}, { timestamps: true });

export default mongoose.model('EnrollmentLog', enrollmentLogSchema);
