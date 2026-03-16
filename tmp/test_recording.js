const axios = require('axios');
const appId = '33337587';
const secret = '84dd2249-a27b-45ee-a4fa-65de3c56660c';
const filename = '1773642989681_1000070719936_5002_33337587.mp3';

async function testUrl() {
  const url = `https://piopiy.telecmi.com/v1/piopiy/play?appid=${appId}&token=${secret}&file=${filename}`;
  console.log('Testing URL:', url);
  try {
    const res = await axios.get(url, { validateStatus: false });
    console.log('Status:', res.status);
    console.log('Headers:', res.headers);
    if (res.status !== 200) {
      console.log('Body:', res.data);
    }
  } catch (err) {
    console.error('Error:', err.message);
  }
}

testUrl();
