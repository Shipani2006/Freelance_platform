import http from 'node:http';
import app from './app.js';
import { env } from './config/env.js';
import { checkDbConnection } from './config/db.js';
import { initSocket } from './sockets/index.js';
import { gatewayMode } from './services/paymentGateway.js';

const server = http.createServer(app);
initSocket(server);

server.listen(env.port, async () => {
  const db = await checkDbConnection();
  console.log(`API + Socket.IO on http://localhost:${env.port} (${env.nodeEnv})`);
  console.log(`MySQL: ${db ? 'connected' : 'NOT connected - check backend/.env and run npm run db:setup'}`);
  console.log(`Payments: ${gatewayMode() === 'razorpay' ? 'Razorpay TEST mode' : 'SIMULATED gateway (no Razorpay keys set)'}`);
});
