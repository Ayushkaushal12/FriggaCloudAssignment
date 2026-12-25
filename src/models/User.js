import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters long'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [EMAIL_REGEX, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      minlength: [8, 'Password must be at least 8 characters long'],
      select: false, // Exclude password from queries by default
    },
    role: {
      type: String,
      enum: {
        values: ['admin', 'manager', 'developer'],
        message: 'Role must be admin, manager, or developer',
      },
      default: 'developer',
    },
    skills: {
      type: [String],
      default: [],
      set: (values) =>
        Array.isArray(values)
          ? [...new Set(values.map((s) => String(s).trim()).filter(Boolean))]
          : [],
    },
    weeklyCapacity: {
      type: Number,
      default: 40,
      min: [0, 'Weekly capacity cannot be negative'],
      max: [168, 'Weekly capacity cannot exceed 168 hours'],
    },
    availability: {
      type: String,
      enum: {
        values: ['available', 'busy', 'on_leave'],
        message: 'Availability must be available, busy, or on_leave',
      },
      default: 'available',
    },
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform: (_doc, ret) => {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Indexes for common workload & team lookups (email already has a unique index)
userSchema.index({ team: 1, role: 1 });
userSchema.index({ skills: 1 });
userSchema.index({ availability: 1 });

// Hash password automatically before saving (Mongoose 9 async hook style: no next())
userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;

  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
});

// Helper to verify candidate plain-text password against stored hash
userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  if (!this.password) return false;
  return bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.models.User || mongoose.model('User', userSchema);

// Keep developer records and authenticated users in one collection and share their IDs.
export const Developer =
  mongoose.models.Developer || mongoose.model('Developer', userSchema, 'users');

export default User;
