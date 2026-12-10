import {
  listOwnSubmissions,
  listPendingSubmissions,
  moderateSubmission,
  submitPlace,
} from '../services/submissions.js';

export async function createSubmission(_request, response) {
  const { validated, user } = response.locals;
  const result = await submitPlace(validated.body, user._id);
  response.set('Cache-Control', 'no-store').status(201).json(result);
}

export async function getOwnSubmissions(_request, response) {
  const { validated, user } = response.locals;
  const result = await listOwnSubmissions(user._id, validated.query);
  response.set('Cache-Control', 'no-store').json(result);
}

export async function getPendingSubmissions(_request, response) {
  const result = await listPendingSubmissions(response.locals.validated.query);
  response.set('Cache-Control', 'no-store').json(result);
}

export async function decideSubmission(_request, response) {
  const { validated, user } = response.locals;
  const submission = await moderateSubmission(
    validated.params.placeId,
    validated.body,
    user._id,
  );
  response.set('Cache-Control', 'no-store').json({ submission });
}
