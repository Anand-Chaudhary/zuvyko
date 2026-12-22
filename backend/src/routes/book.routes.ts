import { Router } from 'express'
import * as bookController from '../controllers/book.controller'
import { authMiddleware } from '../middleware/auth.middleware'
import { uploadBookImage } from '../middleware/upload.middleware'
import { searchRateLimit } from '../middleware/rate-limit.middleware'

const router = Router()

router.get('/', bookController.getAllBooks)
router.get('/nearby', authMiddleware, searchRateLimit, bookController.getNearbyBooks)
router.post('/', authMiddleware, uploadBookImage, bookController.createBook)
router.get('/my-books', authMiddleware, bookController.getMyBooks)
router.patch('/:id', authMiddleware, uploadBookImage, bookController.updateBook)
router.delete('/:id', authMiddleware, bookController.deleteBook)
router.get('/:id', bookController.getBookById)

export default router
