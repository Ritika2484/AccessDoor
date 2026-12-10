export function validateRequest(schema) {
  return async (request, response, next) => {
    response.locals.validated = await schema.parseAsync({
      body: request.body,
      params: request.params,
      query: request.query,
    });
    next();
  };
}
