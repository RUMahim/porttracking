const express = require('express')
const mongoose = require('mongoose')
const crypto = require('crypto')
const User = require('../models/User')
const AuditLog = require('../models/AuditLog')
const Notification = require('../models/Notification')
const { protect, authorize } = require('../middleware/auth')
const { sendPasswordResetEmail } = require('../utils/email')

const router = express.Router()

router.get('/', protect, authorize('admin'), async (req, res, next) => {
  try {
    const filter = req.query.all ? {} : { role: { $in: ['importer', 'exporter', 'both'] }, isActive: { $ne: false } }
    const users = await User.find(filter)
      .select('name email role companyName isActive createdAt')
      .sort({ name: 1 })
    res.json(users)
  } catch (e) { next(e) }
})

// Admin creates a one-time reset link; admin never sets or sees the password.
router.post('/:id/password-reset', protect, authorize('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid user ID' })
    if (String(req.params.id) === String(req.user._id)) return res.status(400).json({ message: 'Use Change password for your own account' })
    const user = await User.findById(req.params.id)
    if (!user) return res.status(404).json({ message: 'User not found' })
    if (user.role === 'admin') return res.status(400).json({ message: 'Admin password reset is not available here' })
    if (user.isActive === false) return res.status(400).json({ message: 'Reactivate the account before resetting its password' })
    const token = crypto.randomBytes(32).toString('hex')
    user.passwordResetTokenHash = crypto.createHash('sha256').update(token).digest('hex')
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000)
    await user.save()
    await AuditLog.create({ actor: req.user._id, action: 'password.reset.link.created', targetUser: user._id })
    await Notification.create({
      user: user._id,
      title: 'Password reset requested',
      message: 'The Port Officer created a password reset link for your account. It expires in 1 hour.',
    })
    const resetPath = `/reset-password?token=${token}`
    const appUrl = (process.env.APP_URL || process.env.FRONTEND_URL || '').replace(/\/$/, '')
    let emailSent = false
    if (appUrl) {
      try {
        emailSent = await sendPasswordResetEmail({ to: user.email, name: user.name, resetUrl: `${appUrl}${resetPath}` })
      } catch (e) {
        await AuditLog.create({ actor: req.user._id, action: 'password.reset.email.failed', targetUser: user._id })
      }
    }
    if (emailSent) await AuditLog.create({ actor: req.user._id, action: 'password.reset.email.sent', targetUser: user._id })
    res.json(emailSent ? { expiresInMinutes: 60, emailSent } : { resetPath, expiresInMinutes: 60, emailSent })
  } catch (e) { next(e) }
})

router.patch('/:id/status', protect, authorize('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid user ID' })
    if (String(req.params.id) === String(req.user._id)) return res.status(400).json({ message: 'You cannot deactivate your own account' })
    const user = await User.findById(req.params.id)
    if (!user) return res.status(404).json({ message: 'User not found' })
    if (user.role === 'admin') return res.status(400).json({ message: 'Admin accounts cannot be deactivated here' })
    user.isActive = Boolean(req.body.isActive)
    if (!user.isActive) user.tokenVersion = (user.tokenVersion || 0) + 1
    await user.save()
    await AuditLog.create({ actor: req.user._id, action: user.isActive ? 'user.reactivated' : 'user.deactivated', targetUser: user._id })
    await Notification.create({
      user: user._id,
      title: user.isActive ? 'Account reactivated' : 'Account deactivated',
      message: user.isActive ? 'Your PortTrack account is active again.' : 'Your PortTrack account has been deactivated by the Port Officer.',
    })
    res.json({ message: user.isActive ? 'User reactivated' : 'User deactivated', user: { _id: user._id, isActive: user.isActive } })
  } catch (e) { next(e) }
})

module.exports = router
