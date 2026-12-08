export async function verifyRecaptcha(token, expectedAction) {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) {
    if (process.env.NODE_ENV !== "production") {
      return { ok: true, skipped: true, score: 1 };
    }
    return { ok: false, error: "Spam check failed" };
  }

  if (!token || typeof token !== "string" || !expectedAction || typeof expectedAction !== "string") {
    return { ok: false, error: "Spam check failed" };
  }

  try {
    const body = new URLSearchParams({ secret, response: token });
    const response = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      cache: "no-store",
    });
    const result = await response.json();
    const score = Number(result?.score ?? 0);
    const actionMatches = result?.action === expectedAction;

    if (!result?.success || !actionMatches || score < 0.5) {
      return { ok: false, score, error: "Spam check failed" };
    }
    return { ok: true, score };
  } catch {
    return { ok: false, error: "Spam check failed" };
  }
}
