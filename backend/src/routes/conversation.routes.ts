import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.middleware'
import * as conversationController from '../controllers/conversation.controller'

const router = Router()

router.use(authMiddleware)
router.get('/', conversationController.listConversations)
router.get('/:id/messages', conversationController.listMessages)
router.post('/:id/messages', conversationController.createMessage)
router.post('/:id/read', conversationController.markRead)

export default router
