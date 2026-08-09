import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { codexRouter } from './routes/codexRoutes';
import { healthRouter } from './routes/healthRoutes';
import { jiraRouter } from './routes/jiraRoutes';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

dotenv.config({ path: 'apps/backend/.env' });

const app = express();
const port = Number(process.env.PORT ?? 4000);
const frontendOrigin = process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173';

// Trust Render's reverse proxy so rate limiting uses the real client IP,
// not the proxy IP (without this all users share one bucket and block together)
app.set('trust proxy', 1);

// Global limiter — 100 requests per 15 minutes per IP
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true, // Return rate limit info in RateLimit-* headers
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again in 15 minutes.' },
});

// AI limiter — 10 generations per hour per IP (each request costs OpenAI spend)
const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'AI generation limit reached. You can generate up to 10 times per hour.',
  },
});

app.use(cors({ origin: frontendOrigin }));
app.use(express.json({ limit: '1mb' }));
app.use(globalLimiter);

app.use('/api/health', healthRouter);
app.use('/api/jira', jiraRouter);
app.use('/api/codex', aiLimiter, codexRouter); // Stricter limit on AI routes
app.use(notFoundHandler);
app.use(errorHandler);

app.listen(port, () => {
  console.log(`TicketTDD backend listening on http://localhost:${port}`);
});
