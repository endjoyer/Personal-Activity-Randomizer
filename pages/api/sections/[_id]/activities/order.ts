import { authenticatedApi, objectBody } from '@/utils/api';
import { ownedSection, publicSection, reordered } from '@/utils/sections';

export const config = { api: { bodyParser: { sizeLimit: '64kb' } } };

export default authenticatedApi(['PUT'], async (req, res, user) => {
  const { orderedActivities } = objectBody(req.body);
  const section = await ownedSection(req.query._id, user);
  section.activities = reordered(section.activities, orderedActivities);
  await section.save();
  res.status(200).json(publicSection(section));
});
