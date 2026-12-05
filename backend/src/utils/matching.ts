import { LostFoundItem, type ILostFoundItem } from '../models/LostFoundItem.js';
import { createAndEmitNotification } from './notifications.js';

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3)
  );
}

/**
 * Automatically detects potential matches between a newly created Lost item
 * and existing Found items (or vice versa) using category + title/location keyword overlap,
 * and alerts both posters via real-time notifications.
 */
export async function detectPotentialLostFoundMatches(
  newItem: ILostFoundItem
): Promise<void> {
  const oppositeType = newItem.type === 'lost' ? 'found' : 'lost';
  const oppositeStatus = newItem.type === 'lost' ? 'Found' : 'Lost';

  const candidates = await LostFoundItem.find({
    _id: { $ne: newItem._id },
    type: oppositeType,
    status: oppositeStatus,
    category: newItem.category,
    university: newItem.university,
    approvalStatus: 'approved',
    isRemoved: false,
    author: { $ne: newItem.author },
  })
    .limit(25)
    .lean();

  if (candidates.length === 0) return;

  const newTokens = tokenize(`${newItem.title} ${newItem.description} ${newItem.location}`);

  for (const candidate of candidates) {
    const candidateTokens = tokenize(
      `${candidate.title} ${candidate.description} ${candidate.location}`
    );

    let overlap = 0;
    for (const token of newTokens) {
      if (candidateTokens.has(token)) overlap++;
    }

    if (overlap >= 2) {
      await Promise.all([
        createAndEmitNotification({
          recipient: newItem.author,
          type: 'lost_found_match',
          title: 'Potential Lost & Found Match',
          body: `A ${oppositeType} "${candidate.title}" in ${candidate.location} matches your report.`,
          link: `/lost-found/${String(candidate._id)}`,
          metadata: { matchedItemId: String(candidate._id) },
        }),
        createAndEmitNotification({
          recipient: candidate.author,
          type: 'lost_found_match',
          title: 'Potential Lost & Found Match',
          body: `A newly reported ${newItem.type} "${newItem.title}" may match your post.`,
          link: `/lost-found/${String(newItem._id)}`,
          metadata: { matchedItemId: String(newItem._id) },
        }),
      ]);
    }
  }
}
