import { Schema, model, models, type Model } from 'mongoose';

interface UserRecord {
  username: string;
  password: string;
  sectionsRevision?: number;
  authRevision?: number;
}

const schema = new Schema<UserRecord>({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true, select: false },
  sectionsRevision: Number,
  authRevision: Number,
});

export default (models.User as Model<UserRecord> | undefined) ?? model<UserRecord>('User', schema);
