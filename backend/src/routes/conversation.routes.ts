import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.middleware'
import * as conversationController from '../controllers/conversation.controller'
import { messageRateLimit } from '../middleware/rate-limit.middleware'

const router = Router()

router.use(authMiddleware)
router.get('/', conversationController.listConversations)
router.get('/:id/messages', conversationController.listMessages)
router.post('/:id/messages', messageRateLimit, conversationController.createMessage)
router.patch('/:id/messages/:messageId', messageRateLimit, conversationController.updateMessage)
router.delete('/:id/messages/:messageId', messageRateLimit, conversationController.removeMessage)
router.post('/:id/read', conversationController.markRead)

export default router
