import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config';
import routes from './routes';

const app = express();

// Security middleware
app.use(helmet());

// CORS configuration
app.use(
  cors({
    origin: config.server.corsOrigins,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key'],
  })
);

// Body parsing
app.use(express.json());

// Request logging (simple middleware)
app.use((req: Request, _res: Response, next: NextFunction) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// API version prefix
app.use('/api/v1', routes);

// Also mount health at root for easy access
app.get('/', (_req: Request, res: Response) => {
  res.json({
    name: 'Conviction Market Backend',
    version: '0.9.0',
    description: 'UMA attestation and verification service',
    endpoints: {
      health: '/api/v1/health',
      staker: '/api/v1/staker/:address',
      market: '/api/v1/market/:questionId',
      dashboard: '/api/v1/dashboard',
    },
  });
});

// 404 handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    error: 'Not Found',
    message: 'The requested endpoint does not exist',
  });
});

// Error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'An unexpected error occurred',
  });
});

// Start server
const PORT = config.server.port;

app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════════╗
║           Conviction Market Backend v0.9.0                    ║
╠═══════════════════════════════════════════════════════════════╣
║  Server running on port ${PORT.toString().padEnd(37)}║
║  Environment: ${(process.env.NODE_ENV || 'development').padEnd(46)}║
╠═══════════════════════════════════════════════════════════════╣
║  Endpoints:                                                   ║
║    GET  /api/v1/health           - Health check               ║
║    GET  /api/v1/staker/:address  - Staker info                ║
║    POST /api/v1/staker/:address/attestation - Get attestation ║
║    GET  /api/v1/market/:id       - Market dispute status      ║
║    POST /api/v1/market/:id/vote-alignment   - Vote attestation║
║    GET  /api/v1/dashboard/stats  - Service statistics         ║
╚═══════════════════════════════════════════════════════════════╝
  `);
});

export default app;
