import { z } from "zod";
import { SignInProblem } from "@/company/accounts";
import { openSession } from "@/company/session";

const Body = z.object({ email: z.string().trim().min(1).max(200), password: z.string().min(1).max(200) });

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ message: "Write your email and your password." }, { status: 422 });
  try {
    await openSession(body.data.email, body.data.password);
    return Response.json({ ok: true });
  } catch (problem) {
    if (problem instanceof SignInProblem) return Response.json({ message: problem.message }, { status: problem.status });
    console.error(problem);
    return Response.json({ message: "Something went wrong. Please try again." }, { status: 500 });
  }
}
