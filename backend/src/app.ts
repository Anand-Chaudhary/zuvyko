import 'dotenv/config'
import path from 'path'
import express from 'express'
import cookie from 'cookie-parser'
import cors from 'cors'
import morgan from 'morgan'
import appRouter from './routes/index'
import { ApiResponse } from './utils/response';
import { structuredLog } from './utils/logger'

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }))
app.use(cookie())
app.use(morgan('dev'))
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')))

app.use(cors({
    origin: (origin, callback) => {
        const allowedOrigins = [
            process.env.DEVELOPMENT_URL,
            process.env.PRODUCTION_URL,
            'http://localhost:5173',
            'http://localhost:5174',
        ].filter(Boolean);
        if (!origin || allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
            callback(null, true);
        } else {
            callback(new Error("Not allowed by CORS"));
        }
    },
    methods: ["GET", "HEAD", "PUT", "PATCH", "POST", "DELETE"],
    credentials: true
}));

app.use((_, res, next) => {
  res.success = (payload: ApiResponse<unknown>) => {
    return res.status(payload.status).json({
      success: payload.success,
      message: payload.message,
      status: payload.status,
      data: payload.data ?? null
    })
  }
  next()
})

app.use('/api/v1', appRouter)

app.use((err: any, req: any, res: any, _next: any) => {
  const status = err?.status ?? 500
  const message = err?.message ?? 'Internal Server Error'
  const code = err?.code ?? (status >= 500 ? 'INTERNAL_ERROR' : 'API_ERROR')

  if (req?.path?.includes('/swaps')) {
    structuredLog(status >= 500 ? 'error' : 'warn', 'swap', 'swap_request_failed', {
      status,
      code,
      method: req.method,
      path: req.path,
    })
  } else if (req?.path?.includes('/conversations')) {
    structuredLog(status >= 500 ? 'error' : 'warn', 'chat', 'chat_request_failed', {
      status,
      code,
      method: req.method,
      path: req.path,
    })
  }

  return res.status(status).json({
    success: false,
    message,
    status,
    code,
    data: null
  })
})

export default app