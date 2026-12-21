import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.middleware'
import * as safetyController from '../controllers/safety.controller'

const router = Router()

router.use(authMiddleware)
router.get('/blocks', safetyController.listBlocks)
router.post('/blocks/:userId', safetyController.addBlock)
router.delete('/blocks/:userId', safetyController.removeBlock)
router.post('/reports', safetyController.addReport)

export default router
