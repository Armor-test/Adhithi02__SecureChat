# Evaluation Methodology

To validate the performance and security claims of the SecureChat system, a suite of automated evaluation scripts has been developed. These scripts simulate realistic workloads and attack scenarios to gather empirical data.

## 1. Cryptographic Benchmark (`crypto_benchmark.js`)
**Objective**: Measure the computational overhead of the end-to-end cryptographic pipeline.
**Methodology**:
- Simulates the client-side Web Crypto API operations using Node.js native `crypto`.
- Tests varying payload sizes: 1KB, 10KB, 100KB.
- Executes 100 iterations per size to calculate the average operation time.
- Measures AES-256-GCM encryption/decryption, RSA-OAEP wrapping/unwrapping, and ECDSA signing/verification.
**Output**: `results/crypto_results.csv`

## 2. Attack Simulation Test (`attack_test.js`)
**Objective**: Validate the efficacy of the Threat Detection Engine.
**Methodology**:
- Automates REST API calls to the `/api/simulate/:attackType` endpoints.
- Tests all 6 attack vectors: MITM, Replay, Tamper, Brute Force, Unknown Device, Session Hijack.
- Measures the detection rate (should be 100%) and verifies whether the appropriate blocking action was taken.
- Measures the average detection and response time of the threat engine.
**Output**: `results/attack_results.csv`

## 3. Real-time Latency Test (`latency_test.js`)
**Objective**: Measure the end-to-end latency of the Socket.io relay mechanism.
**Methodology**:
- Instantiates two headless Socket.io clients (User A and User B).
- User A emits 50 sequential encrypted messages to User B.
- Measures the time elapsed between `message:send` (emission) and `message:new` (reception).
- Calculates average, maximum, and minimum socket latency under normal load.
**Output**: `results/latency_results.csv`

## 4. API Load Test (`load_test.js`)
**Objective**: Evaluate the backend's capacity to handle concurrent REST API requests.
**Methodology**:
- Simulates bursts of concurrent requests to the protected `/api/threats/stats` endpoint.
- Sends 10 bursts of 50 concurrent requests (total 500 requests).
- Measures the REST API response time, calculating average, maximum, and minimum response times.
**Output**: `results/load_results.csv`

## Execution
Run the complete suite via:
```bash
npm run eval:all
```
Ensure the backend server is running on port 5000 prior to execution.
