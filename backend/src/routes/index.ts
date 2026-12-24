import { Router } from 'express'
import healthRouter from './health.routes'
import authRouter from './auth.routes'
import bookRouter from './book.routes'
import wishlistRouter from './wishlist.routes'
import swapRouter from './swap.routes'
import matchRouter from './match.routes'
import conversationRouter from './conversation.routes'
import pushRouter from './push.routes'
import safetyRouter from './safety.routes'
import notificationRouter from './notification.routes'
import accountDeletionRouter from './account-deletion.routes'
import { authMiddleware } from '../middleware/auth.middleware'
import { updateLocation } from '../controllers/auth.controller'

const router = Router()

router.use('/health', healthRouter)
router.use('/auth', authRouter)
router.use('/books', bookRouter)
router.use('/wishlist', wishlistRouter)
router.use('/swaps', swapRouter)
router.use('/matches', matchRouter)
router.use('/conversations', conversationRouter)
router.use('/push-tokens', pushRouter)
router.use('/notifications/push-tokens', pushRouter)
router.use('/notifications', notificationRouter)
router.use('/account-deletion', accountDeletionRouter)
router.use('/', safetyRouter)
router.patch('/me/location', authMiddleware, updateLocation)

export default router
