import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type LostFoundCategory =
  | 'electronics'
  | 'accessories'
  | 'books'
  | 'documents'
  | 'wallets'
  | 'keys'
  | 'clothing'
  | 'other';

export type LostFoundStatus = 'Lost' | 'Found' | 'Claimed' | 'Returned';
export type LostFoundApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface IVerificationQuestion {
  _id?: Types.ObjectId;
  question: string;
}

export interface ILostFoundClaim {
  _id: Types.ObjectId;
  claimant: Types.ObjectId;
  isAnonymousClaim: boolean;
  message: string;
  answers: Array<{ question: string; answer: string }>;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: Date;
  reviewedAt?: Date;
}

export interface ILostFoundItem extends Document {
  _id: Types.ObjectId;
  type: 'lost' | 'found';
  title: string;
  category: LostFoundCategory;
  description: string;
  location: string;
  university: string;
  dateOccurred: Date;
  imageUrl: string | null;
  contactPreference: string;
  status: LostFoundStatus;
  approvalStatus: LostFoundApprovalStatus;
  approvedBy?: Types.ObjectId | null;
  approvedAt?: Date | null;
  rejectionReason?: string;
  isAnonymous: boolean;
  author: Types.ObjectId;
  verificationQuestions: IVerificationQuestion[];
  claims: ILostFoundClaim[];
  recoveredAt?: Date | null;
  isRemoved: boolean;
  removedReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const lostFoundItemSchema = new Schema<ILostFoundItem>(
  {
    type: { type: String, enum: ['lost', 'found'], required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    category: {
      type: String,
      enum: [
        'electronics',
        'accessories',
        'books',
        'documents',
        'wallets',
        'keys',
        'clothing',
        'other',
      ],
      required: true,
      index: true,
    },
    description: { type: String, required: true, trim: true, maxlength: 2500 },
    location: { type: String, required: true, trim: true, maxlength: 180, index: true },
    university: { type: String, required: true, trim: true, maxlength: 150, index: true },
    dateOccurred: { type: Date, required: true, index: true },
    imageUrl: { type: String, default: null },
    contactPreference: {
      type: String,
      default: 'CampusConnect Internal Messaging',
      trim: true,
      maxlength: 200,
    },
    status: {
      type: String,
      enum: ['Lost', 'Found', 'Claimed', 'Returned'],
      required: true,
      index: true,
    },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    rejectionReason: { type: String, default: '' },
    isAnonymous: { type: Boolean, default: false, index: true },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    verificationQuestions: [
      {
        question: { type: String, required: true, trim: true, maxlength: 250 },
      },
    ],
    claims: [
      {
        claimant: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        isAnonymousClaim: { type: Boolean, default: false },
        message: { type: String, required: true, trim: true, maxlength: 1000 },
        answers: [
          {
            question: { type: String, required: true },
            answer: { type: String, required: true, maxlength: 500 },
          },
        ],
        status: {
          type: String,
          enum: ['pending', 'approved', 'rejected'],
          default: 'pending',
        },
        createdAt: { type: Date, default: Date.now },
        reviewedAt: { type: Date },
      },
    ],
    recoveredAt: { type: Date, default: null },
    isRemoved: { type: Boolean, default: false, index: true },
    removedReason: { type: String, default: '' },
  },
  { timestamps: true }
);

lostFoundItemSchema.index({ title: 'text', description: 'text', location: 'text' });

export const LostFoundItem = mongoose.model<ILostFoundItem>(
  'LostFoundItem',
  lostFoundItemSchema
);
