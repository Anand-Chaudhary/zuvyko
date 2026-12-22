import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.middleware'
import * as swapController from '../controllers/swap.controller'
import { swapCreationRateLimit } from '../middleware/rate-limit.middleware'

const router = Router()

router.use(authMiddleware)
router.get('/', swapController.getSwapRequests)
router.post('/', swapCreationRateLimit, swapController.createSwapRequest)
router.get('/:id', swapController.getSwapRequestById)
router.post('/:id/accept', swapController.acceptSwapRequest)
router.post('/:id/decline', swapController.declineSwapRequest)
router.post('/:id/cancel', swapController.cancelSwapRequest)
router.post('/:id/complete', swapController.completeSwapRequest)

export default router
