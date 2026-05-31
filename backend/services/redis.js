const Redis = require('ioredis');

let client = null;

/**
 * Create and connect the Redis client singleton.
 * @returns {Promise<Redis>} The connected ioredis client.
 */
async function connectRedis() {
  const url = process.env.REDIS_URL || 'redis://localhost:6379';
  client = new Redis(url, {
    maxRetriesPerRequest: 3,
    retryStrategy(times) {
      if (times > 5) return null;
      return Math.min(times * 200, 2000);
    },
  });

  await client.ping();
  return client;
}

/**
 * Get the Redis client singleton.
 * @returns {Redis}
 */
function getRedis() {
  if (!client) {
    throw new Error('Redis client not initialised — call connectRedis() first');
  }
  return client;
}

module.exports = { connectRedis, getRedis };
