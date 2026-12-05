import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type NotificationType =
  | 'academic_response'
  | 'resource_uploaded'
  | 'post_comment'
  | 'lost_found_claim'
  | 'lost_found_match'
  | 'lost_found_status'
  | 'new_message'
  | 'moderation';

export interface INotification extends Document {
  _id: Types.ObjectId;
  recipient: Types.ObjectId;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  isRead: boolean;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    recipient: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        'academic_response',
        'resource_uploaded',
        'post_comment',
        'lost_found_claim',
        'lost_found_match',
        'lost_found_status',
        'new_message',
        'moderation',
      ],
      required: true,
    },
    title: { type: String, required: true, maxlength: 160 },
    body: { type: String, required: true, maxlength: 400 },
    link: { type: String, required: true },
    isRead: { type: Boolean, default: false, index: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>(
  'Notification',
  notificationSchema
);
