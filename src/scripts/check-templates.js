import config from '../config/index.js';
import whatsappService from '../services/whatsapp.service.js';

async function test() {
    try {
        console.log('Sending test message to admin Phone:', config.adminPhone);
        const res = await whatsappService.sendTemplate(config.adminPhone, 'april_camp', 'en');
        console.log('Success:', res);
    } catch(err) {
        console.error('Test Failed:', err?.response?.data || err);
    }
}
test();
