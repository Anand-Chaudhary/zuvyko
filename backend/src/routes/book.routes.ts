import { Router } from 'express'
import * as bookController from '../controllers/book.controller'
import { authMiddleware } from '../middleware/auth.middleware'
import { uploadBookImage } from '../middleware/upload.middleware'

const router = Router()

router.get('/', bookController.getAllBooks)
router.post('/', authMiddleware, uploadBookImage, bookController.createBook)
router.get('/my-books', authMiddleware, bookController.getMyBooks)
router.get('/:id', bookController.getBookById)

export default router
