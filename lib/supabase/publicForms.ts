export type PublicSubmitResult = { ok: true } | { ok: false; message: string };

export type EnquiryInput = {
  name: string;
  email: string;
  phone: string;
  message: string;
};

export type FeedbackInput = {
  name: string;
  email: string;
  rating: number;
  message: string;
};

async function callPublicRpc(functionName: string, body: Record<string, unknown>): Promise<PublicSubmitResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return { ok: false, message: "The forms are not configured yet. Please use phone or email." };
  }

  try {
    const response = await fetch(`${url}/rest/v1/rpc/${functionName}`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    if (response.ok) return { ok: true };

    return {
      ok: false,
      message: "Could not send your message. Please check the fields and try again.",
    };
  } catch {
    return { ok: false, message: "Unable to reach the server. Please try again." };
  }
}

export function submitPublicEnquiry(input: EnquiryInput): Promise<PublicSubmitResult> {
  return callPublicRpc("submit_enquiry", {
    p_name: input.name.trim(),
    p_email: input.email.trim(),
    p_phone: input.phone.trim(),
    p_message: input.message.trim(),
    p_project_id: null,
  });
}

export function submitPublicFeedback(input: FeedbackInput): Promise<PublicSubmitResult> {
  return callPublicRpc("submit_feedback", {
    p_name: input.name.trim(),
    p_email: input.email.trim(),
    p_rating: input.rating,
    p_message: input.message.trim(),
    p_project_id: null,
  });
}
