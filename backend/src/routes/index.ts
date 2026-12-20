import { Router } from 'express'
import healthRouter from './health.routes'
import authRouter from './auth.routes'
import bookRouter from './book.routes'
import wishlistRouter from './wishlist.routes'
import swapRouter from './swap.routes'
import matchRouter from './match.routes'
import conversationRouter from './conversation.routes'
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
router.patch('/me/location', authMiddleware, updateLocation)

export default router
