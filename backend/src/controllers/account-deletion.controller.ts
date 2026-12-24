import { NextFunction, Request, Response } from 'express'
import * as authService from '../services/auth.services'
import { deleteUserAccount } from '../services/account-deletion.services'
import { ApiError } from '../utils/error'

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function renderDeletionPage(message?: string) {
  const notice = message
    ? `<p role="alert" style="color:#b42318">${escapeHtml(message)}</p>`
    : ''

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Delete your Zuvyko account</title>
  </head>
  <body style="font:16px/1.5 system-ui,sans-serif;max-width:560px;margin:48px auto;padding:0 20px;color:#0a1122">
    <main>
      <h1>Delete your Zuvyko account</h1>
      <p>Enter your account email and password to remove your Zuvyko account and its associated data from active systems.</p>
      <p>To protect your account, this page verifies your password before submitting the deletion request.</p>
      <p>A restricted full account record is retained in archive storage after deletion.</p>
      ${notice}
      <form method="post" action="">
        <label for="email">Email</label><br>
        <input id="email" name="email" type="email" autocomplete="username" required style="box-sizing:border-box;width:100%;margin:6px 0 16px;padding:12px">
        <label for="password">Password</label><br>
        <input id="password" name="password" type="password" autocomplete="current-password" required style="box-sizing:border-box;width:100%;margin:6px 0 16px;padding:12px">
        <label style="display:block;margin-bottom:16px">
          <input name="confirmDeletion" type="checkbox" value="yes" required>
          I understand my active account and data will be deleted, and a restricted full record will be retained in archive storage.
        </label>
        <button type="submit" style="padding:12px 18px;background:#b42318;color:white;border:0;border-radius:8px;font-weight:600">Delete account</button>
      </form>
    </main>
  </body>
</html>`
}

function setNoStore(res: Response) {
  res.setHeader('Cache-Control', 'no-store')
}

export function deletionPage(_req: Request, res: Response) {
  setNoStore(res)
  return res.type('html').send(renderDeletionPage())
}

export async function deleteFromWeb(req: Request, res: Response, next: NextFunction) {
  setNoStore(res)

  try {
    if (req.body?.confirmDeletion !== 'yes') {
      throw new ApiError(400, 'Confirm account deletion to continue')
    }
    if (
      typeof req.body?.email !== 'string' ||
      typeof req.body?.password !== 'string'
    ) {
      throw new ApiError(400, 'Email and password are required')
    }

    const { user } = await authService.login(req.body)
    const result = await deleteUserAccount(user.id)
    const message = result.cleanupComplete
      ? 'Your account and associated uploaded files have been removed from active systems. A restricted full account record remains in archive storage.'
      : 'Your account was deleted, but some uploaded files could not be removed automatically. A restricted full account record remains in archive storage; please contact support.'
    return res.type('html').send(
      `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Account deleted</title><body style="font:16px/1.5 system-ui,sans-serif;max-width:560px;margin:48px auto;padding:0 20px;color:#0a1122"><h1>Account deleted</h1><p>${escapeHtml(message)}</p></body></html>`,
    )
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) {
      return res.status(error.status).type('html').send(renderDeletionPage(error.message))
    }
    return next(error)
  }
}

export async function deleteOwnAccount(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user?.id) {
      throw new ApiError(401, 'Unauthorized')
    }

    const result = await deleteUserAccount(req.user.id)
    res.clearCookie('token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
    })

    return res.success({
      success: true,
      message: result.cleanupComplete
        ? 'Account deleted successfully. A restricted full account record remains in archive storage.'
        : 'Account deleted, but some uploaded files could not be removed automatically. Please contact support.',
      status: 200,
      data: null,
    })
  } catch (error) {
    return next(error)
  }
}
