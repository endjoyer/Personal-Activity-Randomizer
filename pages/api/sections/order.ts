import Section from '@/models/Section';
import { authenticatedApi, objectBody } from '@/utils/api';
import { changeSectionList, publicSection, reordered } from '@/utils/sections';

export const config = { api: { bodyParser: { sizeLimit: '64kb' } } };

export default authenticatedApi(['PUT'], async (req, res, user) => {
  const { orderedSections } = objectBody(req.body);
  const sections = await changeSectionList(user, async (session) => {
    const owned = await Section.find({ user }).session(session).lean();
    const ordered = reordered(owned, orderedSections);
    const updates = ordered.flatMap((section, order) => section.order === order ? [] : [{
      updateOne: {
        filter: { _id: section._id, user },
        update: { $set: { order }, $inc: { __v: 1 } },
      },
    }]);
    if (updates.length) await Section.bulkWrite(updates, { session });
    return ordered.map((section, order) => publicSection({ ...section, order }));
  });
  res.status(200).json({ sections });
});
