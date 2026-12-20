import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.middleware'
import { getMatchesController } from '../controllers/match.controller'

const router = Router()

router.get('/', authMiddleware, getMatchesController)

export default router
