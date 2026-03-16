import https from 'https';
import { MongoClient } from 'mongodb';

async function testUrl(label, url) {
  return new Promise((resolve) => {
    https.get(url, (res) => {
      const chunks = [];
      res.on('data', d => chunks.push(d));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        const isAudio = res.headers['content-type']?.includes('audio') || (buf[0] === 0xFF);
        console.log(`\n[${label}]`);
        console.log('URL:', url);
        console.log('Status:', res.statusCode, '| ContentType:', res.headers['content-type'], '| Bytes:', buf.length);
        console.log('IsAudio:', isAudio, '| Body:', buf.slice(0,120).toString());
        resolve();
      });
    }).on('error', e => { console.error(`[${label}] Error:`, e.message); resolve(); });
  });
}

async function main() {
  const client = new MongoClient('mongodb://wele_root:StrongPassword123!@40.81.254.107:32017/wele_whatsapp?authSource=admin');
  await client.connect();
  const db = client.db('wele_whatsapp');
  
  // Get ALL recorded calls to see different filename formats
  const logs = await db.collection('calllogs')
    .find({ recorded: true, recording_file: { $nin: ['', null] } })
    .sort({ createdAt: -1 })
    .limit(5)
    .toArray();
  
  console.log(`Found ${logs.length} recorded calls:`);
  logs.forEach(l => console.log(' -', l.recording_file, '| Duration:', l.duration, '| Status:', l.status));
  
  if (!logs.length) { await client.close(); return; }
  
  const file = logs[0].recording_file;
  const appid = '33337587';
  const secret = '84dd2249-a27b-45ee-a4fa-65de3c56660c';
  
  console.log('\n=== Testing file:', file, '===');
  
  // Test all known URL patterns from TeleCMI docs
  await testUrl('rest.v2.play+secret', `https://rest.telecmi.com/v2/play?appid=${appid}&secret=${secret}&file=${file}`);
  await testUrl('rest.v2.play+token', `https://rest.telecmi.com/v2/play?appid=${appid}&token=${secret}&file=${file}`);
  await testUrl('piopiy.v1.play+token', `https://piopiy.telecmi.com/v1/piopiy/play?appid=${appid}&token=${secret}&file=${file}`);
  await testUrl('rest.v2.piopiy.play+secret', `https://rest.telecmi.com/v2/piopiy/play?appid=${appid}&secret=${secret}&file=${file}`);
  
  // Try with encoded filename
  const encodedFile = encodeURIComponent(file);
  await testUrl('rest.v2.play+secret+encoded', `https://rest.telecmi.com/v2/play?appid=${appid}&secret=${secret}&file=${encodedFile}`);
  
  await client.close();
}

main().catch(console.error);
