import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.middleware'
import * as pushController from '../controllers/push.controller'

const router = Router()

router.use(authMiddleware)
router.get('/settings', pushController.getSetting)
router.patch('/settings', pushController.updateSetting)
router.post('/', pushController.register)
router.post('/register', pushController.register)
router.delete('/', pushController.remove)
router.delete('/:token', pushController.remove)

export default router
