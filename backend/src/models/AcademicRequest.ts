import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type AcademicResourceType =
  | 'Assignment'
  | 'Past Paper'
  | 'Lecture Notes'
  | 'Presentation'
  | 'Study Guide'
  | 'Lab Manual'
  | 'Course Material'
  | 'Other';

export type AcademicRequestStatus = 'Open' | 'In Progress' | 'Fulfilled' | 'Closed';

export interface IAcademicAttachment {
  url: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface IAcademicResponse {
  _id: Types.ObjectId;
  responder: Types.ObjectId;
  isAnonymous: boolean;
  message: string;
  attachments: IAcademicAttachment[];
  helpfulVoters: Types.ObjectId[];
  ratingSum: number;
  ratingCount: number;
  ratingsByUser: Array<{ user: Types.ObjectId; score: number }>;
  isAcceptedAnswer: boolean;
  createdAt: Date;
}

export interface IAcademicRequest extends Document {
  _id: Types.ObjectId;
  title: string;
  courseName: string;
  courseCode: string;
  department: string;
  university: string;
  semester: string;
  resourceType: AcademicResourceType;
  description: string;
  deadline?: Date | null;
  attachments: IAcademicAttachment[];
  status: AcademicRequestStatus;
  isAnonymous: boolean;
  author: Types.ObjectId;
  responses: IAcademicResponse[];
  fulfilledAt?: Date | null;
  isRemoved: boolean;
  removedReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const attachmentSchema = new Schema<IAcademicAttachment>(
  {
    url: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
  },
  { _id: false }
);

const academicRequestSchema = new Schema<IAcademicRequest>(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    courseName: { type: String, required: true, trim: true, maxlength: 140 },
    courseCode: { type: String, required: true, trim: true, uppercase: true, maxlength: 30, index: true },
    department: { type: String, required: true, trim: true, maxlength: 120, index: true },
    university: { type: String, required: true, trim: true, maxlength: 150, index: true },
    semester: { type: String, required: true, trim: true, maxlength: 40, index: true },
    resourceType: {
      type: String,
      enum: [
        'Assignment',
        'Past Paper',
        'Lecture Notes',
        'Presentation',
        'Study Guide',
        'Lab Manual',
        'Course Material',
        'Other',
      ],
      required: true,
      index: true,
    },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
    deadline: { type: Date, default: null },
    attachments: [attachmentSchema],
    status: {
      type: String,
      enum: ['Open', 'In Progress', 'Fulfilled', 'Closed'],
      default: 'Open',
      index: true,
    },
    isAnonymous: { type: Boolean, default: false, index: true },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    responses: [
      {
        responder: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        isAnonymous: { type: Boolean, default: false },
        message: { type: String, required: true, trim: true, maxlength: 3000 },
        attachments: [attachmentSchema],
        helpfulVoters: [{ type: Schema.Types.ObjectId, ref: 'User' }],
        ratingSum: { type: Number, default: 0 },
        ratingCount: { type: Number, default: 0 },
        ratingsByUser: [
          {
            user: { type: Schema.Types.ObjectId, ref: 'User' },
            score: { type: Number, min: 1, max: 5 },
          },
        ],
        isAcceptedAnswer: { type: Boolean, default: false },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    fulfilledAt: { type: Date, default: null },
    isRemoved: { type: Boolean, default: false, index: true },
    removedReason: { type: String, default: '' },
  },
  { timestamps: true }
);

academicRequestSchema.index({
  title: 'text',
  courseName: 'text',
  courseCode: 'text',
  department: 'text',
  description: 'text',
});

export const AcademicRequest = mongoose.model<IAcademicRequest>(
  'AcademicRequest',
  academicRequestSchema
);
