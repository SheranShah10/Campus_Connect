import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type CommunityCategory =
  | 'Lost & Found'
  | 'Academic Help'
  | 'Assignments'
  | 'Past Papers'
  | 'Notes & Resources'
  | 'General Discussion'
  | 'Student Announcements';

export interface ICommentReply {
  _id: Types.ObjectId;
  author: Types.ObjectId;
  isAnonymous: boolean;
  content: string;
  createdAt: Date;
}

export interface IPostComment {
  _id: Types.ObjectId;
  author: Types.ObjectId;
  isAnonymous: boolean;
  content: string;
  likes: Types.ObjectId[];
  replies: ICommentReply[];
  createdAt: Date;
}

export interface ICommunityPost extends Document {
  _id: Types.ObjectId;
  title: string;
  content: string;
  category: CommunityCategory;
  university: string;
  tags: string[];
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  sharedResourceId?: Types.ObjectId | null;
  isAnonymous: boolean;
  author: Types.ObjectId;
  likes: Types.ObjectId[];
  comments: IPostComment[];
  isRemoved: boolean;
  removedReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const communityPostSchema = new Schema<ICommunityPost>(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    content: { type: String, required: true, trim: true, maxlength: 5000 },
    category: {
      type: String,
      enum: [
        'Lost & Found',
        'Academic Help',
        'Assignments',
        'Past Papers',
        'Notes & Resources',
        'General Discussion',
        'Student Announcements',
      ],
      required: true,
      index: true,
    },
    university: { type: String, required: true, trim: true, maxlength: 150, index: true },
    tags: [{ type: String, trim: true, maxlength: 40 }],
    attachmentUrl: { type: String, default: null },
    attachmentName: { type: String, default: null },
    sharedResourceId: { type: Schema.Types.ObjectId, ref: 'Resource', default: null },
    isAnonymous: { type: Boolean, default: false, index: true },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    likes: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    comments: [
      {
        author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        isAnonymous: { type: Boolean, default: false },
        content: { type: String, required: true, trim: true, maxlength: 2000 },
        likes: [{ type: Schema.Types.ObjectId, ref: 'User' }],
        replies: [
          {
            author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
            isAnonymous: { type: Boolean, default: false },
            content: { type: String, required: true, trim: true, maxlength: 1500 },
            createdAt: { type: Date, default: Date.now },
          },
        ],
        createdAt: { type: Date, default: Date.now },
      },
    ],
    isRemoved: { type: Boolean, default: false, index: true },
    removedReason: { type: String, default: '' },
  },
  { timestamps: true }
);

communityPostSchema.index({ title: 'text', content: 'text', tags: 'text' });

export const CommunityPost = mongoose.model<ICommunityPost>(
  'CommunityPost',
  communityPostSchema
);
