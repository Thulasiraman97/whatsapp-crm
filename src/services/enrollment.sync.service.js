import axios from 'axios';
import EnrollmentLog from '../models/EnrollmentLog.js';
import whatsappService from './whatsapp.service.js';
import logger from '../utils/logger.js';

class EnrollmentSyncService {
    async syncEnrollments() {
        try {
            
            const query = `query GetEnrollmentUserDetails {
                getEnrollmentUserDetails(page: 0, size: 10000) {
                    success
                    message
                    count
                    data {
                        id
                        batchId
                        batchName
                        batchDescription
                        userDetails {
                            userId
                            learnerName
                            primaryEmail
                            primaryMobile
                            orderId
                            paymentId
                            paymentStatus
                            price
                            paymentCreatedAt
                            referralDetails {
                                name
                                mobileNumber
                                referralCode
                                batchName
                                discountAmount
                            }
                        }
                    }
                }
            }`;

            const response = await axios.post('https://app.wele.in/api/batch/graphql', { query }, {
                headers: { 'Content-Type': 'application/json' }
            });
            
            const resultData = response.data?.data?.getEnrollmentUserDetails?.data || [];
            
            for (const batch of resultData) {
                const users = batch.userDetails || [];
                for (const user of users) {
                    if (!user.primaryMobile) continue;

                    const paymentHash = user.orderId || `${user.userId}_${user.paymentCreatedAt}`;
                    
                    let enrollment = await EnrollmentLog.findOne({ paymentHash });
                    if (!enrollment) {
                        enrollment = await EnrollmentLog.create({
                            paymentHash,
                            orderId: user.orderId,
                            paymentId: user.paymentId,
                            userId: user.userId,
                            batchId: batch.batchId,
                            batchName: batch.batchName,
                            learnerName: user.learnerName,
                            primaryMobile: user.primaryMobile,
                            primaryEmail: user.primaryEmail,
                            paymentStatus: user.paymentStatus,
                            price: user.price,
                            paymentCreatedAt: user.paymentCreatedAt ? new Date(user.paymentCreatedAt) : new Date(),
                            referralName: user.referralDetails?.name,
                            referralMobile: user.referralDetails?.mobileNumber,
                            referralCode: user.referralDetails?.referralCode,
                            referralBatchName: user.referralDetails?.batchName,
                            referralDiscount: user.referralDetails?.discountAmount,
                            processedEvents: []
                        });
                    } else if (enrollment.paymentStatus !== user.paymentStatus) {
                        enrollment.paymentStatus = user.paymentStatus;
                        await enrollment.save();
                    }

                    const phone = user.primaryMobile.replace(/[^0-9]/g, '');
                    const isOldRecord = user.paymentCreatedAt ? (Date.now() - new Date(user.paymentCreatedAt).getTime() > 24 * 60 * 60 * 1000) : false;
                    
                    // 1. Success template
                    if (user.paymentStatus === 'SUCCESS' && !enrollment.processedEvents.includes('success_msg')) {
                        const formattedDate = user.paymentCreatedAt ? new Date(user.paymentCreatedAt).toLocaleDateString() : new Date().toLocaleDateString();
                        try {
                            const templateParams = {
                                type: 'body',
                                parameters: [
                                    { type: 'text', text: user.learnerName || 'Student' },
                                    { type: 'text', text: batch.batchName || 'Course' },
                                    { type: 'text', text: String(user.price || 0) },
                                    { type: 'text', text: formattedDate }
                                ]
                            };
                            if (!isOldRecord) {
                                await whatsappService.sendTemplate(phone, 'payment_success', 'en', [templateParams]);
                            }
                            enrollment.processedEvents.push('success_msg');
                            await enrollment.save();
                        } catch (err) {
                            logger.error('Failed to send success msg', { phone, err: err.message });
                        }
                    }

                    // 3. Referral template (independent of success block)
                    if (user.paymentStatus === 'SUCCESS' && user.referralDetails?.mobileNumber && !enrollment.processedEvents.includes('referral_msg')) {
                        const refPhone = user.referralDetails.mobileNumber.replace(/[^0-9]/g, '');
                        
                        try {
                            const templateParams = {
                                type: 'body',
                                parameters: [
                                    { type: 'text', text: user.referralDetails.name || 'Student' },
                                    { type: 'text', text: user.learnerName || 'Student' },
                                    { type: 'text', text: batch.batchName || 'Course' },
                                    { type: 'text', text: user.referralDetails.referralCode || 'CODE' }
                                ]
                            };

                            const buttonParam = {
                                type: 'button',
                                sub_type: 'quick_reply',
                                index: '0',
                                parameters: [
                                    { type: 'payload', payload: `VIEW_REFS_${user.referralDetails.referralCode || ''}` }
                                ]
                            };

                            if (!isOldRecord) {
                                await whatsappService.sendTemplate(refPhone, 'referral_bonus_unlock', 'en', [templateParams, buttonParam]);
                            }
                            
                            enrollment.processedEvents.push('referral_msg');
                            await enrollment.save();
                        } catch (err) {
                            logger.error('Failed to send referral msg', { refPhone, err: err.message });
                        }
                    }

                    // 2. Cancelled template
                    if (user.paymentStatus === 'CANCELLED' && !enrollment.processedEvents.includes('cancel_msg_sent')) {
                        try {
                            const templateParams = {
                                type: 'body',
                                parameters: [
                                    { type: 'text', text: user.learnerName || 'Student' },
                                    { type: 'text', text: batch.batchName || 'Course' }
                                ]
                            };

                            // Adding button payload so click can be identified specifically if needed
                            const buttonParam = {
                                type: 'button',
                                sub_type: 'quick_reply',
                                index: '0',
                                parameters: [
                                    { type: 'payload', payload: 'speak_to_counselor' }
                                ]
                            };

                            if (!isOldRecord) {
                                await whatsappService.sendTemplate(phone, 'payement_cancelled', 'en', [templateParams, buttonParam]);
                            }
                            enrollment.processedEvents.push('cancel_msg_sent');
                            await enrollment.save();
                        } catch (err) {
                            logger.error('Failed to send cancel msg', { phone, err: err.message });
                        }
                    }
                }
            }
        } catch (error) {
            logger.error('❌ Enrollment Sync Error:', { error: error.message });
        }
    }
}

export default new EnrollmentSyncService();
