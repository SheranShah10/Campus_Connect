import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IConversationParticipant {
  user: Types.ObjectId;
  isAnonymous: boolean;
  alias: string;
  unreadCount: number;
}

export interface IConversation extends Document {
  _id: Types.ObjectId;
  participants: IConversationParticipant[];
  contextType: 'lost-found' | 'academic-request' | 'community-post' | 'direct';
  contextId?: Types.ObjectId | null;
  contextTitle?: string;
  lastMessageText: string;
  lastMessageAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const conversationSchema = new Schema<IConversation>(
  {
    participants: [
      {
        user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        isAnonymous: { type: Boolean, default: false },
        alias: { type: String, required: true },
        unreadCount: { type: Number, default: 0 },
      },
    ],
    contextType: {
      type: String,
      enum: ['lost-found', 'academic-request', 'community-post', 'direct'],
      default: 'direct',
    },
    contextId: { type: Schema.Types.ObjectId, default: null },
    contextTitle: { type: String, default: '' },
    lastMessageText: { type: String, default: '' },
    lastMessageAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

conversationSchema.index({ 'participants.user': 1, lastMessageAt: -1 });

export const Conversation = mongoose.model<IConversation>(
  'Conversation',
  conversationSchema
);
