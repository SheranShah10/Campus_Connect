import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { AcademicResourceType } from './AcademicRequest.js';

export interface IResource extends Document {
  _id: Types.ObjectId;
  title: string;
  description: string;
  courseName: string;
  courseCode: string;
  department: string;
  university: string;
  semester: string;
  resourceType: AcademicResourceType;
  fileUrl: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  tags: string[];
  isAnonymous: boolean;
  author: Types.ObjectId;
  linkedRequestId?: Types.ObjectId | null;
  downloadsCount: number;
  helpfulVoters: Types.ObjectId[];
  integrityConfirmed: boolean;
  isRemoved: boolean;
  removedReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const resourceSchema = new Schema<IResource>(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, required: true, trim: true, maxlength: 2500 },
    courseName: { type: String, required: true, trim: true, maxlength: 140 },
    courseCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 30,
      index: true,
    },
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
    fileUrl: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    tags: [{ type: String, trim: true, maxlength: 40 }],
    isAnonymous: { type: Boolean, default: false, index: true },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    linkedRequestId: { type: Schema.Types.ObjectId, ref: 'AcademicRequest', default: null },
    downloadsCount: { type: Number, default: 0, index: true },
    helpfulVoters: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    integrityConfirmed: { type: Boolean, default: true },
    isRemoved: { type: Boolean, default: false, index: true },
    removedReason: { type: String, default: '' },
  },
  { timestamps: true }
);

resourceSchema.index({
  title: 'text',
  description: 'text',
  courseName: 'text',
  courseCode: 'text',
  department: 'text',
  tags: 'text',
});

export const Resource = mongoose.model<IResource>('Resource', resourceSchema);
