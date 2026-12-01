import mongoose, { Schema, type Document } from 'mongoose';

export interface AdminUserDocument extends Document {
  email: string;
  passwordHash: string;
  role: 'admin';
  createdAt: Date;
  updatedAt: Date;
}

const AdminUserSchema = new Schema<AdminUserDocument>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin'], default: 'admin' },
  },
  { timestamps: true }
);

export const AdminUserModel = mongoose.model<AdminUserDocument>('AdminUser', AdminUserSchema);
