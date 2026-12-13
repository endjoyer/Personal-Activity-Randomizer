import Section from '@/models/Section';
import { ApiError, authenticatedApi } from '@/utils/api';
import { changeSectionList, nameFrom, objectId, publicSection } from '@/utils/sections';

export const config = { api: { bodyParser: { sizeLimit: '4kb' } } };

export default authenticatedApi(['PUT', 'DELETE'], async (req, res, user) => {
  const filter = { _id: objectId(req.query._id), user };
  if (req.method === 'DELETE') {
    await changeSectionList(user, async (session) => {
      const result = await Section.deleteOne(filter, { session });
      if (!result.deletedCount) throw new ApiError(404, 'Section not found');
    });
    return res.status(204).end();
  }

  const section = await Section.findOneAndUpdate(filter, {
    $set: { name: nameFrom(req.body) },
    $inc: { __v: 1 },
  }, { returnDocument: 'after' });
  if (!section) throw new ApiError(404, 'Section not found');
  return res.status(200).json(publicSection(section));
});
