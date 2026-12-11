// Local development database (free, no install): MongoDB in-memory on 127.0.0.1.
// Usage: node devdb.mjs   (writes .tmp-mongo-uri for the backend/seed to use)
import fs from 'node:fs';
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongod = await MongoMemoryServer.create({ instance: { dbName: 'gharbhada', port: 27018 } });
const uri = mongod.getUri('gharbhada');
fs.writeFileSync('.tmp-mongo-uri', uri);
console.log(`[devdb] ready: ${uri}`);

const shutdown = async () => {
  await mongod.stop();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
setInterval(() => {}, 1 << 30);
