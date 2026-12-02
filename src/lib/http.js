export async function readJson(request) {
  try {
    return { data: await request.json(), error: null };
  } catch {
    return { data: null, error: "Request body must be valid JSON." };
  }
}

export function validationError(error) {
  return Response.json({
    error: "Validation failed.",
    details: error.issues?.map((issue) => ({ field: issue.path.join("."), message: issue.message })) || [],
  }, { status: 400 });
}

export function databaseError(error) {
  console.error("API database error:", error);
  return Response.json({ error: error.message || "Database request failed." }, { status: 503 });
}
