import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IUniversityDomain extends Document {
  _id: Types.ObjectId;
  domain: string;
  universityName: string;
  isActive: boolean;
  addedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const universityDomainSchema = new Schema<IUniversityDomain>(
  {
    domain: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    universityName: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true },
    addedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const UniversityDomain = mongoose.model<IUniversityDomain>(
  'UniversityDomain',
  universityDomainSchema
);
