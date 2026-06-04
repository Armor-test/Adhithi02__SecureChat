const { io } = require('socket.io-client');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const API_URL = 'http://localhost:5000/api';
const SOCKET_URL = 'http://localhost:5000';

async function getToken() {
    try {
        const regRes = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: 'latency_' + Date.now(), email: 'latency_' + Date.now() + '@test.com', password: 'Password123' })
        });
        const regData = await regRes.json();
        if (regData.token) return { token: regData.token, id: regData.user.id };
        return null;
    } catch (e) {
        return null;
    }
}

async function runLatencyTest() {
    console.log("Starting Latency Test...");
    const userA = await getToken();
    const userB = await getToken();
    
    if (!userA || !userB) {
        console.error("Failed to authenticate users for test. Is backend running on port 5000?");
        return;
    }

    const socketA = io(SOCKET_URL, { auth: { token: userA.token } });
    const socketB = io(SOCKET_URL, { auth: { token: userB.token } });

    await new Promise(resolve => {
        let connected = 0;
        socketA.on('connect', () => { connected++; if (connected === 2) resolve(); });
        socketB.on('connect', () => { connected++; if (connected === 2) resolve(); });
    });

    const results = [];
    const iterations = 50;
    
    console.log("Measuring Socket.io message latency...");

    for (let i = 0; i < iterations; i++) {
        const start = performance.now();
        const nonce = uuidv4();
        
        await new Promise(resolve => {
            socketB.once('message:new', (msg) => {
                if (msg.nonce === nonce) {
                    const elapsed = performance.now() - start;
                    results.push(elapsed);
                    resolve();
                }
            });
            
            socketA.emit('message:send', {
                to: userB.id,
                ciphertext: "test",
                iv: "test",
                encryptedAESKey: "test",
                signature: "test",
                nonce: nonce
            });
        });
        
        await new Promise(r => setTimeout(r, 50));
    }

    const avg = results.reduce((a,b) => a+b, 0) / results.length;
    const max = Math.max(...results);
    const min = Math.min(...results);

    socketA.disconnect();
    socketB.disconnect();

    const csvLines = [
        "Metric,Value_ms",
        `Socket_Avg_Latency,${avg.toFixed(2)}`,
        `Socket_Max_Latency,${max.toFixed(2)}`,
        `Socket_Min_Latency,${min.toFixed(2)}`
    ];

    const resultsDir = path.join(__dirname, 'results');
    if (!fs.existsSync(resultsDir)) fs.mkdirSync(resultsDir, { recursive: true });
    fs.writeFileSync(path.join(resultsDir, 'latency_results.csv'), csvLines.join('\n'));
    console.log("Results saved to evaluation/results/latency_results.csv");
}

runLatencyTest();
