import config from '../config/index.js';
import whatsappService from '../services/whatsapp.service.js';
import path from 'path';

async function test() {
    try {
        console.log('Testing sendLocalDocument...');
        const brochurePath = path.join(process.cwd(), 'src/assets/Brochure.pdf');
        
        console.log('Sending to:', config.adminPhone);
        const res = await whatsappService.sendLocalDocument(config.adminPhone, brochurePath, 'WeLe_Brochure.pdf', 'Test Brochure');
        console.log('Success:', res);
    } catch(err) {
        console.error('Test Failed:', err?.response?.data || err);
    }
}
test();
