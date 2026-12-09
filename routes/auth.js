const express = require('express')
const bcrypt = require('bcryptjs')
const crypto = require('crypto')
const jwt = require('jsonwebtoken')
const User = require('../models/User')
const Shipment = require('../models/Shipment')
const AuditLog = require('../models/AuditLog')
const Notification = require('../models/Notification')
const { protect } = require('../middleware/auth')

const router = express.Router()

const signToken = (user) =>
  jwt.sign({ id: user._id || user, tv: user.tokenVersion || 0 }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '30d',
  })

const publicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  companyName: user.companyName || '',
})

// POST /api/auth/register - new importer/exporter account
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' })
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' })
    }
    if (role && !['importer', 'exporter', 'both'].includes(role)) {
      return res.status(400).json({ message: 'Role must be importer, exporter or both' })
    }
    const exists = await User.findOne({ email: email.toLowerCase() })
    if (exists) {
      return res.status(400).json({ message: 'User already exists with this email' })
    }
    const hashed = await bcrypt.hash(password, 10)
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password: hashed,
      role: role || 'importer',
    })
    // Auto-claim: shipments port officials registered for this email before the
    // trader had an account now belong to the new account.
    await Shipment.updateMany({ owner: null, ownerEmail: user.email }, { owner: user._id })
    res.status(201).json({ ...publicUser(user), token: signToken(user) })
  } catch (error) {
    next(error)
  }
})

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' })
    }
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password')
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' })
    }
    const match = await bcrypt.compare(password, user.password)
    if (!match) {
      return res.status(401).json({ message: 'Invalid email or password' })
    }
    if (user.isActive === false) return res.status(403).json({ message: 'This account has been deactivated' })
    res.json({ ...publicUser(user), token: signToken(user) })
  } catch (error) {
    next(error)
  }
})

// GET /api/auth/me - current logged-in user
router.get('/me', protect, (req, res) => {
  res.json(publicUser(req.user))
})

// PUT /api/auth/profile - update own account details
router.put('/profile', protect, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim()
    const email = String(req.body.email || '').trim().toLowerCase()
    if (!name || !email) return res.status(400).json({ message: 'Name and email are required' })
    const exists = await User.findOne({ email, _id: { $ne: req.user._id } })
    if (exists) return res.status(400).json({ message: 'User already exists with this email' })
    const user = await User.findById(req.user._id)
    user.name = name
    user.email = email
    user.companyName = user.role === 'admin' ? '' : String(req.body.companyName || '').trim()
    await user.save()
    res.json(publicUser(user))
  } catch (error) { next(error) }
})

// PUT /api/auth/change-password - logged-in user changes own password
router.put('/change-password', protect, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new password are required' })
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' })
    }
    const user = await User.findById(req.user._id).select('+password')
    const match = await bcrypt.compare(currentPassword, user.password)
    if (!match) {
      return res.status(401).json({ message: 'Current password is incorrect' })
    }
    user.password = await bcrypt.hash(newPassword, 10)
    user.tokenVersion = (user.tokenVersion || 0) + 1
    await user.save()
    await AuditLog.create({ actor: user._id, action: 'password.changed', targetUser: user._id })
    res.json({ message: 'Password changed successfully', token: signToken(user) })
  } catch (error) {
    next(error)
  }
})

// POST /api/auth/reset-password - one-time reset link created by Port Officer
router.post('/reset-password', async (req, res, next) => {
  try {
    const { token, password } = req.body
    if (!token || !password || password.length < 6) {
      return res.status(400).json({ message: 'A valid reset link and a password of at least 6 characters are required' })
    }
    const hash = crypto.createHash('sha256').update(token).digest('hex')
    const user = await User.findOne({
      passwordResetTokenHash: hash,
      passwordResetExpires: { $gt: new Date() },
    }).select('+passwordResetTokenHash +passwordResetExpires')
    if (!user) return res.status(400).json({ message: 'This reset link is invalid or has expired' })
    user.password = await bcrypt.hash(password, 10)
    user.passwordResetTokenHash = undefined
    user.passwordResetExpires = undefined
    user.tokenVersion = (user.tokenVersion || 0) + 1
    await user.save()
    await AuditLog.create({ actor: user._id, action: 'password.reset.completed', targetUser: user._id })
    await Notification.create({
      user: user._id,
      title: 'Password reset',
      message: 'Your password was reset and other sessions were signed out.',
    })
    res.json({ message: 'Password reset successfully. Please sign in.' })
  } catch (error) { next(error) }
})

module.exports = router
