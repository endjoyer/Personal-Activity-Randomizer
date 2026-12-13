import Section from '@/models/Section';
import { ApiError, authenticatedApi, objectBody } from '@/utils/api';
import { activityNames, changeSectionList, nameFrom, publicSection, sectionLimit } from '@/utils/sections';

export const config = { api: { bodyParser: { sizeLimit: '128kb' } } };

export default authenticatedApi(['GET', 'POST'], async (req, res, user) => {
  if (req.method === 'GET') {
    const sections = await Section.find({ user }).sort({ order: 1, _id: 1 }).lean();
    return res.status(200).json(sections.map(publicSection));
  }

  const name = nameFrom(req.body);
  const { activities } = objectBody(req.body);
  const initialActivities = activities === undefined ? [] : activityNames(activities);
  const section = await changeSectionList(user, async (session) => {
    const count = await Section.countDocuments({ user }).session(session);
    if (count >= sectionLimit) throw new ApiError(409, 'Section limit reached');

    const last = await Section.findOne({ user }).sort({ order: -1 }).session(session).select('order').lean();
    return new Section({
      user, name, activities: initialActivities, order: last ? last.order + 1 : 0,
    }).save({ session });
  });
  return res.status(201).json(publicSection(section));
});
