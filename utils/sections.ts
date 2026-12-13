import { Types, type ClientSession } from 'mongoose';
import Section from '@/models/Section';
import User from '@/models/User';
import { ApiError, objectBody } from './api';

export const sectionLimit = 50;
export const activityLimit = 200;

export function changeSectionList<T>(user: Types.ObjectId, change: (session: ClientSession) => Promise<T>) {
  return Section.db.transaction(async (session) => {
    // Serialize changes to the section list for this account, including quota checks.
    const owner = await User.updateOne({ _id: user }, { $inc: { sectionsRevision: 1 } }, { session });
    if (!owner.matchedCount) throw new ApiError(401, 'Unauthorized');
    return change(session);
  });
}

export function objectId(value: unknown) {
  if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value)) {
    throw new ApiError(400, 'Invalid ID');
  }
  return new Types.ObjectId(value);
}

export function nameFrom(body: unknown) {
  const { name } = objectBody(body);
  if (typeof name !== 'string' || !name.trim() || Buffer.byteLength(name) > 160 ||
      /[\x00-\x1f\x7f]/.test(name)) {
    throw new ApiError(400, 'Invalid name');
  }
  return name.trim();
}

export function activityNames(value: unknown) {
  if (!Array.isArray(value) || value.length > activityLimit) {
    throw new ApiError(400, 'Invalid activities list');
  }
  return value.map((activity) => ({ name: nameFrom(activity) }));
}

export function reordered<T extends { _id: Types.ObjectId }>(records: T[], value: unknown) {
  if (!Array.isArray(value) || value.length !== records.length) {
    throw new ApiError(409, 'List has changed. Reload and try again.');
  }

  const byId = new Map(records.map((record) => [record._id.toHexString(), record]));
  return value.map((item: unknown) => {
    const id = objectId(item).toHexString();
    const record = byId.get(id);
    if (!record) throw new ApiError(400, 'Invalid or duplicate ID in order');
    byId.delete(id);
    return record;
  });
}

export async function ownedSection(id: unknown, user: Types.ObjectId) {
  const section = await Section.findOne({ _id: objectId(id), user });
  if (!section) throw new ApiError(404, 'Section not found');
  section.$where = { user };
  return section;
}

type OwnedSection = Awaited<ReturnType<typeof ownedSection>>;

export function publicSection(section: Pick<OwnedSection, '_id' | 'name' | 'activities' | 'order'>) {
  return {
    _id: section._id.toHexString(),
    name: section.name,
    activities: section.activities.map(({ _id, name }) => ({ _id: _id.toHexString(), name })),
    order: section.order,
  };
}
