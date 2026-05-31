const http = require('http');

const BASE_URL = 'http://localhost:5000';
const API_URL = `${BASE_URL}/api`;

async function request(url, options = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const reqOptions = {
      hostname: u.hostname,
      port: u.port,
      path: u.pathname + u.search,
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    };

    const req = http.request(reqOptions, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        let body = data;
        if (res.headers['content-type'] && res.headers['content-type'].includes('application/json')) {
          try {
            body = JSON.parse(data);
          } catch (e) {
            // keep as string
          }
        }
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body,
        });
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    if (options.body) {
      req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
    }
    req.end();
  });
}

async function runTests() {
  console.log('==================================================');
  console.log('🚀 SECURECHAT ENDPOINT INTEGRATION TEST SUITE');
  console.log('==================================================\n');

  // Step 0: Check if port 5000 is open / running
  try {
    const health = await request(`${BASE_URL}/health`);
    console.log(`✅ [1/11] Health Check: GET /health | Status: ${health.status}`);
    console.log(`         Payload:`, JSON.stringify(health.body));
  } catch (err) {
    console.error('❌ Connection Failed! Server is not running on port 5000.');
    console.log('\n💡 Please start the server first:');
    console.log('   To start the real server (requires MongoDB + Redis):');
    console.log('     cd backend; node index.js');
    console.log('   To start the stub server:');
    console.log('     cd backend; node stubs.js\n');
    process.exit(1);
  }

  let token = '';
  let userId = '';
  let publicKey = '';
  const testUser = {
    username: `testuser_${Math.floor(Math.random() * 10000)}`,
    email: `test_${Math.floor(Math.random() * 10000)}@securechat.test`,
    password: 'Password123!',
  };

  // Step 1: Register
  try {
    const res = await request(`${API_URL}/auth/register`, {
      method: 'POST',
      body: testUser,
    });
    if (res.status === 200 || res.status === 201) {
      token = res.body.token;
      userId = res.body.user.id;
      publicKey = res.body.publicKey;
      console.log(`✅ [2/11] Register: POST /api/auth/register | Status: ${res.status}`);
      console.log(`         User Registered:`, res.body.user.username);
    } else {
      console.log(`❌ [2/11] Register: POST /api/auth/register | Status: ${res.status}`);
      console.log(`         Error:`, res.body);
      process.exit(1);
    }
  } catch (err) {
    console.error(`❌ [2/11] Register failed:`, err.message);
    process.exit(1);
  }

  // Step 2: Login
  try {
    const res = await request(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'X-Device-Fingerprint': 'test-fingerprint-device-123',
      },
      body: {
        email: testUser.email,
        password: testUser.password,
      },
    });
    if (res.status === 200) {
      token = res.body.token; // Refresh token in case register returned a different claims token
      console.log(`✅ [3/11] Login: POST /api/auth/login | Status: ${res.status}`);
      console.log(`         Requires MFA:`, res.body.requiresMFA, '| Unknown Device:', res.body.unknownDevice);
    } else {
      console.log(`❌ [3/11] Login failed: POST /api/auth/login | Status: ${res.status}`);
      console.log(`         Error:`, res.body);
    }
  } catch (err) {
    console.error(`❌ [3/11] Login failed:`, err.message);
  }

  const authHeaders = { Authorization: `Bearer ${token}` };

  // Step 3: Get Active Users
  try {
    const res = await request(`${API_URL}/users/active`, {
      headers: authHeaders,
    });
    if (res.status === 200) {
      console.log(`✅ [4/11] Active Users: GET /api/users/active | Status: ${res.status}`);
      console.log(`         Active Count:`, res.body.users ? res.body.users.length : 0);
    } else {
      console.log(`❌ [4/11] Active Users failed | Status: ${res.status}`);
      console.log(`         Error:`, res.body);
    }
  } catch (err) {
    console.error(`❌ [4/11] Active Users failed:`, err.message);
  }

  // Step 4: Get User Keys
  try {
    const res = await request(`${API_URL}/users/${userId}/keys`, {
      headers: authHeaders,
    });
    if (res.status === 200) {
      console.log(`✅ [5/11] User Keys: GET /api/users/:id/keys | Status: ${res.status}`);
      console.log(`         Key Length:`, res.body.publicKey ? res.body.publicKey.length : 0);
    } else {
      console.log(`❌ [5/11] User Keys failed | Status: ${res.status}`);
      console.log(`         Error:`, res.body);
    }
  } catch (err) {
    console.error(`❌ [5/11] User Keys failed:`, err.message);
  }

  // Step 5: Send Message
  const nonce = require('crypto').randomBytes(16).toString('hex');
  const dummyMessage = {
    to: userId, // sending to self for testing
    ciphertext: 'c3R1Yl9jaXBoZXJ0ZXh0', // base64
    iv: 'c3R1Yl9pdg==', // base64
    encryptedAESKey: 'c3R1Yl9lbmNyeXB0ZWRfYWVzX2tleQ==', // base64
    signature: 'c3R1Yl9zaWduYXR1cmU=', // base64
    nonce: nonce,
  };

  try {
    const res = await request(`${API_URL}/messages`, {
      method: 'POST',
      headers: authHeaders,
      body: dummyMessage,
    });
    if (res.status === 200) {
      console.log(`✅ [6/11] Send Message: POST /api/messages | Status: ${res.status}`);
      console.log(`         Message ID:`, res.body.messageId, '| Nonce Accepted:', res.body.nonceAccepted);
    } else {
      console.log(`❌ [6/11] Send Message failed | Status: ${res.status}`);
      console.log(`         Error:`, res.body);
    }
  } catch (err) {
    console.error(`❌ [6/11] Send Message failed:`, err.message);
  }

  // Step 6: Get Messages
  try {
    const res = await request(`${API_URL}/messages/${userId}`, {
      headers: authHeaders,
    });
    if (res.status === 200) {
      console.log(`✅ [7/11] Get Messages: GET /api/messages/:contactId | Status: ${res.status}`);
      console.log(`         Retrieved Count:`, res.body.messages ? res.body.messages.length : 0);
    } else {
      console.log(`❌ [7/11] Get Messages failed | Status: ${res.status}`);
      console.log(`         Error:`, res.body);
    }
  } catch (err) {
    console.error(`❌ [7/11] Get Messages failed:`, err.message);
  }

  // Step 7: Get Threats Recent
  try {
    const res = await request(`${API_URL}/threats/recent`, {
      headers: authHeaders,
    });
    if (res.status === 200) {
      console.log(`✅ [8/11] Recent Threats: GET /api/threats/recent | Status: ${res.status}`);
      console.log(`         Threat Count:`, res.body.threats ? res.body.threats.length : 0);
    } else {
      console.log(`❌ [8/11] Recent Threats failed | Status: ${res.status}`);
      console.log(`         Error:`, res.body);
    }
  } catch (err) {
    console.error(`❌ [8/11] Recent Threats failed:`, err.message);
  }

  // Step 8: Get Threat Stats
  try {
    const res = await request(`${API_URL}/threats/stats`, {
      headers: authHeaders,
    });
    if (res.status === 200) {
      console.log(`✅ [9/11] Threat Stats: GET /api/threats/stats | Status: ${res.status}`);
      console.log(`         Total Threats Logged:`, res.body.total);
    } else {
      console.log(`❌ [9/11] Threat Stats failed | Status: ${res.status}`);
      console.log(`         Error:`, res.body);
    }
  } catch (err) {
    console.error(`❌ [9/11] Threat Stats failed:`, err.message);
  }

  // Step 9: Simulate Attack
  try {
    const res = await request(`${API_URL}/simulate/mitm`, {
      method: 'POST',
      headers: authHeaders,
    });
    if (res.status === 200) {
      console.log(`✅ [10/11] Simulate Attack: POST /api/simulate/:attackType | Status: ${res.status}`);
      console.log(`          Simulated:`, res.body.threat ? res.body.threat.type : 'N/A', '| Blocked:', res.body.threat ? res.body.threat.blocked : 'false');
    } else {
      console.log(`❌ [10/11] Simulate Attack failed | Status: ${res.status}`);
      console.log(`          Error:`, res.body);
    }
  } catch (err) {
    console.error(`❌ [10/11] Simulate Attack failed:`, err.message);
  }

  // Step 10: Logout
  try {
    const res = await request(`${API_URL}/auth/logout`, {
      method: 'POST',
      headers: authHeaders,
    });
    if (res.status === 200) {
      console.log(`✅ [11/11] Logout: POST /api/auth/logout | Status: ${res.status}`);
    } else {
      console.log(`❌ [11/11] Logout failed | Status: ${res.status}`);
      console.log(`          Error:`, res.body);
    }
  } catch (err) {
    console.error(`❌ [11/11] Logout failed:`, err.message);
  }

  console.log('\n==================================================');
  console.log('🎉 TEST SUITE RUN COMPLETED!');
  console.log('==================================================');
}

runTests();
