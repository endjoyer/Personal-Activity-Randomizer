import { Types } from 'mongoose';
import { authenticatedApi, objectBody } from '@/utils/api';
import { activityNames, ownedSection, publicSection } from '@/utils/sections';

export const config = { api: { bodyParser: { sizeLimit: '128kb' } } };

export default authenticatedApi(['PUT'], async (req, res, user) => {
  const names = activityNames(objectBody(req.body).activities);
  const section = await ownedSection(req.query._id, user);

  const existing = new Map<string, Types.ObjectId[]>();
  for (const { _id, name } of section.activities) {
    const ids = existing.get(name) ?? [];
    ids.push(_id);
    existing.set(name, ids);
  }
  section.activities = names.map(({ name }) => ({
    _id: existing.get(name)?.shift() ?? new Types.ObjectId(),
    name,
  }));
  await section.save();
  res.status(200).json(publicSection(section));
});
