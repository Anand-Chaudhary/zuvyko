import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.middleware'
import { getMatchesController } from '../controllers/match.controller'
import { searchRateLimit } from '../middleware/rate-limit.middleware'

const router = Router()

router.get('/', authMiddleware, searchRateLimit, getMatchesController)

export default router
