import { Router } from 'express'
import * as accountDeletionController from '../controllers/account-deletion.controller'
import { authMiddleware } from '../middleware/auth.middleware'
import { createRateLimiter } from '../middleware/rate-limit.middleware'

const router = Router()

const webDeletionRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  name: 'account-deletion',
})

router.get('/', accountDeletionController.deletionPage)
router.post('/', webDeletionRateLimit, accountDeletionController.deleteFromWeb)
router.delete('/', authMiddleware, accountDeletionController.deleteOwnAccount)

export default router
