const https = require('https');
const { MongoClient } = require('mongodb');

async function main() {
  const client = new MongoClient('mongodb://wele_root:StrongPassword123!@40.81.254.107:32017/wele_whatsapp?authSource=admin');
  await client.connect();
  const db = client.db('wele_whatsapp');
  
  // Get the recorded call
  const log = await db.collection('calllogs').findOne(
    { recorded: true, recording_file: { $nin: ['', null] } },
    { sort: { createdAt: -1 } }
  );
  
  console.log('recording_file value:', JSON.stringify(log.recording_file));
  console.log('cmiuuid:', log.cmiuuid);
  
  // Test different URL patterns
  const appid = '33337587';
  const secret = '84dd2249-a27b-45ee-a4fa-65de3c56660c';
  const file = log.recording_file;
  
  const urls = [
    `https://piopiy.telecmi.com/v1/piopiy/play?appid=${appid}&token=${secret}&file=${file}`,
    `https://rest.telecmi.com/v2/piopiy/play?appid=${appid}&secret=${secret}&file=${file}`,
    `https://rest.telecmi.com/v2/piopiy/play?appid=${appid}&token=${secret}&file=${file}`,
  ];
  
  for (const url of urls) {
    await new Promise((resolve) => {
      https.get(url, (res) => {
        const chunks = [];
        res.on('data', d => chunks.push(d));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          const preview = buf.slice(0, 100).toString();
          const isAudio = res.headers['content-type']?.includes('audio') || buf[0] === 0xFF;
          console.log('\n--- URL:', url.substring(0,80));
          console.log('Status:', res.statusCode, '| Content-Type:', res.headers['content-type']);
          console.log('Is audio?', isAudio, '| First 100 bytes:', preview);
          resolve();
        });
      }).on('error', e => { console.error('Error:', e.message); resolve(); });
    });
  }
  
  await client.close();
}

main().catch(console.error);
