import { accessibilityFacilities } from '../config/accessibility.js';
import { HttpError } from '../errors/HttpError.js';
import { Place } from '../models/Place.js';
import { findDuplicateCandidates } from './places.js';

function submissionView(place) {
  return {
    id: String(place._id),
    name: place.name,
    category: place.category,
    address: place.address,
    description: place.description,
    location: {
      type: place.location.type,
      coordinates: place.location.coordinates,
    },
    accessibility: Object.fromEntries(
      accessibilityFacilities.map((facility) => [
        facility,
        place.accessibility?.[facility] ?? 'unknown',
      ]),
    ),
    submittedBy: place.submittedBy ?? place.createdBy ?? null,
    resubmissionOf: place.resubmissionOf ?? null,
    status: place.status ?? null,
    rejectionReason:
      place.status === 'rejected' ? (place.rejectionReason ?? null) : null,
    moderatedBy: place.moderatedBy ?? null,
    moderatedAt: place.moderatedAt ?? null,
    createdAt: place.createdAt,
    updatedAt: place.updatedAt,
  };
}

function ownedBy(userId) {
  return {
    $or: [{ submittedBy: userId }, { submittedBy: null, createdBy: userId }],
  };
}

export async function submitPlace(
  {
    name,
    category,
    address,
    description,
    lat,
    lng,
    accessibility,
    resubmissionOf,
  },
  userId,
) {
  if (resubmissionOf) {
    const original = await Place.exists({
      _id: resubmissionOf,
      status: 'rejected',
      ...ownedBy(userId),
    });
    if (!original) throw new HttpError(404, 'Rejected submission not found.');
  }

  const duplicateWarnings = await findDuplicateCandidates(
    { name, lat, lng },
    userId,
  );
  const place = await Place.create({
    name,
    category,
    address,
    description,
    location: { type: 'Point', coordinates: [lng, lat] },
    accessibility,
    submittedBy: userId,
    resubmissionOf,
    status: 'pending',
  });

  return { submission: submissionView(place), duplicateWarnings };
}

async function listSubmissions(filter, sort, { page, limit }) {
  const places = await Place.find(filter)
    .sort(sort)
    .skip((page - 1) * limit)
    .limit(limit + 1)
    .lean();
  return {
    submissions: places.slice(0, limit).map(submissionView),
    meta: { page, limit, hasNextPage: places.length > limit },
  };
}

export function listOwnSubmissions(userId, pagination) {
  return listSubmissions(
    ownedBy(userId),
    { createdAt: -1, _id: -1 },
    pagination,
  );
}

export async function listPendingSubmissions(pagination) {
  const filter = { status: 'pending' };
  const order = { createdAt: 1, _id: 1 };
  if (!('cursor' in pagination))
    return listSubmissions(filter, order, pagination);

  const { cursor, limit } = pagination;
  if (cursor) {
    filter.$or = [
      { createdAt: { $gt: cursor.createdAt } },
      { createdAt: cursor.createdAt, _id: { $gt: cursor.id } },
    ];
  }
  const places = await Place.find(filter)
    .sort(order)
    .limit(limit + 1)
    .lean();
  const last = places[limit - 1];
  const hasNextPage = places.length > limit;
  return {
    submissions: places.slice(0, limit).map(submissionView),
    meta: {
      limit,
      hasNextPage,
      nextCursor: hasNextPage
        ? `${last.createdAt.getTime()}.${last._id}`
        : null,
    },
  };
}

export async function moderateSubmission(
  placeId,
  { decision, rejectionReason },
  administratorId,
) {
  const rejecting = decision === 'reject';
  const decisionFields = {
    status: rejecting ? 'rejected' : 'verified',
    moderatedBy: administratorId,
    moderatedAt: new Date(),
  };
  const update = rejecting
    ? { $set: { ...decisionFields, rejectionReason } }
    : { $set: decisionFields, $unset: { rejectionReason: 1 } };

  const place = await Place.findOneAndUpdate(
    { _id: placeId, status: 'pending' },
    update,
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (place) return submissionView(place);
  if (await Place.exists({ _id: placeId })) {
    throw new HttpError(409, 'Submission has already been moderated.');
  }
  throw new HttpError(404, 'Submission not found.');
}
