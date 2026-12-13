import { Types } from 'mongoose';
import { ApiError, authenticatedApi } from '@/utils/api';
import { activityLimit, nameFrom, ownedSection, publicSection } from '@/utils/sections';

export const config = { api: { bodyParser: { sizeLimit: '4kb' } } };

export default authenticatedApi(['POST'], async (req, res, user) => {
  const name = nameFrom(req.body);
  const section = await ownedSection(req.query._id, user);
  if (section.activities.length >= activityLimit) throw new ApiError(409, 'Activity limit reached');

  section.activities.push({ _id: new Types.ObjectId(), name });
  await section.save();
  res.status(201).json(publicSection(section));
});
