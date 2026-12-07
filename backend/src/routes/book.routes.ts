import { Router } from 'express'
import * as bookController from '../controllers/book.controller'
import { authMiddleware } from '../middleware/auth.middleware'
import { uploadBookImage } from '../middleware/upload.middleware'

const router = Router()

router.use(authMiddleware)

router.get('/', bookController.getAllBooks)
router.post('/', uploadBookImage, bookController.createBook)
router.get('/my-books', bookController.getMyBooks)
router.get('/:id', bookController.getBookById)

export default router
