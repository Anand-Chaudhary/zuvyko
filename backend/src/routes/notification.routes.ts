import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.middleware'
import * as notificationController from '../controllers/notification.controller'

const router = Router()

router.use(authMiddleware)
router.get('/', notificationController.list)
router.post('/read-all', notificationController.markAllRead)
router.patch('/:id/read', notificationController.markRead)

export default router
