import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  phoneNumber: string;
  passwordHash: string;
  university: string;
  department: string;
  degreeProgram: string;
  semester: string;
  bio: string;
  avatarUrl: string | null;
  role: 'student' | 'admin';
  status: 'active' | 'suspended' | 'banned';
  statusReason?: string;
  isEmailVerified: boolean;
  emailVerificationTokenHash?: string | null;
  emailVerificationExpires?: Date | null;
  defaultAnonymousMode: boolean;
  privacy: {
    showEmail: boolean;
    showPhoneNumber: boolean;
    showSemester: boolean;
    showDepartment: boolean;
  };
  notificationPrefs: {
    academicResponses: boolean;
    postComments: boolean;
    lostFoundMatches: boolean;
    messages: boolean;
  };
  stats: {
    helpfulCount: number;
    resourcesShared: number;
    itemsRecovered: number;
  };
  lastActiveAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phoneNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },
    passwordHash: { type: String, required: true, select: false },
    university: { type: String, required: true, trim: true, maxlength: 150, index: true },
    department: { type: String, required: true, trim: true, maxlength: 120 },
    degreeProgram: { type: String, required: true, trim: true, maxlength: 120 },
    semester: { type: String, required: true, trim: true, maxlength: 40 },
    bio: { type: String, default: '', maxlength: 500 },
    avatarUrl: { type: String, default: null },
    role: { type: String, enum: ['student', 'admin'], default: 'student', index: true },
    status: {
      type: String,
      enum: ['active', 'suspended', 'banned'],
      default: 'active',
      index: true,
    },
    statusReason: { type: String, default: '' },
    isEmailVerified: { type: Boolean, default: false, index: true },
    emailVerificationTokenHash: { type: String, default: null, select: false },
    emailVerificationExpires: { type: Date, default: null, select: false },
    defaultAnonymousMode: { type: Boolean, default: false },
    privacy: {
      showEmail: { type: Boolean, default: false },
      showPhoneNumber: { type: Boolean, default: false },
      showSemester: { type: Boolean, default: true },
      showDepartment: { type: Boolean, default: true },
    },
    notificationPrefs: {
      academicResponses: { type: Boolean, default: true },
      postComments: { type: Boolean, default: true },
      lostFoundMatches: { type: Boolean, default: true },
      messages: { type: Boolean, default: true },
    },
    stats: {
      helpfulCount: { type: Number, default: 0 },
      resourcesShared: { type: Number, default: 0 },
      itemsRecovered: { type: Number, default: 0 },
    },
    lastActiveAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

userSchema.index({ name: 'text', university: 'text', department: 'text' });

export const User = mongoose.model<IUser>('User', userSchema);
