// Vercel serverless entry: the whole Express API runs as one function.
// vercel.json rewrites /api/* and /uploads/* here; Express sees the original path.
// Socket.IO is not started on Vercel (no long-lived connections): emitToUser() is a
// no-op and the frontend polls instead (VITE_REALTIME=off).
import app from '../backend/app.js';

export default app;
