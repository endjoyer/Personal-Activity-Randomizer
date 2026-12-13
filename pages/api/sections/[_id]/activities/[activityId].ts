import { ApiError, authenticatedApi } from '@/utils/api';
import { nameFrom, objectId, ownedSection, publicSection } from '@/utils/sections';

export const config = { api: { bodyParser: { sizeLimit: '4kb' } } };

export default authenticatedApi(['PUT', 'DELETE'], async (req, res, user) => {
  const activityId = objectId(req.query.activityId);
  const section = await ownedSection(req.query._id, user);
  const index = section.activities.findIndex((activity) => activity._id.equals(activityId));
  if (index < 0) throw new ApiError(404, 'Activity not found');

  if (req.method === 'PUT') {
    section.activities[index].name = nameFrom(req.body);
  } else {
    section.activities.splice(index, 1);
  }
  await section.save();
  res.status(200).json(publicSection(section));
});
