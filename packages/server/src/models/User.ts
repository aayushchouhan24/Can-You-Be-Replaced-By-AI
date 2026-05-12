import mongoose, { Schema, type Document } from "mongoose";

export interface IUser extends Document {
  name: string;
  mobile: string;
  email: string;
  password?: string;
  profilePic?: string;
  isAdmin: boolean;
  createdAt: Date;
  clientIntel?: Record<string, any>;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true },
    mobile: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String },
    profilePic: { type: String },
    isAdmin: { type: Boolean, default: false },
    clientIntel: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

export const User =
  mongoose.models.User || mongoose.model<IUser>("User", UserSchema);
