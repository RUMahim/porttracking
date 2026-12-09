const mongoose = require('mongoose')

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  // Store a bcrypt hash here when authentication is implemented; never store plain-text passwords.
  password: { type: String, required: true, select: false },
  companyName: { type: String, default: '', trim: true },
  role: { type: String, enum: ['admin', 'importer', 'exporter', 'both'], default: 'importer' },
  isActive: { type: Boolean, default: true },
  tokenVersion: { type: Number, default: 0 },
  passwordResetTokenHash: { type: String, select: false },
  passwordResetExpires: { type: Date, select: false },
}, { timestamps: true })

module.exports = mongoose.model('User', userSchema)
