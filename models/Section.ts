import { Schema, model, models, type Model, type Types } from 'mongoose';

interface Activity {
  _id: Types.ObjectId;
  name: string;
}

interface SectionRecord {
  user: Types.ObjectId;
  name: string;
  activities: Activity[];
  order: number;
}

const activitySchema = new Schema<Activity>({
  name: { type: String, required: true },
});

const schema = new Schema<SectionRecord>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  activities: [activitySchema],
  order: { type: Number, required: true },
}, { optimisticConcurrency: true });

schema.index({ user: 1, order: 1, _id: 1 });

export default (models.Section as Model<SectionRecord> | undefined) ??
  model<SectionRecord>('Section', schema);
