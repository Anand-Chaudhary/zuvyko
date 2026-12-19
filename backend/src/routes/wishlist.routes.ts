import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.middleware'
import * as wishlistController from '../controllers/wishlist.controller'

const router = Router()

router.use(authMiddleware)
router.get('/', wishlistController.getWishlist)
router.post('/', wishlistController.createWishlistItem)
router.patch('/:id', wishlistController.updateWishlistItem)
router.delete('/:id', wishlistController.deleteWishlistItem)

export default router
